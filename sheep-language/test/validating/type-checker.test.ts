import { beforeAll, describe, expect, test } from 'vitest';
import { EmptyFileSystem, type LangiumDocument } from 'langium';
import { parseHelper } from 'langium/test';
import { createSheepLanguageServices } from '../../src/language/sheep-language-module.js';
import { Program } from '../../src/language/generated/ast.js';
import type { VarDecl as VisitorVarDecl } from '../../src/semantics/sheep-language-visitor.js';

let services: ReturnType<typeof createSheepLanguageServices>;
let parse: (input: string) => Promise<LangiumDocument<Program>>;

beforeAll(async () => {
    services = createSheepLanguageServices(EmptyFileSystem);
    const doParse = parseHelper<Program>(services.SheepLanguage);
    parse = (input: string) => doParse(input, { validation: true });
});

function errorMessages(document: LangiumDocument<Program>): string[] {
    expect(document.parseResult.parserErrors).toHaveLength(0);
    return (document.diagnostics ?? [])
        .filter((d) => d.severity === 1)
        .map((d) => d.message);
}

describe('SheepLanguageTypeChecker', () => {
    test('accepts a valid program with widening int -> float, sensors, units, functions, and control flow', async () => {
        const doc = await parse(`
            def void main () {
                setSpeed(200 in mm)
                var float time = getTimestamp()
                var int timeInt = getTimestamp()
                var float f = 42
                var int rem = 10 % 3
                loop time < 60000 && timeInt >= 0 {
                    var float dist = getDistance()
                    if (isClose(25.5) || !false) {
                        Forward (dist - 10) in cm
                        Backward 5 in mm
                        Left 2.5 in cm
                        Right 1 in cm
                        Clock -90
                    } else if (dist == 100) {
                        Clock 45.5
                    } else {
                        square(rem)
                    }
                    time = getTimestamp()
                }
                return
            }

            def void square (int side) {
                Forward side in cm
                Clock 90
            }

            def bool isClose (float limit) {
                var float d = getDistance()
                return d <= limit && !(d == 0)
            }

            def float toFloat (int n) {
                return n
            }
        `);

        expect(errorMessages(doc)).toHaveLength(0);
    });

    test('reports VarDecl and Assign type mismatches (including float -> int narrowing and void)', async () => {
        const doc = await parse(`
            def void helper () {
                Clock 90
            }

            def void main () {
                var int a = true
                var int b = 3.5
                var int c = helper()
                var bool flag = false
                flag = 1
            }
        `);

        const errors = errorMessages(doc);
        expect(errors).toContain("Variable 'a' expects type 'int', but got 'bool'.");
        expect(errors).toContain("Variable 'b' expects type 'int', but got 'float'.");
        expect(errors).toContain("Variable 'c' expects type 'int', but got 'void'.");
        expect(errors).toContain("Variable 'flag' expects type 'bool', but got 'int'.");
    });

    test('reports FunctionCall arity and argument type mismatches', async () => {
        const doc = await parse(`
            def void moveBy (int dist, bool fast) {
                Forward dist in cm
            }

            def void main () {
                moveBy(10)
                moveBy(true, 42)
            }
        `);

        const errors = errorMessages(doc);
        expect(errors).toContain("Function 'moveBy' expects 2 argument(s), but got 1.");
        expect(errors).toContain("Argument 1 of 'moveBy' expects type 'int', but got 'bool'.");
        expect(errors).toContain("Argument 2 of 'moveBy' expects type 'bool', but got 'int'.");
    });

    test('reports non-boolean conditions in If and While', async () => {
        const doc = await parse(`
            def void main () {
                if (42) {
                    Clock 90
                }
                loop 1.5 {
                    Clock 90
                }
            }
        `);

        const errors = errorMessages(doc);
        expect(errors).toContain("If condition must be of type 'bool', but got 'int'.");
        expect(errors).toContain("Loop condition must be of type 'bool', but got 'float'.");
    });

    test('reports Return type mismatches, missing return value, and value returned in void function', async () => {
        const doc = await parse(`
            def void main () {
                return 1
            }

            def int f1 () {
                return
            }

            def bool f2 () {
                return 10
            }
        `);

        const errors = errorMessages(doc);
        expect(errors).toContain("Cannot return a value from a 'void' function.");
        expect(errors).toContain("Function expects a return value of type 'int'.");
        expect(errors).toContain("Return statement expects type 'bool', but got 'int'.");
    });

    test('reports invalid BinOp and UnOp operand types', async () => {
        const doc = await parse(`
            def void main () {
                var bool a = 1 && 2
                var bool b = true == 1
                var bool c = true < 5
                var int d = 3.5 % 2
                var int e = 1 + true
                var bool f = !10
                var int g = -false
            }
        `);

        const errors = errorMessages(doc);
        expect(errors).toContain("Operator '&&' expects 'bool', but got 'int'.");
        expect(errors).toContain("Cannot compare 'bool' and 'int' with '=='.");
        expect(errors).toContain("Operator '<' expects a numeric value ('int' or 'float'), but got 'bool'.");
        expect(errors).toContain("Operator '%' expects 'int', but got 'float'.");
        expect(errors).toContain("Operator '+' expects a numeric value ('int' or 'float'), but got 'bool'.");
        expect(errors).toContain("Operator '!' expects 'bool', but got 'int'.");
        expect(errors).toContain("Unary '-' expects a numeric value ('int' or 'float'), but got 'bool'.");
    });

    test('reports non-numeric expressions in actions and unit conversions', async () => {
        const doc = await parse(`
            def void main () {
                Forward true
                Left true in mm
                Clock false
                setSpeed(true)
            }
        `);

        const errors = errorMessages(doc);
        expect(errors).toContain("Move distance must be numeric ('int' or 'float'), but got 'bool'.");
        expect(errors).toContain("Unit conversion expects a numeric value ('int' or 'float'), but got 'bool'.");
        expect(errors).toContain("Rotation angle must be numeric ('int' or 'float'), but got 'bool'.");
        expect(errors).toContain("Speed must be numeric ('int' or 'float'), but got 'bool'.");
    });

    test('highlights only the offending operand for BinOp errors', async () => {
        const doc = await parse(`
            def void main () {
                var float time = getTimestamp()
                if (time && 60000) {
                    Clock 90
                }
            }
        `);

        const diagnostics = (doc.diagnostics ?? []).filter((d) => d.severity === 1);
        expect(diagnostics).toHaveLength(2);

        const floatDiag = diagnostics.find((d) => d.message.includes("'float'"));
        const intDiag = diagnostics.find((d) => d.message.includes("'int'"));

        expect(floatDiag).toBeDefined();
        expect(intDiag).toBeDefined();
        expect(doc.textDocument.getText(floatDiag!.range)).toBe('time');
        expect(doc.textDocument.getText(intDiag!.range)).toBe('60000');
    });

    test('supports inferType() directly for reuse by compiler or interpreter', async () => {
        const doc = await parse(`
            def void main () {
                var float x = 1 + 2.5
            }
        `);

        expect(errorMessages(doc)).toHaveLength(0);
        const varDecl = doc.parseResult.value.functions[0].instructions[0] as unknown as VisitorVarDecl;
        const inferred = services.SheepLanguage.visitors.SheepLanguageTypeChecker.inferType(varDecl.value);
        expect(inferred).toBe('float');
    });
});
