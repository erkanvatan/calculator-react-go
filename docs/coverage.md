# Test coverage

How much of the code the tests run. Made by `make coverage`, so do not edit it by hand.

## Backend

```text
cmd/server/main.go:20:        main                   0.0%
cmd/server/main.go:26:        run                    0.0%
cmd/server/main.go:60:        newHandler           100.0%
internal/api/api.go:31:       NewHandler           100.0%
internal/api/api.go:47:       binary               100.0%
internal/api/api.go:67:       unary                100.0%
internal/api/api.go:87:       readRequest           86.7%
internal/api/api.go:115:      writeResult          100.0%
internal/api/api.go:139:      writeInvalidRequest  100.0%
internal/api/api.go:143:      writeError           100.0%
internal/api/api.go:147:      writeJSON             75.0%
internal/calc/calc.go:28:     Add                  100.0%
internal/calc/calc.go:37:     Subtract             100.0%
internal/calc/calc.go:42:     Multiply             100.0%
internal/calc/calc.go:51:     Divide               100.0%
internal/calc/calc.go:64:     Power                100.0%
internal/calc/calc.go:87:     Sqrt                 100.0%
internal/calc/calc.go:104:    Percentage           100.0%
internal/calc/calc.go:117:    decimal              100.0%
internal/calc/calc.go:128:    decimals             100.0%
internal/calc/calc.go:134:    round                100.0%
internal/calc/calc.go:141:    nonzero              100.0%
internal/calc/calc.go:150:    finite               100.0%
total:                        (statements)          82.0%
```

## Frontend

```text
------------------|---------|----------|---------|---------|---------------------
File              | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s   
------------------|---------|----------|---------|---------|---------------------
All files         |   98.69 |    97.36 |   99.23 |   98.64 |                     
 src              |       0 |      100 |     100 |       0 |                     
  main.tsx        |       0 |      100 |     100 |       0 | 3-5                 
 src/api          |     100 |      100 |     100 |     100 |                     
  client.ts       |     100 |      100 |     100 |     100 |                     
 src/calculator   |   98.55 |       96 |   98.94 |   98.48 |                     
  Answer.tsx      |     100 |      100 |     100 |     100 |                     
  Calculator.tsx  |   97.98 |    94.78 |   98.38 |   97.86 | 219,390,425-427,519 
  Help.tsx        |     100 |      100 |     100 |     100 |                     
  Icon.tsx        |     100 |      100 |     100 |     100 |                     
  continueFrom.ts |     100 |      100 |     100 |     100 |                     
  evaluate.ts     |     100 |      100 |     100 |     100 |                     
  formatResult.ts |     100 |      100 |     100 |     100 |                     
  keys.tsx        |     100 |      100 |     100 |     100 |                     
  savedText.ts    |     100 |      100 |     100 |     100 |                     
  useHold.ts      |     100 |      100 |     100 |     100 |                     
  useUndo.ts      |     100 |      100 |     100 |     100 |                     
 src/expression   |     100 |      100 |     100 |     100 |                     
  errors.ts       |     100 |      100 |     100 |     100 |                     
  parse.ts        |     100 |      100 |     100 |     100 |                     
  symbols.ts      |     100 |      100 |     100 |     100 |                     
  tidy.ts         |     100 |      100 |     100 |     100 |                     
  tokenize.ts     |     100 |      100 |     100 |     100 |                     
------------------|---------|----------|---------|---------|---------------------
```
