import type * as ASTInterfaces from "../language/generated/ast.js";
import { BaseScene } from "../web/simulator/scene.js";
import { SheepLanguageTypeChecker } from "./type-checker.js";
import type {
  SheepLanguageVisitor,
  Program,
  FunctionDecl,
  Argument,
  Instruction,
  VarDecl,
  Assign,
  Return,
  While,
  If,
  FunctionCall,
  Action,
  Move,
  Forward,
  Backward,
  Left,
  Right,
  Rotate,
  SetSpeed,
  Expression,
  BinOp,
  UnOp,
  Identifier,
  Literal,
  IntLiteral,
  FloatLiteral,
  BooleanLiteral,
  Sensor,
  DistanceSensor,
  TimeSensor,
  UnitConversion,
  DistanceUnitConversion,
  TimeUnitConversion,
  ReturnType,
  Type,
  NumberType,
  IntType,
  FloatType,
  BooleanType,
  VoidType,
  Variable,
} from "./sheep-language-visitor.js";

export type RuntimeValue = number | boolean | undefined;

const MAX_LOOP_ITERATIONS = 10_000;
const MAX_CALL_DEPTH = 500;

/** Internal control-flow signal thrown by `return` and caught by `visitFunctionDecl`. */
class ReturnSignal {
  constructor(public readonly value: RuntimeValue) {}
}

/**
 * Interprets a SheepLanguage program and records the resulting robot trajectory
 * in a simulator Scene (with timestamps in ms and distances in mm).
 *
 * Conventions (aligned with SheepLanguageCompiler):
 *  - distances are in mm, times in ms, speed in mm/s;
 *  - positive rotation angles are clockwise, negative are counter-clockwise;
 *  - execution starts in `main()`.
 */
export class SheepLanguageInterpreter implements SheepLanguageVisitor {
  private readonly sceneFactory: () => BaseScene;
  private readonly typeChecker = new SheepLanguageTypeChecker();
  private scene: BaseScene = new BaseScene();
  private frames: Array<Map<ASTInterfaces.Variable, RuntimeValue>> = [];
  private loopIterations = 0;

  constructor(sceneFactory: () => BaseScene = () => new BaseScene()) {
    this.sceneFactory = sceneFactory;
  }

  // ---------------------------------------------------------------------------
  // Helpers (not part of the visitor)
  // ---------------------------------------------------------------------------

  private currentFrame(): Map<ASTInterfaces.Variable, RuntimeValue> {
    const frame = this.frames[this.frames.length - 1];
    if (!frame) {
      throw new Error("No active stack frame.");
    }
    return frame;
  }

  private executeBlock(instructions: Instruction[]): void {
    for (const instr of instructions) {
      instr.accept(this);
    }
  }

  // ---------------------------------------------------------------------------
  // Program structure
  // ---------------------------------------------------------------------------

  visitProgram(node: Program): BaseScene {
    const main = node.functions.find((f) => f.name === "main");
    if (!main) {
      throw new Error("Program must contain a 'main' function.");
    }

    this.scene = this.sceneFactory();
    this.frames = [new Map()];
    this.loopIterations = 0;

    try {
      main.accept(this);
    } finally {
      this.frames = [];
    }

    return this.scene;
  }

  visitFunctionDecl(node: FunctionDecl): RuntimeValue {
    try {
      this.executeBlock(node.instructions);
    } catch (err) {
      if (err instanceof ReturnSignal) {
        return err.value;
      }
      throw err;
    }
    return undefined;
  }

  visitArgument(node: Argument): RuntimeValue {
    return this.currentFrame().get(node);
  }

  // ---------------------------------------------------------------------------
  // Instructions
  // ---------------------------------------------------------------------------

  visitVarDecl(node: VarDecl): void {
    const value: RuntimeValue = node.value
      ? node.value.accept(this)
      : (node.type as Type).accept(this);
    this.currentFrame().set(node, value);
  }

