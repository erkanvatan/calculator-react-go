package calc

import (
	"errors"
	"math"
	"testing"
)

func TestOperations(t *testing.T) {
	tests := []struct {
		name    string
		op      func(a, b float64) (float64, error)
		a, b    float64
		want    float64
		wantErr error
	}{
		{name: "add", op: Add, a: 2, b: 3, want: 5},
		{name: "add negative", op: Add, a: 2, b: -3, want: -1},
		{name: "add decimals", op: Add, a: 0.5, b: 0.25, want: 0.75},
		{name: "add overflow", op: Add, a: math.MaxFloat64, b: math.MaxFloat64, wantErr: ErrResultOutOfRange},
		{name: "add opposite infinities", op: Add, a: math.Inf(1), b: math.Inf(-1), wantErr: ErrResultOutOfRange},

		{name: "subtract", op: Subtract, a: 2, b: 3, want: -1},
		{name: "subtract negative", op: Subtract, a: 2, b: -3, want: 5},
		{name: "subtract overflow", op: Subtract, a: -math.MaxFloat64, b: math.MaxFloat64, wantErr: ErrResultOutOfRange},

		{name: "multiply", op: Multiply, a: 2, b: 3, want: 6},
		{name: "multiply negatives", op: Multiply, a: -2, b: -3, want: 6},
		{name: "multiply by zero", op: Multiply, a: 2, b: 0, want: 0},
		{name: "multiply overflow", op: Multiply, a: math.MaxFloat64, b: 2, wantErr: ErrResultOutOfRange},

		{name: "divide", op: Divide, a: 6, b: 3, want: 2},
		{name: "divide to a fraction", op: Divide, a: -1, b: 4, want: -0.25},
		{name: "divide zero", op: Divide, a: 0, b: 5, want: 0},
		{name: "divide by zero", op: Divide, a: 1, b: 0, wantErr: ErrDivisionByZero},
		{name: "divide by negative zero", op: Divide, a: 1, b: math.Copysign(0, -1), wantErr: ErrDivisionByZero},
		{name: "divide zero by zero", op: Divide, a: 0, b: 0, wantErr: ErrDivisionByZero},
		{name: "divide overflow", op: Divide, a: math.MaxFloat64, b: 0.5, wantErr: ErrResultOutOfRange},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := tt.op(tt.a, tt.b)
			if !errors.Is(err, tt.wantErr) {
				t.Fatalf("error = %v, want %v", err, tt.wantErr)
			}
			if got != tt.want {
				t.Errorf("result = %v, want %v", got, tt.want)
			}
		})
	}
}
