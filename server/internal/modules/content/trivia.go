package content

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"sync"
	"time"

	"github.com/274lab/server/pkg/ids"
)

// ─── TriviaRandom (public random picks, no answer key) ──────────────────────

// TriviaRandom picks `perSubject` random questions for each subject (no answer
// key). Powers daily trivia: three questions per subject, twelve total.
func (s *Service) TriviaRandom(ctx context.Context, subjects []string, perSubject, maxSubjects int) []Question {
	out := []Question{}
	if perSubject <= 0 {
		perSubject = 3
	}
	if maxSubjects <= 0 {
		maxSubjects = 4
	}

	seen := map[string]bool{}
	chosen := []string{}
	for _, subj := range subjects {
		subj = strings.TrimSpace(subj)
		if subj == "" || seen[subj] {
			continue
		}
		seen[subj] = true
		chosen = append(chosen, subj)
		if len(chosen) == maxSubjects {
			break
		}
	}

	// Fill up to maxSubjects from whatever subjects have questions.
	if len(chosen) < maxSubjects {
		rows, err := s.pool.Query(ctx, `SELECT DISTINCT subject FROM questions ORDER BY random()`)
		if err == nil {
			for rows.Next() {
				var subj string
				if err := rows.Scan(&subj); err == nil && !seen[subj] {
					seen[subj] = true
					chosen = append(chosen, subj)
					if len(chosen) == maxSubjects {
						break
					}
				}
			}
			rows.Close()
		}
	}

	for _, subj := range chosen {
		rows, err := s.pool.Query(ctx, `SELECT id, subject, week, question, passage, options, explanation, image, option_images, explanation_image, video_url
			FROM questions WHERE subject=$1 ORDER BY random() LIMIT $2`, subj, perSubject)
		if err != nil {
			continue
		}
		for rows.Next() {
			var qu Question
			var options, optImgs []byte
			if err := rows.Scan(&qu.ID, &qu.Subject, &qu.Week, &qu.Question, &qu.Passage, &options,
				&qu.Explanation, &qu.Image, &optImgs, &qu.ExplanationImage, &qu.VideoURL); err == nil {
				_ = json.Unmarshal(options, &qu.Options)
				_ = json.Unmarshal(optImgs, &qu.OptionImages)
				out = append(out, qu)
			}
		}
		rows.Close()
	}

	if out == nil {
		out = []Question{}
	}
	return out
}

// ─── Daily trivia sessions + one-attempt-per-day ────────────────────────────

var triviaWAT = time.FixedZone("WAT", 60*60)

func triviaDay(t time.Time) string { return t.In(triviaWAT).Format("2006-01-02") }

// TriviaResult is a graded trivia scorecard.
type TriviaResult struct {
	Total        int        `json:"total"`
	Correct      int        `json:"correct"`
	ScorePercent int        `json:"scorePercent"`
	Items        []DiagItem `json:"items"`
}

type triviaSession struct {
	id          string
	studentID   string
	questionIDs []string
	questions   []Question
	createdAt   time.Time
}

var triviaSessions sync.Map // id -> *triviaSession

func purgeTriviaSessions() {
	cutoff := time.Now().Add(-30 * time.Minute)
	triviaSessions.Range(func(k, v any) bool {
		if sess, ok := v.(*triviaSession); ok && sess.createdAt.Before(cutoff) {
			triviaSessions.Delete(k)
		}
		return true
	})
}

// TriviaStartResult is returned when a student opens today's trivia.
type TriviaStartResult struct {
	SessionID        string        `json:"sessionId,omitempty"`
	Questions        []Question    `json:"questions"`
	AlreadyAttempted bool          `json:"alreadyAttempted,omitempty"`
	Result           *TriviaResult `json:"result,omitempty"`
}

