package calc

import (
	"errors"
	"math"
	"testing"
)

func TestBinaryOperations(t *testing.T) {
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
		{name: "multiply underflow", op: Multiply, a: 1e-200, b: 1e-200, wantErr: ErrResultTooSmall},

		{name: "divide", op: Divide, a: 6, b: 3, want: 2},
		{name: "divide to a fraction", op: Divide, a: -1, b: 4, want: -0.25},
		{name: "divide zero", op: Divide, a: 0, b: 5, want: 0},
		{name: "divide by zero", op: Divide, a: 1, b: 0, wantErr: ErrDivisionByZero},
		{name: "divide by negative zero", op: Divide, a: 1, b: math.Copysign(0, -1), wantErr: ErrDivisionByZero},
		{name: "divide zero by zero", op: Divide, a: 0, b: 0, wantErr: ErrDivisionByZero},
		{name: "divide overflow", op: Divide, a: math.MaxFloat64, b: 0.5, wantErr: ErrResultOutOfRange},
		{name: "divide underflow", op: Divide, a: 1e-200, b: 1e200, wantErr: ErrResultTooSmall},

		{name: "power", op: Power, a: 2, b: 3, want: 8},
		{name: "power with negative exponent", op: Power, a: 2, b: -1, want: 0.5},
		{name: "power with fractional exponent", op: Power, a: 9, b: 0.5, want: 3},
		{name: "power of a negative", op: Power, a: -2, b: 3, want: -8},
		{name: "power zero to zero", op: Power, a: 0, b: 0, want: 1},
		{name: "power of zero", op: Power, a: 0, b: 2, want: 0},
		{name: "power zero to a negative", op: Power, a: 0, b: -1, wantErr: ErrDivisionByZero},
		{name: "power negative zero to a negative", op: Power, a: math.Copysign(0, -1), b: -1, wantErr: ErrDivisionByZero},
		{name: "power with no real answer", op: Power, a: -8, b: 0.5, wantErr: ErrUndefinedResult},
		{name: "power overflow", op: Power, a: 10, b: 309, wantErr: ErrResultOutOfRange},
		{name: "power negative overflow", op: Power, a: -10, b: 309, wantErr: ErrResultOutOfRange},
		{name: "power underflow", op: Power, a: 10, b: -400, wantErr: ErrResultTooSmall},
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

func TestUnaryOperations(t *testing.T) {
	tests := []struct {
		name    string
		op      func(a float64) (float64, error)
		a       float64
		want    float64
		wantErr error
	}{
		{name: "sqrt", op: Sqrt, a: 9, want: 3},
		{name: "sqrt to a fraction", op: Sqrt, a: 2, want: math.Sqrt2},
		{name: "sqrt of zero", op: Sqrt, a: 0, want: 0},
		{name: "sqrt of a negative", op: Sqrt, a: -1, wantErr: ErrNegativeSquareRoot},
		{name: "sqrt of infinity", op: Sqrt, a: math.Inf(1), wantErr: ErrResultOutOfRange},

		{name: "percentage", op: Percentage, a: 50, want: 0.5},
		{name: "percentage of a negative", op: Percentage, a: -50, want: -0.5},
		{name: "percentage of zero", op: Percentage, a: 0, want: 0},
		{name: "percentage of a fraction", op: Percentage, a: 0.5, want: 0.005},
		{name: "percentage underflow", op: Percentage, a: math.SmallestNonzeroFloat64, wantErr: ErrResultTooSmall},
		{name: "percentage of infinity", op: Percentage, a: math.Inf(1), wantErr: ErrResultOutOfRange},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := tt.op(tt.a)
			if !errors.Is(err, tt.wantErr) {
				t.Fatalf("error = %v, want %v", err, tt.wantErr)
			}
			if got != tt.want {
				t.Errorf("result = %v, want %v", got, tt.want)
			}
		})
	}
}
