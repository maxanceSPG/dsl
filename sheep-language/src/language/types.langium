// ==========================================
// Métamodèle (Syntaxe Abstraite) issu de plantUML.wsd
// ==========================================

// --- Élément racine ---
interface Program {
    functions: FunctionDecl[]
}

// --- Concepts structurants ---
interface FunctionDecl {
    name: string
    arguments: Argument[]
    returnType: ReturnType
    instructions: Instruction[]
}

interface Variable {
    name: string
    type: Type
}

interface Argument extends Variable {
}

// --- Instructions ---
interface Instruction {
}

interface Assign extends Instruction {
    target: @Variable
    value: Expression
}

interface Return extends Instruction {
    value?: Expression
}

interface While extends Instruction {
    condition: Expression
    instructions: Instruction[]
}

interface If extends Instruction {
    condition: Expression
    thenInstructions: Instruction[]
    elseInstructions: Instruction[]
}

interface VarDecl extends Instruction, Variable {
    value?: Expression
}

// --- Expressions ---
interface Expression {
}

interface UnOp extends Expression {
    operator: UOp
    expression: Expression
}

interface BinOp extends Expression {
    operator: BOp
    leftExpression: Expression
    rightExpression: Expression
}

interface FunctionCall extends Expression, Instruction {
    target: @FunctionDecl
    arguments: Expression[]
}

interface Identifier extends Expression {
    target: @Variable
}

interface Literal extends Expression {
}

interface IntLiteral extends Literal {
    value: number
}

interface FloatLiteral extends Literal {
    value: number
}

interface BooleanLiteral extends Literal {
    value: boolean
}

interface UnitConversion extends Expression {
    value: Expression
}

interface TimeUnitConversion extends UnitConversion {
    unit: TimeUnit
}

interface DistanceUnitConversion extends UnitConversion {
    unit: DistanceUnit
}

// --- Actions ---
interface Action extends Instruction {
}

interface Move extends Action {
    distance: Expression
}

interface Forward extends Move {
}

interface Backward extends Move {
}

interface Left extends Move {
}

interface Right extends Move {
}

interface Rotate extends Action {
    degrees: Expression
}

interface SetSpeed extends Action {
    speed: Expression
}

// --- Capteurs ---
interface Sensor extends Expression {
}

interface DistanceSensor extends Sensor {
}

interface TimeSensor extends Sensor {
}

// --- Types ---
interface ReturnType {
}

interface Type extends ReturnType {
}

interface VoidType extends ReturnType {
}

interface NumberType extends Type {
}

interface IntType extends NumberType {
}

interface FloatType extends NumberType {
}

interface BooleanType extends Type {
}

// --- Enums ---
type DistanceUnit = 'cm' | 'mm';
type TimeUnit = 'ms' | 's';
type UOp = '!' | '-';
type BOp = '+' | '-' | '*' | '/' | '%' | '^' | '&&' | '||' | '==' | '!=' | '<' | '<=' | '>' | '>=';
