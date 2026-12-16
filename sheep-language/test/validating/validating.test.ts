import { beforeAll, describe, expect, test } from "vitest";
import { EmptyFileSystem, type LangiumDocument } from "langium";
import { expandToString as s } from "langium/generate";
import { parseHelper } from "langium/test";
import type { Diagnostic } from "vscode-languageserver-types";
import { createSheepLanguageServices } from "../../src/language/sheep-language-module.js";
import { Program, isProgram } from "../../src/language/generated/ast.js";

let services: ReturnType<typeof createSheepLanguageServices>;
let parse:    ReturnType<typeof parseHelper<Program>>;
let document: LangiumDocument<Program> | undefined;

beforeAll(async () => {
    services = createSheepLanguageServices(EmptyFileSystem);
    const doParse = parseHelper<Program>(services.SheepLanguage);
    parse = (input: string) => doParse(input, { validation: true });

    // activate the following if your linking test requires elements from a built-in library, for example
    // await services.shared.workspace.WorkspaceManager.initializeWorkspace([]);
});

describe('Validating', () => {

    test('check no errors', async () => {
        document = await parse(`
            def void main () {
                Clock 90
            }
        `);

        expect(
            // here we first check for validity of the parsed document object by means of the reusable function
            //  'checkDocumentValid()' to sort out (critical) typos first,
            // and then evaluate the diagnostics by converting them into human readable strings;
            // note that 'toHaveLength()' works for arrays and strings alike ;-)
            checkDocumentValid(document) || document?.diagnostics?.map(diagnosticToString)?.join('\n')
        ).toHaveLength(0);
    });

    test('check main function validation', async () => {
        document = await parse(`
            def void square () {
                Clock 90
            }
        `);

        expect(
          checkDocumentValid(document) ||
            document?.diagnostics?.map(diagnosticToString)?.join("\n"),
        ).toEqual(
          // 'expect.stringContaining()' makes our test robust against future additions of further validation rules
          expect.stringContaining("Program must contain a main function."),
        );
    });

    test('check duplicate argument names', async () => {
        document = await parse(`
            def void f1 (int a, float a) {
                Clock 90
            }
            def void f2 (int a, float b) {
                Clock 90
            }
            def void main () {
                f1(1, 2.0)
                f2(1, 2.0)
            }
        `);

        expect(
            checkDocumentValid(document) || document?.diagnostics?.map(diagnosticToString)?.join('\n')
        ).toEqual(
            expect.stringContaining("Argument names must be unique ('a').")
        );
    });

    test('check duplicate variable declarations across a function and its nested blocks', async () => {
        document = await parse(`
            def void f (int arg) {
                var int arg = 1
                var int x = 1
                var int x = 2
                if (true) {
                    var int y = 1
                    var int y = 2
                } else if (false) {
                    var int arg = 3
                } else {
                    var int y = 3
                }
                loop false {
                    var int x = 4
                    var int z = 1
                    var int z = 2
                }
            }
            def void main () {
                var int x = 10
                var int y = 20
                var int z = 30
                f(x)
            }
        `);

        const messages = (document.diagnostics ?? []).map((d) => d.message);
        expect(messages.filter((m) => m === "Variable 'arg' is already declared in this function.")).toHaveLength(2);
        expect(messages.filter((m) => m === "Variable 'x' is already declared in this function.")).toHaveLength(2);
        expect(messages.filter((m) => m === "Variable 'y' is already declared in this function.")).toHaveLength(2);
        expect(messages.filter((m) => m === "Variable 'z' is already declared in this function.")).toHaveLength(1);
        expect(messages).toHaveLength(7);
    });

    test('check setSpeed cannot be 0 or negative', async () => {
        document = await parse(`
            def void main () {
                setSpeed(0)
                setSpeed(0.0 in mm)
                setSpeed(0 in cm)
                setSpeed((5 - 5) in mm)
                setSpeed((-10) in mm)
                setSpeed(200 in mm)
                var int speed = 0
                setSpeed(speed in mm)
            }
        `);

        const messages = (document.diagnostics ?? []).map((d) => d.message);
        expect(messages.filter((m) => m === "Speed must be strictly positive (cannot be 0).")).toHaveLength(5);
        expect(messages).toHaveLength(5);
    });

    test('check division and modulo by 0', async () => {
        document = await parse(`
            def void main () {
                var int a = 10 / 0
                var float b = 10.0 / 0.0
                var int c = 10 / (3 - 3)
                var int d = 10 % 0
                var int e = 10 % (2 - 2)
                var int ok1 = 10 / 2
                var int ok2 = 10 % 3
                var int denom = 0
                var int dyn = 10 / denom
            }
        `);

        const messages = (document.diagnostics ?? []).map((d) => d.message);
        expect(messages.filter((m) => m === "Division by zero.")).toHaveLength(3);
        expect(messages.filter((m) => m === "Modulo by zero.")).toHaveLength(2);
        expect(messages).toHaveLength(5);
    });
});

function checkDocumentValid(document: LangiumDocument): string | undefined {
    return document.parseResult.parserErrors.length && s`
        Parser errors:
          ${document.parseResult.parserErrors.map(e => e.message).join('\n  ')}
    `
        || document.parseResult.value === undefined && `ParseResult is 'undefined'.`
        || !isProgram(document.parseResult.value) && `Root AST object is a ${document.parseResult.value.$type}, expected a '${Program}'.`
        || undefined;
}

function diagnosticToString(d: Diagnostic) {
    return `[${d.range.start.line}:${d.range.start.character}..${d.range.end.line}:${d.range.end.character}]: ${d.message}`;
}
