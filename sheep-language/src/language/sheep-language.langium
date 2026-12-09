grammar SheepLanguage

import './types'

// --- Élément racine ---
entry Program returns Program:
    functions+=FunctionDecl+;

// --- Concepts structurants ---
FunctionDecl returns FunctionDecl:
    'def' returnType=ReturnType name=ID '(' (arguments+=Argument (',' arguments+=Argument)*)? ')' '{'
        instructions+=Instruction*
    '}';

Argument returns Argument:
    type=Type name=ID;

// --- Instructions ---
Instruction returns Instruction:
    VarDecl
    | Assign
    | Return
    | While
    | If
    | FunctionCall
    | Action;

VarDecl returns VarDecl:
    'var' type=Type name=ID ('=' value=Expression)?;

Assign returns Assign:
    target=[Variable:ID] '=' value=Expression;

Return returns Return:
    'return' value=Expression?;

While returns While:
    'loop' condition=Expression '{'
        instructions+=Instruction*
    '}';

If returns If:
    'if' condition=Expression '{'
        thenInstructions+=Instruction*
    '}' ('else' (elseInstructions+=If 
        | '{' elseInstructions+=Instruction* '}'))?;

// --- Actions ---
Action returns Action:
    Move | Rotate | SetSpeed;

Move returns Move:
    Forward | Backward | Left | Right;

Forward returns Forward:
    'Forward' distance=PostfixExpression;

Backward returns Backward:
    'Backward' distance=PostfixExpression;

Left returns Left:
    'Left' distance=PostfixExpression;

Right returns Right:
    'Right' distance=PostfixExpression;

Rotate returns Rotate:
    'Clock' degrees=Expression;

SetSpeed returns SetSpeed:
    'setSpeed' '(' speed=PostfixExpression ')';

// --- Expressions (avec priorités d'opérateurs) ---
Expression returns Expression:
    OrExpression;

OrExpression returns Expression:
    AndExpression ({BinOp.leftExpression=current} operator='||' rightExpression=AndExpression)*;

AndExpression returns Expression:
    EqualityExpression ({BinOp.leftExpression=current} operator='&&' rightExpression=EqualityExpression)*;

EqualityExpression returns Expression:
    ComparisonExpression ({BinOp.leftExpression=current} operator=('==' | '!=') rightExpression=ComparisonExpression)*;

ComparisonExpression returns Expression:
    AdditiveExpression ({BinOp.leftExpression=current} operator=('<' | '<=' | '>' | '>=') rightExpression=AdditiveExpression)*;

AdditiveExpression returns Expression:
    MultiplicativeExpression ({BinOp.leftExpression=current} operator=('+' | '-') rightExpression=MultiplicativeExpression)*;

MultiplicativeExpression returns Expression:
    PowerExpression ({BinOp.leftExpression=current} operator=('*' | '/' | '%') rightExpression=PowerExpression)*;

PowerExpression returns Expression:
    UnaryExpression ({BinOp.leftExpression=current} operator='^' rightExpression=UnaryExpression)*;

UnaryExpression returns Expression:
    UnOp | PrimaryExpression;

UnOp returns UnOp:
    operator=UOp expression=UnaryExpression;

PostfixExpression returns Expression:
    PrimaryExpression (
        {TimeUnitConversion.value=current} 'in' unit=TimeUnit
        | {DistanceUnitConversion.value=current} 'in' unit=DistanceUnit
    )?;

PrimaryExpression returns Expression:
    '(' Expression ')'
    | FunctionCall
    | Identifier
    | Literal
    | Sensor;

FunctionCall returns FunctionCall:
    target=[FunctionDecl:ID] '(' (arguments+=Expression (',' arguments+=Expression)*)? ')';

Identifier returns Identifier:
    target=[Variable:ID];

Literal returns Literal:
    FloatLiteral | IntLiteral | BooleanLiteral;

IntLiteral returns IntLiteral:
    value=INT;

FloatLiteral returns FloatLiteral:
    value=FLOAT;

BooleanLiteral returns BooleanLiteral:
    value=BOOLEAN;

// --- Capteurs ---
Sensor returns Sensor:
    DistanceSensor | TimeSensor;

DistanceSensor returns DistanceSensor:
    {DistanceSensor} 'getDistance()';

TimeSensor returns TimeSensor:
    {TimeSensor} 'getTimestamp()';

// --- Types ---
ReturnType returns ReturnType:
    Type | VoidType;

VoidType returns VoidType:
    {VoidType} 'void';

Type returns Type:
    NumberType | BooleanType;

NumberType returns NumberType:
    IntType | FloatType;

IntType returns IntType:
    {IntType} 'int';

FloatType returns FloatType:
    {FloatType} 'float';

BooleanType returns BooleanType:
    {BooleanType} 'bool';

// --- Enums / Opérateurs ---
DistanceUnit returns DistanceUnit:
    'cm' | 'mm';

TimeUnit returns TimeUnit:
    'ms' | 's';

UOp returns UOp:
    '!' | '-';

// --- Terminaux ---
BOOLEAN returns boolean:
    'true' | 'false';

hidden terminal WS: /\s+/;
terminal FLOAT returns number: /[0-9]+\.[0-9]+/;
terminal INT returns number: /[0-9]+/;
terminal ID: /[_a-zA-Z][\w_]*/;

hidden terminal ML_COMMENT: /\/\*[\s\S]*?\*\//;
hidden terminal SL_COMMENT: /\/\/[^\n\r]*/;
