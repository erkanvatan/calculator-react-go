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
		{name: "add decimals that a float64 cannot hold", op: Add, a: 0.1, b: 0.2, want: 0.3},
		{name: "add big whole numbers", op: Add, a: 1 << 60, b: 128, want: 1<<60 + 128},
		{name: "add tiny numbers", op: Add, a: math.SmallestNonzeroFloat64, b: 0, want: math.SmallestNonzeroFloat64},
		{name: "add a number too long to be a decimal", op: Add, a: 0.1 + 1e-14, b: 0.2, want: 0.30000000000001004},
		{name: "add thirds", op: Add, a: 1.0 / 3, b: 2.0 / 3, want: 1},
		{name: "add NaN", op: Add, a: math.NaN(), b: 1, wantErr: ErrResultOutOfRange},
		{name: "add overflow", op: Add, a: math.MaxFloat64, b: math.MaxFloat64, wantErr: ErrResultOutOfRange},
		{name: "add opposite infinities", op: Add, a: math.Inf(1), b: math.Inf(-1), wantErr: ErrResultOutOfRange},

		{name: "subtract", op: Subtract, a: 2, b: 3, want: -1},
		{name: "subtract negative", op: Subtract, a: 2, b: -3, want: 5},
		{name: "subtract decimals that a float64 cannot hold", op: Subtract, a: 100, b: 99.99, want: 0.01},
		{name: "subtract to zero", op: Subtract, a: 0.3, b: 0.3, want: 0},
		{name: "subtract big whole numbers", op: Subtract, a: 1 << 60, b: 1<<60 - 128, want: 128},
		{name: "subtract overflow", op: Subtract, a: -math.MaxFloat64, b: math.MaxFloat64, wantErr: ErrResultOutOfRange},

		{name: "multiply", op: Multiply, a: 2, b: 3, want: 6},
		{name: "multiply negatives", op: Multiply, a: -2, b: -3, want: 6},
		{name: "multiply by zero", op: Multiply, a: 2, b: 0, want: 0},
		{name: "multiply a negative by zero", op: Multiply, a: -1, b: 0, want: 0},
		{name: "multiply a negative third by zero", op: Multiply, a: -1.0 / 3, b: 0, want: 0},
		{name: "multiply decimals that a float64 cannot hold", op: Multiply, a: 0.1, b: 3, want: 0.3},
		{name: "multiply a decimal to a whole number", op: Multiply, a: 1.1, b: 100, want: 110},
		{name: "multiply a third", op: Multiply, a: 1.0 / 3, b: 3, want: 1},
		{name: "multiply overflow", op: Multiply, a: math.MaxFloat64, b: 2, wantErr: ErrResultOutOfRange},
		{name: "multiply underflow", op: Multiply, a: 1e-200, b: 1e-200, wantErr: ErrResultTooSmall},

		{name: "divide", op: Divide, a: 6, b: 3, want: 2},
		{name: "divide to a fraction", op: Divide, a: -1, b: 4, want: -0.25},
		{name: "divide zero", op: Divide, a: 0, b: 5, want: 0},
		{name: "divide zero by a negative", op: Divide, a: 0, b: -5, want: 0},
		{name: "divide decimals that a float64 cannot hold", op: Divide, a: 0.3, b: 0.1, want: 3},
		{name: "divide a third", op: Divide, a: 1.0 / 3, b: 2, want: 1.0 / 6},
		{name: "divide by zero", op: Divide, a: 1, b: 0, wantErr: ErrDivisionByZero},
		{name: "divide by negative zero", op: Divide, a: 1, b: math.Copysign(0, -1), wantErr: ErrDivisionByZero},
		{name: "divide zero by zero", op: Divide, a: 0, b: 0, wantErr: ErrDivisionByZero},
		{name: "divide overflow", op: Divide, a: math.MaxFloat64, b: 0.5, wantErr: ErrResultOutOfRange},
		{name: "divide underflow", op: Divide, a: 1e-200, b: 1e200, wantErr: ErrResultTooSmall},

		{name: "power", op: Power, a: 2, b: 3, want: 8},
		{name: "power with negative exponent", op: Power, a: 2, b: -1, want: 0.5},
		{name: "power with fractional exponent", op: Power, a: 9, b: 0.5, want: 3},
		{name: "power of a negative", op: Power, a: -2, b: 3, want: -8},
		{name: "power of a decimal that a float64 cannot hold", op: Power, a: 1.1, b: 2, want: 1.21},
		{name: "power of a negative decimal", op: Power, a: -0.1, b: 3, want: -0.001},
		{name: "power of a decimal with negative exponent", op: Power, a: 0.1, b: -3, want: 1000},
		{name: "power of a third", op: Power, a: 1.0 / 3, b: 2, want: 1.0 / 9},
		{name: "power with a huge exponent", op: Power, a: 1, b: 1e300, want: 1},
		{name: "power zero to zero", op: Power, a: 0, b: 0, want: 1},
		{name: "power of zero", op: Power, a: 0, b: 2, want: 0},
		{name: "power of negative zero", op: Power, a: math.Copysign(0, -1), b: 3, want: 0},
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
			// -0 == 0 in Go, so look at the sign too.
			if got != tt.want || math.Signbit(got) != math.Signbit(tt.want) {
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
		{name: "sqrt of a decimal that a float64 cannot hold", op: Sqrt, a: 10.89, want: 3.3},
		{name: "sqrt of a third", op: Sqrt, a: 1.0 / 3, want: math.Sqrt(1.0 / 3)},
		{name: "sqrt of zero", op: Sqrt, a: 0, want: 0},
		{name: "sqrt of negative zero", op: Sqrt, a: math.Copysign(0, -1), want: 0},
		{name: "sqrt of a negative", op: Sqrt, a: -1, wantErr: ErrNegativeSquareRoot},
		{name: "sqrt of infinity", op: Sqrt, a: math.Inf(1), wantErr: ErrResultOutOfRange},

		{name: "percentage", op: Percentage, a: 50, want: 0.5},
		{name: "percentage of a negative", op: Percentage, a: -50, want: -0.5},
		{name: "percentage of zero", op: Percentage, a: 0, want: 0},
		{name: "percentage of a fraction", op: Percentage, a: 0.5, want: 0.005},
		{name: "percentage of a decimal that a float64 cannot hold", op: Percentage, a: 1.1, want: 0.011},
		{name: "percentage of a big whole number", op: Percentage, a: 1 << 60, want: (1 << 60) / 100.0},
		{name: "percentage underflow", op: Percentage, a: math.SmallestNonzeroFloat64, wantErr: ErrResultTooSmall},
		{name: "percentage of a third", op: Percentage, a: 1.0 / 3, want: 0.003333333333333333},
		{name: "percentage of infinity", op: Percentage, a: math.Inf(1), wantErr: ErrResultOutOfRange},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := tt.op(tt.a)
			if !errors.Is(err, tt.wantErr) {
				t.Fatalf("error = %v, want %v", err, tt.wantErr)
			}
			// -0 == 0 in Go, so look at the sign too.
			if got != tt.want || math.Signbit(got) != math.Signbit(tt.want) {
				t.Errorf("result = %v, want %v", got, tt.want)
			}
		})
	}
}
