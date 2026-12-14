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
import { isFunctionCall, isIf } from "./sheep-language-visitor.js";

/**
 * Compiles a SheepLanguage program into an Arduino sketch (.ino) for the Omni4WD robot.
 *
 * Conventions of the generated code:
 *  - distances are in mm, times in ms, speed in mm/s;
 *  - every movement goes through the helpers moveRobot / rotateRobot defined in HEADER.
 */
export class SheepLanguageCompiler implements SheepLanguageVisitor {
  // ---------------------------------------------------------------------------
  // Helpers (not part of the visitor)
  // ---------------------------------------------------------------------------

  /** Compiles a list of instructions, one per line, indented by one level. */
  private compileBlock(instructions: Instruction[]): string {
    return instructions
      .map((i) => {
        const code: string = i.accept(this);
        // A FunctionCall is also an Expression, so it does not end with ';' by itself
        return isFunctionCall(i) ? code + ";" : code;
      })
      .map((code) => this.indent(code))
      .join("\n");
  }

  private indent(code: string): string {
    return code
      .split("\n")
      .map((line) => "  " + line)
      .join("\n");
  }

  /** 'main' already exists in Arduino, so the user's main function is renamed. */
  private functionName(name: string): string {
    return name === "main" ? "shl_main" : name;
  }

  // ---------------------------------------------------------------------------
  // Program structure
  // ---------------------------------------------------------------------------

  visitProgram(node: Program): string {
    const functions = node.functions.map((f) => f.accept(this)).join("\n\n");
    return `${HEADER}\n\n${functions}\n\n${SETUP_AND_LOOP}\n`;
  }

  visitFunctionDecl(node: FunctionDecl): string {
    const args = node.arguments.map((a) => a.accept(this)).join(", ");
    const body = this.compileBlock(node.instructions);
    return `${node.returnType.accept(this)} ${this.functionName(node.name)}(${args}) {\n${body}\n}`;
  }

  visitArgument(node: Argument): string {
    return `${node.type.accept(this)} ${node.name}`;
  }

  // ---------------------------------------------------------------------------
  // Instructions
  // ---------------------------------------------------------------------------

  visitVarDecl(node: VarDecl): string {
    // The generated VarDecl type keeps Langium's 'type' (without accept), hence the cast
    const type = (node.type as Type).accept(this);
    // The initial value is optional in the grammar
    return node.value
      ? `${type} ${node.name} = ${node.value.accept(this)};`
      : `${type} ${node.name};`;
  }

  visitAssign(node: Assign): string {
    return `${node.target.ref?.name} = ${node.value.accept(this)};`;
  }

  visitReturn(node: Return): string {
    // The returned value is optional in the grammar ('return' alone in a void function)
    return node.value ? `return ${node.value.accept(this)};` : "return;";
  }

  visitWhile(node: While): string {
    return `while (${node.condition.accept(this)}) {\n${this.compileBlock(node.instructions)}\n}`;
  }

  visitIf(node: If): string {
    let code = `if (${node.condition.accept(this)}) {\n${this.compileBlock(node.thenInstructions)}\n}`;
    const elses = node.elseInstructions;
    if (elses.length === 1 && isIf(elses[0])) {
      // 'else if': the nested If is the only instruction of the else branch
      code += ` else ${elses[0].accept(this)}`;
    } else if (elses.length > 0) {
      code += ` else {\n${this.compileBlock(elses)}\n}`;
    }
    return code;
  }

