// Package calc does the calculator's arithmetic.
package calc

import (
	"errors"
	"math"
)

var (
	ErrDivisionByZero     = errors.New("division by zero")
	ErrNegativeSquareRoot = errors.New("square root of a negative number")
	ErrUndefinedResult    = errors.New("undefined result")
	ErrResultOutOfRange   = errors.New("result out of range")
	ErrResultTooSmall     = errors.New("result too small")
)

// Add returns a + b.
func Add(a, b float64) (float64, error) {
	return finite(a + b)
}

// Subtract returns a - b.
func Subtract(a, b float64) (float64, error) {
	return finite(a - b)
}

// Multiply returns a * b.
func Multiply(a, b float64) (float64, error) {
	return nonzero(a*b, a == 0 || b == 0)
}

// Divide returns a / b. Any division by zero is an error, including 0 / 0.
func Divide(a, b float64) (float64, error) {
	if b == 0 {
		return 0, ErrDivisionByZero
	}
	return nonzero(a/b, a == 0)
}

// Power returns a ^ b. 0 ^ 0 is 1. Zero to a negative power is a division by
// zero, because a ^ -b is 1 / a ^ b.
func Power(a, b float64) (float64, error) {
	if a == 0 && b < 0 {
		return 0, ErrDivisionByZero
	}
	if a < 0 && b != math.Trunc(b) {
		return 0, ErrUndefinedResult
	}
	return nonzero(math.Pow(a, b), a == 0)
}

// Sqrt returns the square root of a.
func Sqrt(a float64) (float64, error) {
	if a < 0 {
		return 0, ErrNegativeSquareRoot
	}
	return finite(math.Sqrt(a))
}

// Percentage returns a / 100.
func Percentage(a float64) (float64, error) {
	return nonzero(a/100, a == 0)
}

// nonzero keeps an answer that is too small for a float64 from turning into 0,
// unless the real answer is 0.
func nonzero(x float64, isZero bool) (float64, error) {
	if x == 0 && !isZero {
		return 0, ErrResultTooSmall
	}
	return finite(x)
}

// finite keeps NaN and infinity from leaving the package as a result.
func finite(x float64) (float64, error) {
	if math.IsNaN(x) || math.IsInf(x, 0) {
		return 0, ErrResultOutOfRange
	}
	return x, nil
}
