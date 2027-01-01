// Package calc does the calculator's arithmetic.
package calc

import (
	"errors"
	"math"
	"math/big"
	"strconv"
)

var (
	ErrDivisionByZero     = errors.New("division by zero")
	ErrNegativeSquareRoot = errors.New("square root of a negative number")
	ErrUndefinedResult    = errors.New("undefined result")
	ErrResultOutOfRange   = errors.New("result out of range")
	ErrResultTooSmall     = errors.New("result too small")
)

// maxDigits is the longest number to read as a decimal. A float64 holds 15
// digits, but at 14 some long fractions already fit by luck.
const maxDigits = 12

// maxExponent is the biggest power to work out on the decimal. The exact answer
// gets longer with every step, so a much bigger one would take too long.
const maxExponent = 1000

// Add returns a + b.
func Add(a, b float64) (float64, error) {
	x, y, areShort := decimals(a, b)
	if !areShort {
		return finite(a + b)
	}
	return round(x.Add(x, y))
}

// Subtract returns a - b.
func Subtract(a, b float64) (float64, error) {
	return Add(a, -b)
}

// Multiply returns a * b.
func Multiply(a, b float64) (float64, error) {
	x, y, areShort := decimals(a, b)
	if !areShort {
		return nonzero(a*b, a == 0 || b == 0)
	}
	return round(x.Mul(x, y))
}

// Divide returns a / b. Any division by zero is an error, including 0 / 0.
func Divide(a, b float64) (float64, error) {
	if b == 0 {
		return 0, ErrDivisionByZero
	}
	x, y, areShort := decimals(a, b)
	if !areShort {
		return nonzero(a/b, a == 0)
	}
	return round(x.Quo(x, y))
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
	// This also stops answers that are far too big before they are worked out.
	x, err := nonzero(math.Pow(a, b), a == 0)
	base, isShort := decimal(a)
	if err != nil || !isShort || b != math.Trunc(b) || math.Abs(b) > maxExponent {
		return x, err
	}
	exponent := big.NewInt(int64(math.Abs(b)))
	num := new(big.Int).Exp(base.Num(), exponent, nil)
	denom := new(big.Int).Exp(base.Denom(), exponent, nil)
	if b < 0 {
		num, denom = denom, num
	}
	return round(new(big.Rat).SetFrac(num, denom))
}

// Sqrt returns the square root of a.
func Sqrt(a float64) (float64, error) {
	if a < 0 {
		return 0, ErrNegativeSquareRoot
	}
	x, isShort := decimal(a)
	if !isShort {
		return finite(math.Sqrt(a))
	}
	// Int.Sqrt rounds down, so this is only the root if its square is x again.
	root := new(big.Rat).SetFrac(new(big.Int).Sqrt(x.Num()), new(big.Int).Sqrt(x.Denom()))
	if new(big.Rat).Mul(root, root).Cmp(x) != 0 {
		return finite(math.Sqrt(a))
	}
	return round(root)
}

// Percentage returns a / 100.
func Percentage(a float64) (float64, error) {
	x, isShort := decimal(a)
	if !isShort {
		return finite(a / 100)
	}
	return round(x.Quo(x, big.NewRat(100, 1)))
}

// decimal returns the decimal that people write for x. A float64 only comes
// close to 0.1, and in 0.1 + 0.2 - 0.3 that small error would be the whole answer.
//
// It returns false if x has more digits than that, like 1 / 3 or a very big
// number. No short decimal means exactly that, so float64 math is closer.
func decimal(x float64) (*big.Rat, bool) {
	d, ok := new(big.Rat).SetString(strconv.FormatFloat(x, 'g', maxDigits, 64))
	if !ok {
		// Infinity or NaN.
		return nil, false
	}
	nearest, _ := d.Float64()
	return d, nearest == x
}

// decimals returns both numbers as decimals, or false if one of them is not short.
func decimals(a, b float64) (x, y *big.Rat, areShort bool) {
	x, isShortA := decimal(a)
	y, isShortB := decimal(b)
	return x, y, isShortA && isShortB
}

func round(exact *big.Rat) (float64, error) {
	x, _ := exact.Float64()
	return nonzero(x, exact.Sign() == 0)
}

// nonzero keeps an answer that is too small for a float64 from turning into 0,
// unless the real answer is 0.
func nonzero(x float64, isZero bool) (float64, error) {
	if x == 0 && !isZero {
		return 0, ErrResultTooSmall
	}
	return finite(x)
}

// finite keeps NaN and infinity from leaving the package as a result. It also
// turns -0 into 0, because people do not write a minus before zero.
func finite(x float64) (float64, error) {
	if math.IsNaN(x) || math.IsInf(x, 0) {
		return 0, ErrResultOutOfRange
	}
	if x == 0 {
		return 0, nil
	}
	return x, nil
}
