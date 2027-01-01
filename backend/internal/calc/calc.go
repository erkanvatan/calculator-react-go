// Package calc does the calculator's arithmetic.
package calc

import (
	"errors"
	"math"
)

var (
	ErrDivisionByZero   = errors.New("division by zero")
	ErrResultOutOfRange = errors.New("result out of range")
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
	return finite(a * b)
}

// Divide returns a / b. Any division by zero is an error, including 0 / 0.
func Divide(a, b float64) (float64, error) {
	if b == 0 {
		return 0, ErrDivisionByZero
	}
	return finite(a / b)
}

// finite keeps NaN and infinity from leaving the package as a result.
func finite(x float64) (float64, error) {
	if math.IsNaN(x) || math.IsInf(x, 0) {
		return 0, ErrResultOutOfRange
	}
	return x, nil
}
