package boards

import (
	"net/http"
	"strconv"
	"time"

	"github.com/274lab/server/internal/middleware"
	"github.com/274lab/server/internal/ratelimit"
	"github.com/274lab/server/pkg/ids"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Handler struct {
	svc *Service
}

func RegisterRoutes(r *gin.Engine, pool *pgxpool.Pool, secret string) {
	h := &Handler{svc: NewService(pool)}
	auth := middleware.RequireAuth(secret)
	admin := middleware.RequireRole("admin")

	r.GET("/api/portal/stats", h.portal)
	r.GET("/api/portal/board/:id", h.board)
	r.GET("/api/portal/rank/:studentId", h.rank)
	r.GET("/api/boards/league", auth, h.league)
	r.GET("/api/guestbook", h.guestbookList)
	r.POST("/api/guestbook", h.guestbookPost)
	r.GET("/api/portfolio/guestbook", h.portfolioGuestbookList)
	r.POST("/api/portfolio/guestbook", h.portfolioGuestbookPost)
	r.GET("/api/portfolio/blog/likes", h.blogLikesGet)
	r.POST("/api/portfolio/blog/likes", h.blogLikesPost)
	r.POST("/api/admin/boards/refresh", auth, admin, h.refresh)
	r.GET("/api/admin/stats", auth, admin, h.adminStats)
	r.GET("/api/admin/growth", auth, admin, h.growth)
	r.POST("/api/admin/boards/recompute", auth, admin, h.recompute)
	r.POST("/api/admin/boards/league/payout", auth, admin, h.leaguePayout)
}

func unavailable(c *gin.Context, svc *Service) bool {
	if svc.pool == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"ok": false, "error": "database unavailable"})
		return true
	}
	return false
}

func (h *Handler) portal(c *gin.Context) {
	if unavailable(c, h.svc) {
		return
	}
	stats := h.svc.PortalStats(c.Request.Context())
	c.JSON(http.StatusOK, gin.H{"ok": true, "stats": stats})
}

func (h *Handler) board(c *gin.Context) {
	if unavailable(c, h.svc) {
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "top": h.svc.Board(c.Request.Context(), c.Param("id"))})
}

func (h *Handler) refresh(c *gin.Context) {
	if unavailable(c, h.svc) {
		return
	}
	ctx := c.Request.Context()
	if err := h.svc.ComputeLeaderboard(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "leaderboard failed"})
		return
	}
	if err := h.svc.RefreshPublicStats(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "stats failed"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true})
}

func (h *Handler) adminStats(c *gin.Context) {
	if unavailable(c, h.svc) {
		return
	}
	stats, err := h.svc.AdminStats(c.Request.Context(), c.Query("year"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "internal error"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "stats": stats})
}

func (h *Handler) growth(c *gin.Context) {
	if unavailable(c, h.svc) {
		return
	}
	g, err := h.svc.GrowthStats(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "internal error"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "referrals": g.Referrals, "squads": g.Squads, "lifelines": g.Lifelines})
}

func (h *Handler) guestbookList(c *gin.Context) {
	h.listGuestbook(c, "guestbook")
}

func (h *Handler) portfolioGuestbookList(c *gin.Context) {
	h.listGuestbook(c, "portfolio_guestbook")
}

func (h *Handler) listGuestbook(c *gin.Context, table string) {
	if unavailable(c, h.svc) {
		return
	}
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	if limit < 1 || limit > 100 {
		limit = 50
	}
	rows, err := h.svc.pool.Query(c.Request.Context(),
		`SELECT id, name, message, signature, created_at FROM `+table+` ORDER BY created_at DESC LIMIT $1`, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "failed to fetch entries"})
		return
	}
	defer rows.Close()
	entries := []map[string]any{}
	for rows.Next() {
		var id, name, message, sig string
		var created time.Time
		if err := rows.Scan(&id, &name, &message, &sig, &created); err == nil {
			entries = append(entries, map[string]any{"id": id, "name": name,
				"message": message, "signature": sig, "createdAt": created.UTC().Format(time.RFC3339)})
		}
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "entries": entries})
}

func (h *Handler) guestbookPost(c *gin.Context) {
	h.createGuestbook(c, "guestbook")
}

func (h *Handler) portfolioGuestbookPost(c *gin.Context) {
	h.createGuestbook(c, "portfolio_guestbook")
}

