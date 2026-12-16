import { beforeAll, describe, expect, test } from "vitest";
import { EmptyFileSystem, type LangiumDocument } from "langium";
import { parseHelper } from "langium/test";
import { createSheepLanguageServices } from "../../src/language/sheep-language-module.js";
import type { Program } from "../../src/language/generated/ast.js";
import type { Program as VisitableProgram } from "../../src/semantics/sheep-language-visitor.js";
import { SheepLanguageInterpreter } from "../../src/semantics/interpreter.js";
import {
  BaseScene,
  MM_PER_DEGREE,
  serializeScene,
} from "../../src/web/simulator/scene.js";
import { Block } from "../../src/web/simulator/entities.js";
import { Vector } from "../../src/web/simulator/utils.js";

let services: ReturnType<typeof createSheepLanguageServices>;
let parse: (input: string) => Promise<LangiumDocument<Program>>;

beforeAll(async () => {
  services = createSheepLanguageServices(EmptyFileSystem);
  const doParse = parseHelper<Program>(services.SheepLanguage);
  parse = (input: string) => doParse(input, { validation: true });
});

async function runProgram(
  source: string,
  sceneFactory?: () => BaseScene,
): Promise<BaseScene> {
  const doc = await parse(source);
  expect(doc.parseResult.parserErrors).toHaveLength(0);
  const errors = (doc.diagnostics ?? []).filter((d) => d.severity === 1);
  expect(errors).toHaveLength(0);
  const interpreter = new SheepLanguageInterpreter(sceneFactory);
  return interpreter.visitProgram(
    doc.parseResult.value as unknown as VisitableProgram,
  );
}

