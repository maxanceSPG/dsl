grammar SheepLanguage

// --- Élément racine ---
entry Program:
    functions+=FunctionDecl+;

// --- Concepts structurants ---
FunctionDecl:
    'def' name=ID '(' (arguments+=Argument (',' arguments+=Argument)*)? ')' ':' returnType=ReturnType '{'
        instructions+=Instruction*
    '}';

Argument:
    name=ID ':' type=Type;

type Variable = Argument | VarDecl;

// --- Instructions ---
Instruction:
    VarDecl
    | Assign
    | Return
    | While
    | If
    | FunctionCall
    | Action;

VarDecl:
    'var' name=ID ':' type=Type ('=' value=Expression)?;

Assign:
    target=[Variable:ID] '=' value=Expression;

Return:
    'return' value=Expression?;

While:
    'while' '(' condition=Expression ')' '{'
        instructions+=Instruction*
    '}';

If:
    'if' '(' condition=Expression ')' '{'
        thenInstructions+=Instruction*
    '}' ('else' '{'
        elseInstructions+=Instruction*
    '}')?;

// --- Actions ---
Action:
    Move | Rotate | SetSpeed;

Move:
    Forward | Backward | Left | Right;

Forward:
    'forward' distance=Expression;

Backward:
    'backward' distance=Expression;

Left:
    'left' distance=Expression;

Right:
    'right' distance=Expression;

Rotate:
    'rotate' degrees=Expression;

SetSpeed:
    'setSpeed' speed=Expression;

// --- Expressions (avec priorités d'opérateurs) ---
Expression:
    OrExpression;

OrExpression infers Expression:
    AndExpression ({infer BinOp.leftExpression=current} operator=OrOp rightExpression=AndExpression)*;

AndExpression infers Expression:
    EqualityExpression ({infer BinOp.leftExpression=current} operator=AndOp rightExpression=EqualityExpression)*;

EqualityExpression infers Expression:
    ComparisonExpression ({infer BinOp.leftExpression=current} operator=EqOp rightExpression=ComparisonExpression)*;

ComparisonExpression infers Expression:
    AdditiveExpression ({infer BinOp.leftExpression=current} operator=CompOp rightExpression=AdditiveExpression)*;

AdditiveExpression infers Expression:
    MultiplicativeExpression ({infer BinOp.leftExpression=current} operator=AddOp rightExpression=MultiplicativeExpression)*;

MultiplicativeExpression infers Expression:
    PowerExpression ({infer BinOp.leftExpression=current} operator=MultOp rightExpression=PowerExpression)*;

PowerExpression infers Expression:
    UnaryExpression ({infer BinOp.leftExpression=current} operator=PowOp rightExpression=UnaryExpression)*;

UnaryExpression infers Expression:
    UnOp | PostfixExpression;

UnOp:
    operator=UOp expression=UnaryExpression;

PostfixExpression infers Expression:
    PrimaryExpression (
        {infer TimeUnitConversion.value=current} unit=TimeUnit
        | {infer DistanceUnitConversion.value=current} unit=DistanceUnit
    )?;

type UnitConversion = TimeUnitConversion | DistanceUnitConversion;

PrimaryExpression infers Expression:
    '(' Expression ')'
    | FunctionCall
    | Identifier
    | Literal
    | Sensor;

FunctionCall:
    target=[FunctionDecl:ID] '(' (arguments+=Expression (',' arguments+=Expression)*)? ')';

Identifier:
    target=[Variable:ID];

Literal:
    FloatLiteral | IntLiteral | BooleanLiteral;

IntLiteral:
    value=INT;

FloatLiteral:
    value=FLOAT;

BooleanLiteral:
    value=BOOLEAN;

// --- Capteurs ---
Sensor:
    DistanceSensor | TimeSensor;

DistanceSensor:
    {infer DistanceSensor} 'distanceSensor';

TimeSensor:
    {infer TimeSensor} 'timeSensor';

// --- Types ---
ReturnType:
    Type | VoidType;

VoidType:
    {infer VoidType} 'void';

Type:
    NumberType | BooleanType;

NumberType:
    IntType | FloatType;

IntType:
    {infer IntType} 'int';

FloatType:
    {infer FloatType} 'float';

BooleanType:
    {infer BooleanType} 'bool';

// --- Enums / Opérateurs ---
DistanceUnit returns string:
    'cm' | 'mm';

TimeUnit returns string:
    'ms' | 's';

UOp returns string:
    '!' | '-';

OrOp returns string:
    '||';

AndOp returns string:
    '&&';

EqOp returns string:
    '==' | '!=';

CompOp returns string:
    '<' | '<=' | '>' | '>=';

AddOp returns string:
    '+' | '-';

MultOp returns string:
    '*' | '/' | '%';

PowOp returns string:
    '^';

// --- Terminaux ---
BOOLEAN returns boolean:
    'true' | 'false';

hidden terminal WS: /\s+/;
terminal FLOAT returns number: /[0-9]+\.[0-9]+/;
terminal INT returns number: /[0-9]+/;
terminal ID: /[_a-zA-Z][\w_]*/;

hidden terminal ML_COMMENT: /\/\*[\s\S]*?\*\//;
hidden terminal SL_COMMENT: /\/\/[^\n\r]*/;
