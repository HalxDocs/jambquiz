package teachers

import (
	"context"

	"github.com/274lab/server/pkg/ids"
	"github.com/jackc/pgx/v5/pgxpool"
)

// SchoolLicense is a teacher/school bulk-licence record (no payment wired).
type SchoolLicense struct {
	ID        string `json:"id"`
	TeacherID string `json:"teacherId"`
	School    string `json:"school"`
	Seats     int    `json:"seats"`
	UsedSeats int    `json:"usedSeats"`
	Term      string `json:"term"`
	Active    bool   `json:"active"`
}

func (s *Service) ListLicenses(ctx context.Context, teacherID string) ([]SchoolLicense, error) {
	rows, err := s.pool.Query(ctx, `SELECT id, teacher_id, school, seats, used_seats, term, active
		FROM school_licenses WHERE teacher_id=$1 ORDER BY created_at DESC`, teacherID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []SchoolLicense{}
	for rows.Next() {
		var l SchoolLicense
		if err := rows.Scan(&l.ID, &l.TeacherID, &l.School, &l.Seats, &l.UsedSeats, &l.Term, &l.Active); err == nil {
			out = append(out, l)
		}
	}
	return out, nil
}

// CreateLicense admin-creates a licence. Seats are tracked manually.
func CreateLicense(ctx context.Context, pool *pgxpool.Pool, teacherID, school, term string, seats int) (SchoolLicense, error) {
	var l SchoolLicense
	id := ids.New()
	err := pool.QueryRow(ctx, `INSERT INTO school_licenses (id, teacher_id, school, seats, term)
		VALUES ($1,$2,$3,$4,$5) RETURNING id, teacher_id, school, seats, used_seats, term, active`,
		id, teacherID, school, seats, term).Scan(&l.ID, &l.TeacherID, &l.School, &l.Seats, &l.UsedSeats, &l.Term, &l.Active)
	return l, err
}