describe("SheepLanguageInterpreter", () => {
  test("executes Forward, Backward, Left, Right with cm and mm conversions", async () => {
    const scene = await runProgram(`
            def void main() {
                setSpeed(200 in mm)
                Forward 30 in cm
                Backward 100 in mm
                Right 20 in cm
                Left 50 in mm
            }
        `);

    // Initial pos: (500, 500), facing +x (rad = 0)
    // Forward 300 -> (800, 500)
    // Backward 100 -> (700, 500)
    // Right 200 -> (700, 700)
    // Left 50 -> (700, 650)
    expect(scene.robot.pos.x).toBeCloseTo(700, 5);
    expect(scene.robot.pos.y).toBeCloseTo(650, 5);
    expect(scene.robot.rad).toBeCloseTo(0, 5);
    // Total distance = 300 + 100 + 200 + 50 = 650 mm at 200 mm/s = 3250 ms
    expect(scene.time).toBeCloseTo(3250, 5);
    expect(scene.timestamps).toHaveLength(5); // initial + 4 moves
  });

  test("executes the README square() loop example and returns to start", async () => {
    const scene = await runProgram(`
            def void main() {
                setSpeed(150 in mm)
                var int count = 0
                loop count < 5 {
                    count = count + 1
                    square()
                }
            }

            def void square() {
                Forward 30 in cm
                Clock 90
                Forward 300 in mm
                Clock 90
                Forward 30 in cm
                Clock 90
                Forward 300 in mm
                Clock 90
            }
        `);

    // After 5 full squares, robot returns to (500, 500)
    expect(scene.robot.pos.x).toBeCloseTo(500, 4);
    expect(scene.robot.pos.y).toBeCloseTo(500, 4);
    // 5 squares * 4 turns * 90 deg = 1800 deg = 10 * PI radians (unwrapped)
    expect(scene.robot.rad).toBeCloseTo(10 * Math.PI, 5);
    // 1 initial + 5 * 8 actions = 41 timestamps
    expect(scene.timestamps).toHaveLength(41);

    // Check expected total duration in ms
    const moveTimePerSquare = ((4 * 300) / 150) * 1000;
    const turnTimePerSquare = ((4 * 90 * MM_PER_DEGREE) / 150) * 1000;
    expect(scene.time).toBeCloseTo(
      5 * (moveTimePerSquare + turnTimePerSquare),
      4,
    );

    // Scene serializes cleanly to JSON without circular references
    const serialized = serializeScene(scene);
    expect(() => JSON.stringify(serialized)).not.toThrow();
    expect(serialized.timestamps).toHaveLength(41);
  });

  test("reads getDistance() accurately for walls and Block obstacles", async () => {
    const scene = await runProgram(
      `
            def void main() {
                setSpeed(500 in mm)
                var float d1 = getDistance()
                // Obstacle placed at x = 700 (200 mm ahead of robot at x = 500)
                Forward (d1 - 50) in mm
                Clock 90
                // Now facing +y toward bottom wall at y = 1000 (500 mm away)
                var float d2 = getDistance()
                Forward (d2 - 100) in mm
            }
            `,
      () => {
        const s = new BaseScene();
        // 100x100 block placed at (700, 450) directly in front of (500, 500)
        s.entities.push(new Block(new Vector(700, 450), new Vector(100, 100)));
        return s;
      },
    );

    // First move: d1 = 200 mm -> moves 150 mm -> x = 650
    // Second move (facing +y): d2 = 500 mm -> moves 400 mm -> y = 900
    expect(scene.robot.pos.x).toBeCloseTo(650, 4);
    expect(scene.robot.pos.y).toBeCloseTo(900, 4);
  });

  test("supports getTimestamp() inside a time-bounded loop", async () => {
    const scene = await runProgram(`
            def void main() {
                setSpeed(50 in mm)
                var int time = getTimestamp()
                loop time < 5000 {
                    Forward 5 in cm
                    time = getTimestamp()
                }
            }
        `);

    // Each Forward 50mm at 50mm/s takes 1000ms -> 5 iterations -> 250mm moved, time = 5000ms
    expect(scene.robot.pos.x).toBeCloseTo(750, 4);
    expect(scene.time).toBeCloseTo(5000, 4);
  });

  test("evaluates arithmetic, int vs float division, unary ops, comparisons, and short-circuit logic", async () => {
    const scene = await runProgram(`
            def void main() {
                setSpeed(1000 in mm)
                var int a = 7 / 2
                var float b = 7.0 / 2
                var int c = 10 % 3
                var int d = 2 ^ 3
                var int uninit
                var bool flag = false && sideEffect()
                if (!flag && (a == 3) && (b == 3.5) && (c == 1) && (d == 8) && (uninit == 0)) {
                    Forward (-(-100)) in mm
                } else {
                    Backward 500 in mm
                }
            }

            def bool sideEffect() {
                Forward 500 in mm
                return true
            }
        `);

    expect(scene.robot.pos.x).toBeCloseTo(600, 4);
  });

  test("supports function arguments, return values, early return, and recursion", async () => {
    const scene = await runProgram(`
            def int fact(int n) {
                if (n <= 1) {
                    return 1
                }
                return n * fact(n - 1)
            }

            def void main() {
                setSpeed(1000 in mm)
                var int dist = fact(5)
                Forward dist in mm
            }
        `);

    // 5! = 120 mm -> 500 + 120 = 620
    expect(scene.robot.pos.x).toBeCloseTo(620, 4);
  });

  test("supports else-if chains properly", async () => {
    const scene = await runProgram(`
            def void main() {
                setSpeed(1000 in mm)
                var int x = 2
                if (x == 1) {
                    Forward 100 in mm
                } else if (x == 2) {
                    Forward 250 in mm
                } else {
                    Forward 500 in mm
                }
            }
        `);

    expect(scene.robot.pos.x).toBeCloseTo(750, 4);
  });

  test("guards against infinite loops and infinite recursion", async () => {
    await expect(
      runProgram(`
                def void main() {
                    loop true {
                        var int x = 1
                    }
                }
            `),
    ).rejects.toThrow(/Maximum loop iterations/);

    await expect(
      runProgram(`
                def void recurse(int n) {
                    recurse(n + 1)
                }
                def void main() {
                    recurse(0)
                }
            `),
    ).rejects.toThrow(/Maximum call stack depth/);
  });
});