  visitFunctionCall(node: FunctionCall): string {
    const args = node.arguments.map((a) => a.accept(this)).join(", ");
    return `${this.functionName(node.target.ref?.name ?? "")}(${args})`;
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  visitForward(node: Forward): string {
    return `moveRobot(DIR_FORWARD, ${node.distance.accept(this)});`;
  }

  visitBackward(node: Backward): string {
    return `moveRobot(DIR_BACKWARD, ${node.distance.accept(this)});`;
  }

  visitLeft(node: Left): string {
    return `moveRobot(DIR_LEFT, ${node.distance.accept(this)});`;
  }

  visitRight(node: Right): string {
    return `moveRobot(DIR_RIGHT, ${node.distance.accept(this)});`;
  }

  visitRotate(node: Rotate): string {
    // Positive angle = clockwise, negative angle = counterclockwise
    return `rotateRobot(${node.degrees.accept(this)});`;
  }

  visitSetSpeed(node: SetSpeed): string {
    return `shl_speed = ${node.speed.accept(this)};`;
  }

  // ---------------------------------------------------------------------------
  // Expressions
  // ---------------------------------------------------------------------------

  visitBinOp(node: BinOp): string {
    const left = node.leftExpression.accept(this);
    const right = node.rightExpression.accept(this);
    // '^' is a bitwise XOR in C, not a power
    if (node.operator === "^") return `pow(${left}, ${right})`;
    return `(${left} ${node.operator} ${right})`;
  }

  visitUnOp(node: UnOp): string {
    return `(${node.operator}${node.expression.accept(this)})`;
  }

  visitIdentifier(node: Identifier): string {
    // An Identifier has no name of its own: it references a Variable
    return node.target.ref?.name ?? "";
  }

  visitIntLiteral(node: IntLiteral): string {
    return `${node.value}`;
  }

  visitFloatLiteral(node: FloatLiteral): string {
    return `${node.value}`;
  }

  visitBooleanLiteral(node: BooleanLiteral): string {
    return node.value ? "true" : "false";
  }

  visitDistanceSensor(_node: DistanceSensor): string {
    return "getDistance()";
  }

  visitTimeSensor(_node: TimeSensor): string {
    return "millis()";
  }

  /** Every distance is converted to mm. */
  visitDistanceUnitConversion(node: DistanceUnitConversion): string {
    const value = node.value.accept(this);
    return node.unit === "cm" ? `(${value} * 10)` : value;
  }

  /** Every time is converted to ms. */
  visitTimeUnitConversion(node: TimeUnitConversion): string {
    const value = node.value.accept(this);
    return node.unit === "s" ? `(${value} * 1000)` : value;
  }

  // ---------------------------------------------------------------------------
  // Types
  // ---------------------------------------------------------------------------

  visitIntType(_node: IntType): string {
    return "int";
  }

  visitFloatType(_node: FloatType): string {
    return "float";
  }

  visitBooleanType(_node: BooleanType): string {
    return "bool";
  }

  visitVoidType(_node: VoidType): string {
    return "void";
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

// -----------------------------------------------------------------------------
// Fixed parts of the generated sketch (taken from RB0021_Omni4WD_PID.ino)
// -----------------------------------------------------------------------------

const HEADER = `#include <PinChangeInt.h>
#include <PinChangeIntConfig.h>
#include <EEPROM.h>
#define _NAMIKI_MOTOR	 //for Namiki 22CL-103501PG80:1
#include <fuzzy_table.h>
#include <PID_Beta6.h>
#include <MotorWheel.h>
#include <Omni4WD.h>

irqISR(irq1, isr1);
MotorWheel wheel1(3, 2, 4, 5, &irq1);

irqISR(irq2, isr2);
MotorWheel wheel2(11, 12, 14, 15, &irq2);

irqISR(irq3, isr3);
MotorWheel wheel3(9, 8, 16, 17, &irq3);

irqISR(irq4, isr4);
MotorWheel wheel4(10, 7, 18, 19, &irq4);

Omni4WD Omni(&wheel1, &wheel2, &wheel3, &wheel4);

// ---- Runtime of the SheepLanguage programs ----

#define DIR_FORWARD  0
#define DIR_BACKWARD 1
#define DIR_LEFT     2
#define DIR_RIGHT    3

#define RAMP_MS 200          // acceleration / deceleration time
#define MM_PER_DEGREE 2.0    // TODO: calibrate on the robot (wheel travel for 1 degree of rotation)

// TODO: check the pins of the ultrasonic sensor with your teacher
#define TRIG_PIN 13
#define ECHO_PIN 6

float shl_speed = 100;       // mm/s, changed by setSpeed

void moveRobot(int dir, float mm) {
  if (mm < 0) {               // a negative distance goes the other way
    mm = -mm;
    if (dir == DIR_FORWARD) dir = DIR_BACKWARD;
    else if (dir == DIR_BACKWARD) dir = DIR_FORWARD;
    else if (dir == DIR_LEFT) dir = DIR_RIGHT;
    else dir = DIR_LEFT;
  }
  switch (dir) {
    case DIR_FORWARD:  Omni.setCarAdvance(); break;
    case DIR_BACKWARD: Omni.setCarBackoff(); break;
    case DIR_LEFT:     Omni.setCarLeft(); break;
    case DIR_RIGHT:    Omni.setCarRight(); break;
  }
  Omni.setCarSpeedMMPS(shl_speed, RAMP_MS);
  Omni.delayMS(mm * 1000.0 / shl_speed);
  Omni.setCarSlow2Stop(RAMP_MS);
}

void rotateRobot(float degrees) {
  if (degrees >= 0) Omni.setCarRotateRight();
  else Omni.setCarRotateLeft();
  Omni.setCarSpeedMMPS(shl_speed, RAMP_MS);
  Omni.delayMS(fabs(degrees) * MM_PER_DEGREE * 1000.0 / shl_speed);
  Omni.setCarSlow2Stop(RAMP_MS);
}

// Distance to the nearest obstacle, in mm
float getDistance() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  unsigned long duration = pulseIn(ECHO_PIN, HIGH, 30000);
  return duration * 0.343 / 2;
}`;

const SETUP_AND_LOOP = `void setup() {
  TCCR1B = TCCR1B & 0xf8 | 0x01; // Pin9,Pin10 PWM 31250Hz
  TCCR2B = TCCR2B & 0xf8 | 0x01; // Pin3,Pin11 PWM 31250Hz
  Omni.PIDEnable(0.31, 0.01, 0, 10);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
}

void loop() {
  shl_main();
}`;