  visitAssign(node: Assign): void {
    const target = node.target.ref!;
    const value: RuntimeValue = node.value.accept(this);
    this.currentFrame().set(target, value);
  }

  visitReturn(node: Return): never {
    const value: RuntimeValue = node.value
      ? node.value.accept(this)
      : undefined;
    throw new ReturnSignal(value); // Permet de remonter les blocks (while dans un if dans un while dans une func...)
  }

  visitWhile(node: While): void {
    while (Boolean(node.condition.accept(this))) {
      this.loopIterations++;
      if (this.loopIterations > MAX_LOOP_ITERATIONS) {
        // TODO à voir si on garde
        throw new Error(
          `Maximum loop iterations (${MAX_LOOP_ITERATIONS}) exceeded (possible infinite loop).`,
        );
      }
      this.executeBlock(node.instructions);
    }
  }

  visitIf(node: If): void {
    if (Boolean(node.condition.accept(this))) {
      this.executeBlock(node.thenInstructions);
    } else if (node.elseInstructions.length > 0) {
      this.executeBlock(node.elseInstructions);
    }
  }

  visitFunctionCall(node: FunctionCall): RuntimeValue {
    const targetFunc = node.target.ref!;
    if (this.frames.length >= MAX_CALL_DEPTH) {
      // TODO à voir si on garde
      throw new Error(
        `Maximum call stack depth (${MAX_CALL_DEPTH}) exceeded (possible infinite recursion).`,
      );
    }

    // Evaluate all arguments in the caller's frame before pushing the callee's frame
    const argValues: RuntimeValue[] = node.arguments.map((arg) =>
      arg.accept(this),
    );
    const calleeFrame = new Map<ASTInterfaces.Variable, RuntimeValue>();
    for (let i = 0; i < targetFunc.arguments.length; i++) {
      calleeFrame.set(
        targetFunc.arguments[i] as unknown as ASTInterfaces.Variable,
        argValues[i],
      );
    }

    this.frames.push(calleeFrame);
    try {
      return targetFunc.accept(this);
    } finally {
      this.frames.pop();
    }
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  visitForward(node: Forward): void {
    const dist = Number(node.distance.accept(this));
    this.scene.move(dist);
  }

  visitBackward(node: Backward): void {
    const dist = Number(node.distance.accept(this));
    this.scene.move(-dist);
  }

  visitRight(node: Right): void {
    const dist = Number(node.distance.accept(this));
    this.scene.side(dist);
  }

  visitLeft(node: Left): void {
    const dist = Number(node.distance.accept(this));
    this.scene.side(-dist);
  }

  visitRotate(node: Rotate): void {
    const degrees = Number(node.degrees.accept(this));
    this.scene.turn(degrees);
  }

  visitSetSpeed(node: SetSpeed): void {
    const speed = Number(node.speed.accept(this));
    this.scene.setSpeed(speed);
  }

  // ---------------------------------------------------------------------------
  // Expressions
  // ---------------------------------------------------------------------------

  visitBinOp(node: BinOp): RuntimeValue {
    const op = node.operator;

    // Short-circuit boolean operators
    if (op === "&&") {
      const left = Boolean(node.leftExpression.accept(this));
      return left ? Boolean(node.rightExpression.accept(this)) : false;
    }
    if (op === "||") {
      const left = Boolean(node.leftExpression.accept(this));
      return left ? true : Boolean(node.rightExpression.accept(this));
    }

    const left = node.leftExpression.accept(this);
    const right = node.rightExpression.accept(this);

    switch (op) {
      case "+":
        return Number(left) + Number(right);
      case "-":
        return Number(left) - Number(right);
      case "*":
        return Number(left) * Number(right);
      case "/": {
        const denom = Number(right);
        if (denom === 0) {
          throw new Error("Division by zero.");
        }
        const result = Number(left) / denom;
        return this.typeChecker.inferType(node) === "int"
          ? Math.trunc(result)
          : result;
      }
      case "%": {
        const denom = Number(right);
        if (denom === 0) {
          throw new Error("Modulo by zero.");
        }
        return Number(left) % denom;
      }
      case "^":
        return Math.pow(Number(left), Number(right));
      case "==":
        return left === right;
      case "!=":
        return left !== right;
      case "<":
        return Number(left) < Number(right);
      case "<=":
        return Number(left) <= Number(right);
      case ">":
        return Number(left) > Number(right);
      case ">=":
        return Number(left) >= Number(right);
      default:
        throw new Error(`Unsupported binary operator: '${op}'.`);
    }
  }

  visitUnOp(node: UnOp): RuntimeValue {
    const value = node.expression.accept(this);
    switch (node.operator) {
      case "!":
        return !Boolean(value);
      case "-":
        return -Number(value);
      default:
        throw new Error(`Unsupported unary operator: '${node.operator}'.`);
    }
  }

  visitIdentifier(node: Identifier): RuntimeValue {
    const target = node.target.ref!;
    const frame = this.currentFrame();
    if (!frame.has(target as unknown as ASTInterfaces.Variable)) {
      throw new Error(
        `Variable '${target.name}' is not initialized in current scope.`,
      );
    } // Langium ne gère pas ces erreurs ex : Forward x; var int x = 10 -> OK pour Langium mais pas pour l'interpréteur
    return frame.get(target as unknown as ASTInterfaces.Variable);
  }

  visitIntLiteral(node: IntLiteral): number {
    return node.value;
  }

  visitFloatLiteral(node: FloatLiteral): number {
    return node.value;
  }

  visitBooleanLiteral(node: BooleanLiteral): boolean {
    return node.value;
  }

  /** Distance to the nearest obstacle in front of the robot, in mm. */
  visitDistanceSensor(_node: DistanceSensor): number {
    return this.scene.getDistance();
  }

  /** Current simulated elapsed time, in ms. */
  visitTimeSensor(_node: TimeSensor): number {
    return this.scene.getTimestamp();
  }

  /** Every distance is converted to mm. */
  visitDistanceUnitConversion(node: DistanceUnitConversion): number {
    const value = Number(node.value.accept(this));
    return node.unit === "cm" ? value * 10 : value;
  }

  /** Every time is converted to ms. */
  visitTimeUnitConversion(node: TimeUnitConversion): number {
    const value = Number(node.value.accept(this));
    return node.unit === "s" ? value * 1000 : value;
  }

  // ---------------------------------------------------------------------------
  // Types (default values for uninitialized VarDecl)
  // ---------------------------------------------------------------------------

  visitIntType(_node: IntType): number {
    return 0;
  }

  visitFloatType(_node: FloatType): number {
    return 0;
  }

  visitBooleanType(_node: BooleanType): boolean {
    return false;
  }

  visitVoidType(_node: VoidType): undefined {
    return undefined;
  }

  // ---------------------------------------------------------------------------
  // Abstract types: never visited directly, accept() is only woven on concrete nodes
  // ---------------------------------------------------------------------------

  visitExpression(_node: Expression): never {
    throw new Error("abstract");
  }

  visitLiteral(_node: Literal): never {
    throw new Error("abstract");
  }

  visitSensor(_node: Sensor): never {
    throw new Error("abstract");
  }

  visitUnitConversion(_node: UnitConversion): never {
    throw new Error("abstract");
  }

  visitInstruction(_node: Instruction): never {
    throw new Error("abstract");
  }

  visitAction(_node: Action): never {
    throw new Error("abstract");
  }

  visitMove(_node: Move): never {
    throw new Error("abstract");
  }

  visitReturnType(_node: ReturnType): never {
    throw new Error("abstract");
  }

  visitType(_node: Type): never {
    throw new Error("abstract");
  }

  visitNumberType(_node: NumberType): never {
    throw new Error("abstract");
  }

  visitVariable(_node: Variable): never {
    throw new Error("abstract");
  }
}
