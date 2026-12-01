package payments

import (
	"testing"
	"time"
)

func TestAccelerateExpiryCoversThroughApril(t *testing.T) {
	if got, want := accelerateExpiry(nil), accelerateUntil; !got.Equal(want) {
		t.Fatalf("accelerateExpiry(nil) = %s, want %s", got, want)
	}
	before := time.Date(2027, 1, 15, 12, 0, 0, 0, time.UTC)
	if got := accelerateExpiry(&before); !got.Equal(accelerateUntil) {
		t.Fatalf("accelerateExpiry(before) = %s, want %s", got, accelerateUntil)
	}
	after := time.Date(2027, 6, 1, 12, 0, 0, 0, time.UTC)
	if got := accelerateExpiry(&after); !got.Equal(after) {
		t.Fatalf("accelerateExpiry(after) shortened access to %s", got)
	}
}

func TestAccelerateReferenceIsAccepted(t *testing.T) {
	if !paystackRefRe.MatchString("274L-ACC-abc123-1700000000000") {
		t.Fatal("accelerate reference should be accepted")
	}
	if paystackRefRe.MatchString("274L-ACC-abc123") {
		t.Fatal("reference without a timestamp should be rejected")
	}
}
