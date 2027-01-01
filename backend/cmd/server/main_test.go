package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"testing/fstest"
	"time"
)

func TestHandler(t *testing.T) {
	const page = "<!doctype html><title>Calculator</title>"
	staticDir := t.TempDir()
	if err := os.CopyFS(staticDir, fstest.MapFS{
		"index.html":      {Data: []byte(page)},
		"assets/index.js": {Data: []byte("start()")},
	}); err != nil {
		t.Fatal(err)
	}

	const (
		html  = "text/html; charset=utf-8"
		js    = "text/javascript; charset=utf-8"
		json  = "application/json"
		plain = "text/plain; charset=utf-8"
	)
	tests := []struct {
		name, staticDir, method, path, body string
		status                              int
		contentType, cacheControl, want     string
	}{
		{"page", staticDir, http.MethodGet, "/", "", 200, html, "no-cache", page},
		{"asset", staticDir, http.MethodGet, "/assets/index.js", "", 200, js, "no-cache", "start()"},
		{"unknown page", staticDir, http.MethodGet, "/nope", "", 404, plain, "", "not found"},
		{"API next to the page", staticDir, http.MethodPost, "/api/v1/add", `{"a":2,"b":3}`, 200, json, "", `{"result":5}`},
		{"unknown API path", staticDir, http.MethodGet, "/api/nope", "", 404, json, "", `"not_found"`},
		{"API only", "", http.MethodPost, "/api/v1/add", `{"a":2,"b":3}`, 200, json, "", `{"result":5}`},
		{"no page when API only", "", http.MethodGet, "/", "", 404, plain, "", "not found"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			req := httptest.NewRequest(tt.method, tt.path, strings.NewReader(tt.body))
			newHandler(tt.staticDir).ServeHTTP(rec, req)

			if rec.Code != tt.status {
				t.Errorf("status = %d, want %d", rec.Code, tt.status)
			}
			if got := rec.Header().Get("Content-Type"); got != tt.contentType {
				t.Errorf("Content-Type = %q, want %q", got, tt.contentType)
			}
			if got := rec.Header().Get("Cache-Control"); got != tt.cacheControl {
				t.Errorf("Cache-Control = %q, want %q", got, tt.cacheControl)
			}
			if got := rec.Body.String(); !strings.Contains(got, tt.want) {
				t.Errorf("body = %q, want it to contain %q", got, tt.want)
			}
		})
	}
}

func TestPageIsSentAgainAfterRollback(t *testing.T) {
	staticDir := t.TempDir()
	if err := os.CopyFS(staticDir, fstest.MapFS{"index.html": {Data: []byte("old page")}}); err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	// The browser still has the page of a newer build.
	req.Header.Set("If-Modified-Since", time.Now().Add(time.Hour).UTC().Format(http.TimeFormat))
	rec := httptest.NewRecorder()
	newHandler(staticDir).ServeHTTP(rec, req)

	if rec.Code != http.StatusOK || rec.Body.String() != "old page" {
		t.Errorf("got %d %q, want 200 and the old page", rec.Code, rec.Body)
	}
}