// TriviaStart returns today's random test, or today's saved result if already taken.
func (s *Service) TriviaStart(ctx context.Context, studentID string, subjects []string) (TriviaStartResult, error) {
	out := TriviaStartResult{Questions: []Question{}}
	if studentID == "" {
		return out, ErrBadInput
	}
	day := triviaDay(time.Now())

	// Already done today → return saved scorecard; no second attempt.
	var correct, total int
	var qsJSON, resJSON []byte
	err := s.pool.QueryRow(ctx, `SELECT correct, total, questions, results FROM trivia_completions
		WHERE student_id=$1 AND day=$2`, studentID, day).Scan(&correct, &total, &qsJSON, &resJSON)
	if err == nil {
		var qs []Question
		var res TriviaResult
		_ = json.Unmarshal(qsJSON, &qs)
		_ = json.Unmarshal(resJSON, &res)
		if qs == nil {
			qs = []Question{}
		}
		if res.Items == nil {
			res.Items = []DiagItem{}
		}
		// Ensure fields are populated even for older rows.
		if res.Total == 0 {
			res.Total = total
		}
		if res.Correct == 0 && correct > 0 {
			res.Correct = correct
		}
		if res.Total > 0 && res.ScorePercent == 0 && res.Correct > 0 {
			res.ScorePercent = res.Correct * 100 / res.Total
		}
		out.AlreadyAttempted = true
		out.Questions = qs
		out.Result = &res
		return out, nil
	}

	purgeTriviaSessions()

	picked := s.TriviaRandom(ctx, subjects, 3, 4)
	if len(picked) == 0 {
		return out, ErrNoQuestions
	}

	sessionQuestions := make([]Question, 0, len(picked))
	questionIDs := make([]string, 0, len(picked))
	for _, q := range picked {
		// Strip anything that would reveal grading details before submission.
		q.Explanation = ""
		q.ExplanationImage = ""
		q.Answer = nil
		sessionQuestions = append(sessionQuestions, q)
		questionIDs = append(questionIDs, q.ID)
	}

	sessID := ids.New()
	sess := &triviaSession{
		id:          sessID,
		studentID:   studentID,
		questionIDs: questionIDs,
		questions:   sessionQuestions,
		createdAt:   time.Now(),
	}
	triviaSessions.Store(sessID, sess)

	out.SessionID = sessID
	out.Questions = sessionQuestions
	return out, nil
}

// ErrNoQuestions is returned when no trivia questions are available.
var ErrNoQuestions = errors.New("no questions available")

// TriviaSubmit grades a trivia session server-side and records one attempt per
// WAT day. It never touches the weekly scores table.
func (s *Service) TriviaSubmit(ctx context.Context, studentID, sessionID string, answers []DiagAnswer) (TriviaResult, error) {
	var out TriviaResult
	if studentID == "" || sessionID == "" {
		return out, ErrBadInput
	}
	raw, ok := triviaSessions.Load(sessionID)
	if !ok {
		return out, ErrBadInput
	}
	sess, ok := raw.(*triviaSession)
	if !ok || sess.studentID != studentID {
		return out, ErrBadInput
	}

	picked := map[string]int{}
	for _, a := range answers {
		if a.QuestionID == "" {
			continue
		}
		if a.Answer < -1 || a.Answer > 3 {
			return out, ErrBadInput
		}
		picked[a.QuestionID] = a.Answer
	}

	result := TriviaResult{Items: []DiagItem{}}
	result.Total = len(sess.questionIDs)
	for _, qid := range sess.questionIDs {
		ans := -1
		if v, ok := picked[qid]; ok {
			ans = v
		}
		var key int
		var subject, explanation string
		err := s.pool.QueryRow(ctx,
			`SELECT q.subject, q.explanation, k.answer FROM questions q
			 JOIN question_answers k ON k.question_id = q.id WHERE q.id=$1`, qid,
		).Scan(&subject, &explanation, &key)
		if err != nil {
			continue
		}
		okAns := ans == key
		if okAns {
			result.Correct++
		}
		result.Items = append(result.Items, DiagItem{
			QuestionID: qid, Subject: subject, Correct: okAns,
			Answer: ans, CorrectAns: key, Explanation: explanation,
		})
	}
	// Keep result.Total equal to what was actually graded.
	result.Total = len(result.Items)
	if result.Total > 0 {
		result.ScorePercent = result.Correct * 100 / result.Total
	}

	day := triviaDay(time.Now())
	qsJSON, _ := json.Marshal(sess.questions)
	resJSON, _ := json.Marshal(result)

	// ON CONFLICT DO NOTHING + check inserted: concurrent submits can't double.
	tag, err := s.pool.Exec(ctx, `INSERT INTO trivia_completions
		(id, student_id, day, correct, total, questions, results)
		VALUES ($1,$2,$3,$4,$5,$6,$7)
		ON CONFLICT (student_id, day) DO NOTHING`,
		ids.New(), studentID, day, result.Correct, result.Total, qsJSON, resJSON)
	if err != nil {
		return out, err
	}
	triviaSessions.Delete(sessionID)

	if tag.RowsAffected() == 0 {
		// Another submission landed first; return today's saved scorecard.
		var correct, total int
		var resJSONSaved []byte
		if err := s.pool.QueryRow(ctx, `SELECT correct, total, results FROM trivia_completions
			WHERE student_id=$1 AND day=$2`, studentID, day).Scan(&correct, &total, &resJSONSaved); err == nil {
			var saved TriviaResult
			_ = json.Unmarshal(resJSONSaved, &saved)
			if saved.Items == nil {
				saved.Items = []DiagItem{}
			}
			return saved, nil
		}
	}

	return result, nil
}
