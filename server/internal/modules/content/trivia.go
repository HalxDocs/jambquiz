package content

import (
	"context"
	"encoding/json"
	"strings"
)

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