func (h *Handler) createGuestbook(c *gin.Context, table string) {
	if unavailable(c, h.svc) {
		return
	}
	if !ratelimit.Allow(c.Request.Context(), h.svc.pool, table+":"+c.ClientIP(), 5, 60*60*1000) {
		c.JSON(http.StatusTooManyRequests, gin.H{"ok": false, "error": "Too many entries. Try again later."})
		return
	}
	var in struct {
		Name      string `json:"name"`
		Message   string `json:"message"`
		Signature string `json:"signature"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"ok": false, "error": "invalid body"})
		return
	}
	name := in.Name
	if len(name) > 200 {
		name = name[:200]
	}
	name = trimSpace(name)
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"ok": false, "error": "Name is required"})
		return
	}
	if len(name) > 60 {
		name = name[:60]
	}
	msg := trimSpace(in.Message)
	if len(msg) > 500 {
		msg = msg[:500]
	}
	id := ids.New()
	if _, err := h.svc.pool.Exec(c.Request.Context(), `INSERT INTO `+table+` (id, name, message, signature, ip)
		VALUES ($1,$2,$3,$4,$5)`, id, name, msg, in.Signature, c.ClientIP()); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "Failed to save entry"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"ok": true, "id": id})
}

// Anonymous blog likes. A visitor is identified by a random ID kept in
// localStorage, so one browser can like a post once and undo it. Counts are
// shared by every visitor because they live in the database.
func (h *Handler) blogLikesGet(c *gin.Context) {
	if unavailable(c, h.svc) {
		return
	}
	slug := trimSpace(c.Query("slug"))
	visitor := trimSpace(c.Query("visitorId"))
	if !validLikeKey(slug, 120) || !validLikeKey(visitor, 128) {
		c.JSON(http.StatusBadRequest, gin.H{"ok": false, "error": "invalid request"})
		return
	}
	ctx := c.Request.Context()
	var liked bool
	if err := h.svc.pool.QueryRow(ctx,
		`SELECT EXISTS(SELECT 1 FROM portfolio_blog_likes WHERE slug=$1 AND visitor_id=$2)`,
		slug, visitor).Scan(&liked); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "failed to read likes"})
		return
	}
	var count int64
	if err := h.svc.pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM portfolio_blog_likes WHERE slug=$1`, slug).Scan(&count); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "failed to count likes"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "likes": count, "liked": liked})
}

func (h *Handler) blogLikesPost(c *gin.Context) {
	if unavailable(c, h.svc) {
		return
	}
	var in struct {
		Slug      string `json:"slug"`
		VisitorID string `json:"visitorId"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"ok": false, "error": "invalid body"})
		return
	}
	slug := trimSpace(in.Slug)
	visitor := trimSpace(in.VisitorID)
	if !validLikeKey(slug, 120) || !validLikeKey(visitor, 128) {
		c.JSON(http.StatusBadRequest, gin.H{"ok": false, "error": "invalid request"})
		return
	}
	ctx := c.Request.Context()
	if !ratelimit.Allow(ctx, h.svc.pool, "portfolio_blog_likes:"+visitor, 60, 60*60*1000) {
		c.JSON(http.StatusTooManyRequests, gin.H{"ok": false, "error": "Too many likes. Try again later."})
		return
	}
	var liked bool
	if err := h.svc.pool.QueryRow(ctx,
		`SELECT EXISTS(SELECT 1 FROM portfolio_blog_likes WHERE slug=$1 AND visitor_id=$2)`,
		slug, visitor).Scan(&liked); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "failed to read likes"})
		return
	}
	var err error
	if liked {
		_, err = h.svc.pool.Exec(ctx,
			`DELETE FROM portfolio_blog_likes WHERE slug=$1 AND visitor_id=$2`, slug, visitor)
	} else {
		_, err = h.svc.pool.Exec(ctx,
			`INSERT INTO portfolio_blog_likes (slug, visitor_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
			slug, visitor)
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "failed to save like"})
		return
	}
	var count int64
	if err := h.svc.pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM portfolio_blog_likes WHERE slug=$1`, slug).Scan(&count); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "failed to count likes"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "likes": count, "liked": !liked})
}

func validLikeKey(s string, max int) bool {
	if s == "" || len(s) > max {
		return false
	}
	for _, r := range s {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') ||
			r == '-' || r == '_' || r == '/' || r == '.' {
			continue
		}
		return false
	}
	return true
}

func trimSpace(s string) string {
	out := s
	for len(out) > 0 && (out[0] == ' ' || out[0] == '\n' || out[0] == '\t' || out[0] == '\r') {
		out = out[1:]
	}
	for len(out) > 0 && (out[len(out)-1] == ' ' || out[len(out)-1] == '\n' || out[len(out)-1] == '\t' || out[len(out)-1] == '\r') {
		out = out[:len(out)-1]
	}
	return out
}

func (h *Handler) rank(c *gin.Context) {
	if h.svc.pool == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"ok": false, "error": "database unavailable"})
		return
	}
	var total, sess, medals int
	var name, nick string
	err := h.svc.pool.QueryRow(c.Request.Context(), `SELECT name, nickname, total, session_count, gold_medals
		FROM leaderboard_student_ranks WHERE student_id=$1`, c.Param("studentId")).Scan(&name, &nick, &total, &sess, &medals)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{"ok": true, "rank": nil})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "rank": map[string]any{
		"studentId": c.Param("studentId"), "name": name, "nickname": nick,
		"total": total, "sessionCount": sess, "goldMedals": medals}})
}

func (h *Handler) recompute(c *gin.Context) {
	if unavailable(c, h.svc) {
		return
	}
	students, weeks, err := h.svc.RecomputeRanks(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "internal error"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "students": students, "weeks": weeks})
}

func (h *Handler) league(c *gin.Context) {
	if unavailable(c, h.svc) {
		return
	}
	self := middleware.Current(c).ID
	list, me, key, err := h.svc.League(c.Request.Context(), time.Now().UTC(), self)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "internal error"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "week": key, "league": list, "me": me})
}

func (h *Handler) leaguePayout(c *gin.Context) {
	if unavailable(c, h.svc) {
		return
	}
	granted, err := h.svc.PayoutLeague(c.Request.Context(), time.Now().UTC())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"ok": false, "error": "internal error"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true, "granted": granted})
}
