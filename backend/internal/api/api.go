// Package api exposes the calc operations as a JSON API.
package api

import (
	"encoding/json/v2"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"

	"github.com/erkanvatan/calculator-react-go/internal/calc"
)

const maxBodyBytes = 1 << 10

type resultResponse struct {
	Result float64 `json:"result"`
}

type errorResponse struct {
	Error errorBody `json:"error"`
}

type errorBody struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

// NewHandler returns the handler for every path under /api/.
func NewHandler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/api/", func(w http.ResponseWriter, _ *http.Request) {
		writeError(w, http.StatusNotFound, "not_found", "No such endpoint")
	})
	mux.HandleFunc("/api/v1/add", binary(calc.Add))
	mux.HandleFunc("/api/v1/subtract", binary(calc.Subtract))
	mux.HandleFunc("/api/v1/multiply", binary(calc.Multiply))
	mux.HandleFunc("/api/v1/divide", binary(calc.Divide))
	mux.HandleFunc("/api/v1/power", binary(calc.Power))
	mux.HandleFunc("/api/v1/sqrt", unary(calc.Sqrt))
	mux.HandleFunc("/api/v1/percentage", unary(calc.Percentage))
	return mux
}

// binary turns a two-operand operation into an endpoint.
func binary(op func(a, b float64) (float64, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Pointers tell a missing or null field apart from a real 0.
		var operands struct {
			A *float64 `json:"a"`
			B *float64 `json:"b"`
		}
		if !readRequest(w, r, &operands) {
			return
		}
		if operands.A == nil || operands.B == nil {
			writeInvalidRequest(w, `Fields "a" and "b" are required and must be numbers`)
			return
		}
		result, err := op(*operands.A, *operands.B)
		writeResult(w, result, err)
	}
}

// unary turns a one-operand operation into an endpoint.
func unary(op func(a float64) (float64, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// A pointer tells a missing or null field apart from a real 0.
		var operand struct {
			A *float64 `json:"a"`
		}
		if !readRequest(w, r, &operand) {
			return
		}
		if operand.A == nil {
			writeInvalidRequest(w, `Field "a" is required and must be a number`)
			return
		}
		result, err := op(*operand.A)
		writeResult(w, result, err)
	}
}

// readRequest decodes the JSON body of a POST into dst. If it returns false,
// it has already written the error response.
func readRequest(w http.ResponseWriter, r *http.Request, dst any) bool {
	// The mux could check the method, but its 405 response is plain text.
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", http.MethodPost)
		writeError(w, http.StatusMethodNotAllowed, "method_not_allowed", "Use POST for this endpoint")
		return false
	}

	// Read everything before decoding, so an oversized body is always a 413,
	// even when it starts with bad JSON.
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	if _, tooLarge := errors.AsType[*http.MaxBytesError](err); tooLarge {
		writeError(w, http.StatusRequestEntityTooLarge, "request_too_large",
			fmt.Sprintf("Request body must be at most %d bytes", maxBodyBytes))
		return false
	}
	if err != nil {
		writeInvalidRequest(w, "Could not read the request body")
		return false
	}

	if err := json.Unmarshal(body, dst, json.RejectUnknownMembers(true)); err != nil {
		writeInvalidRequest(w, "Request body must be one JSON object with only the expected number fields")
		return false
	}
	return true
}

func writeResult(w http.ResponseWriter, result float64, err error) {
	switch {
	case err == nil:
		writeJSON(w, http.StatusOK, resultResponse{Result: result})
	case errors.Is(err, calc.ErrDivisionByZero):
		writeError(w, http.StatusUnprocessableEntity, "division_by_zero", "Cannot divide by zero")
	case errors.Is(err, calc.ErrNegativeSquareRoot):
		writeError(w, http.StatusUnprocessableEntity, "negative_square_root",
			"Cannot take the square root of a negative number")
	case errors.Is(err, calc.ErrUndefinedResult):
		writeError(w, http.StatusUnprocessableEntity, "undefined_result",
			"A negative number to a fractional power has no real answer")
	case errors.Is(err, calc.ErrResultOutOfRange):
		writeError(w, http.StatusUnprocessableEntity, "result_out_of_range",
			"The answer is too large for this calculator")
	case errors.Is(err, calc.ErrResultTooSmall):
		writeError(w, http.StatusUnprocessableEntity, "result_too_small",
			"The answer is too close to zero for this calculator")
	default:
		log.Printf("unmapped calc error: %v", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "Something went wrong")
	}
}

func writeInvalidRequest(w http.ResponseWriter, message string) {
	writeError(w, http.StatusBadRequest, "invalid_request", message)
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, errorResponse{Error: errorBody{Code: code, Message: message}})
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.MarshalWrite(w, body); err != nil {
		log.Printf("write response: %v", err)
	}
}
