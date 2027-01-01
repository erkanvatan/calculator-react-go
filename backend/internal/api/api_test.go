package api

import (
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func send(method, path, body string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	NewHandler().ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
	return rec
}

func checkError(t *testing.T, rec *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	if rec.Code != status {
		t.Errorf("status = %d, want %d", rec.Code, status)
	}
	if got := rec.Header().Get("Content-Type"); got != "application/json" {
		t.Errorf("Content-Type = %q, want application/json", got)
	}
	var got errorResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatalf("body %q is not JSON: %v", rec.Body, err)
	}
	if got.Error.Code != code {
		t.Errorf("code = %q, want %q", got.Error.Code, code)
	}
	if got.Error.Message == "" {
		t.Error("message is empty")
	}
}

func TestResults(t *testing.T) {
	tests := []struct {
		name, path, body, want string
	}{
		{"add", "/api/v1/add", `{"a":2,"b":3}`, `{"result":5}`},
		{"subtract", "/api/v1/subtract", `{"a":2,"b":3}`, `{"result":-1}`},
		{"multiply", "/api/v1/multiply", `{"a":2,"b":3}`, `{"result":6}`},
		{"divide", "/api/v1/divide", `{"a":6,"b":3}`, `{"result":2}`},
		{"power", "/api/v1/power", `{"a":2,"b":3}`, `{"result":8}`},
		{"power zero to zero", "/api/v1/power", `{"a":0,"b":0}`, `{"result":1}`},
		{"sqrt", "/api/v1/sqrt", `{"a":9}`, `{"result":3}`},
		{"sqrt of zero", "/api/v1/sqrt", `{"a":0}`, `{"result":0}`},
		{"percentage", "/api/v1/percentage", `{"a":50}`, `{"result":0.5}`},
		{"field order does not matter", "/api/v1/divide", `{"b":3,"a":6}`, `{"result":2}`},
		{"zero is a value", "/api/v1/add", `{"a":0,"b":0}`, `{"result":0}`},
		{"decimals add up", "/api/v1/add", `{"a":0.1,"b":0.2}`, `{"result":0.3}`},
		{"decimals multiply", "/api/v1/multiply", `{"a":0.1,"b":3}`, `{"result":0.3}`},
		{"zero has no minus", "/api/v1/multiply", `{"a":-1,"b":0}`, `{"result":0}`},
		{"raw value is not rounded", "/api/v1/divide", `{"a":2,"b":3}`, `{"result":0.6666666666666666}`},
		{"body at the size limit", "/api/v1/add", pad(`{"a":2,"b":3}`, 1024), `{"result":5}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := send(http.MethodPost, tt.path, tt.body)
			if rec.Code != http.StatusOK {
				t.Errorf("status = %d, want 200", rec.Code)
			}
			if got := rec.Header().Get("Content-Type"); got != "application/json" {
				t.Errorf("Content-Type = %q, want application/json", got)
			}
			if got := rec.Body.String(); got != tt.want {
				t.Errorf("body = %s, want %s", got, tt.want)
			}
		})
	}
}

func TestInvalidRequest(t *testing.T) {
	tests := []struct{ name, body string }{
		{"empty body", ``},
		{"broken JSON", `{"a":2,`},
		{"text after the object", `{"a":2,"b":3} x`},
		{"second object", `{"a":2,"b":3}{"a":2,"b":3}`},
		{"array", `[2,3]`},
		{"null", `null`},
		{"missing a", `{"b":3}`},
		{"missing b", `{"a":2}`},
		{"null field", `{"a":2,"b":null}`},
		{"unknown field", `{"a":2,"b":3,"c":4}`},
		{"field in the wrong case", `{"A":2,"b":3}`},
		{"repeated field", `{"a":2,"b":3,"a":4}`},
		{"string field", `{"a":"2","b":3}`},
		{"boolean field", `{"a":true,"b":3}`},
		{"number too big", `{"a":1e400,"b":3}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := send(http.MethodPost, "/api/v1/add", tt.body)
			checkError(t, rec, http.StatusBadRequest, "invalid_request")
		})
	}
}

func TestInvalidUnaryRequest(t *testing.T) {
	tests := []struct{ name, body string }{
		{"missing a", `{}`},
		{"null a", `{"a":null}`},
		{"second operand", `{"a":9,"b":3}`},
		{"string field", `{"a":"9"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := send(http.MethodPost, "/api/v1/sqrt", tt.body)
			checkError(t, rec, http.StatusBadRequest, "invalid_request")
		})
	}
}

func TestNotFound(t *testing.T) {
	for _, path := range []string{"/api/", "/api/v1/modulo", "/api/v2/add", "/api/v1/add/"} {
		t.Run(path, func(t *testing.T) {
			rec := send(http.MethodPost, path, `{"a":2,"b":3}`)
			checkError(t, rec, http.StatusNotFound, "not_found")
		})
	}
}

func TestMethodNotAllowed(t *testing.T) {
	tests := []struct{ method, path string }{
		{http.MethodGet, "/api/v1/add"},
		{http.MethodPut, "/api/v1/add"},
		{http.MethodDelete, "/api/v1/add"},
		{http.MethodGet, "/api/v1/sqrt"},
	}
	for _, tt := range tests {
		t.Run(tt.method+" "+tt.path, func(t *testing.T) {
			rec := send(tt.method, tt.path, "")
			checkError(t, rec, http.StatusMethodNotAllowed, "method_not_allowed")
			if got := rec.Header().Get("Allow"); got != http.MethodPost {
				t.Errorf("Allow = %q, want POST", got)
			}
		})
	}
}

func TestRequestTooLarge(t *testing.T) {
	tests := []struct{ name, body string }{
		{"valid JSON", pad(`{"a":2,"b":3}`, 1025)},
		{"broken JSON", pad(`{"a":`, 1025)},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := send(http.MethodPost, "/api/v1/add", tt.body)
			checkError(t, rec, http.StatusRequestEntityTooLarge, "request_too_large")
		})
	}
}

func TestMathErrors(t *testing.T) {
	tests := []struct{ name, path, body, code string }{
		{"divide by zero", "/api/v1/divide", `{"a":1,"b":0}`, "division_by_zero"},
		{"overflow", "/api/v1/multiply", `{"a":1e308,"b":10}`, "result_out_of_range"},
		{"zero to a negative power", "/api/v1/power", `{"a":0,"b":-1}`, "division_by_zero"},
		{"power with no real answer", "/api/v1/power", `{"a":-8,"b":0.5}`, "undefined_result"},
		{"power overflow", "/api/v1/power", `{"a":10,"b":400}`, "result_out_of_range"},
		{"power underflow", "/api/v1/power", `{"a":10,"b":-400}`, "result_too_small"},
		{"root of a negative", "/api/v1/sqrt", `{"a":-1}`, "negative_square_root"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := send(http.MethodPost, tt.path, tt.body)
			checkError(t, rec, http.StatusUnprocessableEntity, tt.code)
		})
	}
}

func TestUnmappedMathError(t *testing.T) {
	rec := httptest.NewRecorder()
	writeResult(rec, 0, errors.New("new calc error"))
	checkError(t, rec, http.StatusInternalServerError, "internal_error")
}

// pad adds trailing spaces, which JSON allows, until body is size bytes long.
func pad(body string, size int) string {
	return body + strings.Repeat(" ", size-len(body))
}
