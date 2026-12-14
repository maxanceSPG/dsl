import type { ValidationAcceptor } from "langium";
import * as ASTInterfaces from "../language/generated/ast.js";
import {
  Action,
  Argument,
  Assign,
  Backward,
  BinOp,
  BooleanLiteral,
  BooleanType,
  DistanceSensor,
  DistanceUnitConversion,
  Expression,
  FloatLiteral,
  FloatType,
  Forward,
  FunctionCall,
  FunctionDecl,
  Identifier,
  If,
  Instruction,
  IntLiteral,
  IntType,
  Left,
  Literal,
  Move,
  NumberType,
  Program,
  Return,
  ReturnType,
  Right,
  Rotate,
  Sensor,
  SetSpeed,
  SheepLanguageValidationVisitor,
  TimeSensor,
  TimeUnitConversion,
  Type,
  UnOp,
  UnitConversion,
  VarDecl,
  Variable,
  VoidType,
  While,
} from "./sheep-language-visitor.js";

export type SimpleType = "int" | "float" | "bool" | "void";

export class SheepLanguageTypeChecker extends SheepLanguageValidationVisitor {
  /**
   * Type de retour de la fonction en cours d'analyse.
   * Stocké pour vérifier la cohérence des instructions return.
   *
   * Doit être mis à jour à chaque visite de fonction.
   */
  private currentFunctionReturnType: SimpleType | undefined = undefined;

  override visitRoot(node: Program, accept: ValidationAcceptor): void {
    if (!node || typeof node.accept !== "function") {
      return;
    }
    this.validationAccept = accept;
    this.currentFunctionReturnType = undefined;
    try {
      node.accept(this);
    } finally {
      this.validationAccept = () => {};
      this.currentFunctionReturnType = undefined;
    }
  }

  /**
   * Infère le type d'une expression sans émettre de diagnostics de validation.
   * Utile si le compilateur ou l'interpréteur a besoin de connaître le type d'une expression.
   */
  inferType(expr: Expression): SimpleType | undefined {
    const prevAccept = this.validationAccept;
    this.validationAccept = () => {};
    try {
      return this.visitExpr(expr);
    } finally {
      this.validationAccept = prevAccept;
    }
  }

  // --- Méthodes utilitaires ---

  private isNumber(type: SimpleType | undefined): boolean {
    return type === "int" || type === "float";
  }

  /**
   * Vérifie si un type est assignable à un autre.
   * @param expected Type attendu.
   * @param actual Type actuel.
   */
  private isAssignable(expected: SimpleType, actual: SimpleType): boolean {
    if (expected === actual) {
      return true;
    }
    // Conversion implicite d'élargissement int -> float
    // TODO vérifier si on autorise vraiment ça
    return expected === "float" && actual === "int";
  }

  private resolveType(
    type: ASTInterfaces.ReturnType | undefined,
  ): SimpleType | undefined {
    if (!type) {
      return undefined;
    }
    if (typeof (type as ReturnType).accept === "function") {
      return (type as ReturnType).accept(this) as SimpleType | undefined;
    }
    if (ASTInterfaces.isIntType(type)) return "int";
    if (ASTInterfaces.isFloatType(type)) return "float";
    if (ASTInterfaces.isBooleanType(type)) return "bool";
    if (ASTInterfaces.isVoidType(type)) return "void";
    return undefined;
  }

  private visitExpr(expr: Expression | undefined): SimpleType | undefined {
    if (!expr || typeof expr.accept !== "function") {
      return undefined;
    }
    return expr.accept(this) as SimpleType | undefined;
  }

  private visitInstr(instr: Instruction | undefined): void {
    if (!instr || typeof instr.accept !== "function") {
      return;
    }
    instr.accept(this);
  }

  // --- Programme et fonctions ---

  visitProgram(node: Program): void {
    for (const func of node.functions) {
      if (typeof func.accept === "function") {
        func.accept(this);
      }
    }
  }

  visitFunctionDecl(node: FunctionDecl): void {
    const previousReturnType = this.currentFunctionReturnType;
    this.currentFunctionReturnType = this.resolveType(node.returnType);

    // TODO : ne sert à rien actuellement mais sera utile si on va vérifier le noms des args
    for (const arg of node.arguments) {
      if (typeof arg.accept === "function") {
        arg.accept(this);
      }
    }
    for (const instr of node.instructions) {
      this.visitInstr(instr);
    }

    this.currentFunctionReturnType = previousReturnType;
  }

  visitArgument(node: Argument): SimpleType | undefined {
    return this.resolveType(node.type);
  }

  visitVariable(node: Variable): SimpleType | undefined {
    throw Error("Should not be called");
  }

  // --- Instructions ---

  visitInstruction(node: Instruction): void {
    this.visitInstr(node);
  }

  visitVarDecl(node: VarDecl): void {
    if (!node.value) {
      return;
    }
    const expectedType = this.resolveType(node.type);
    const actualType = this.visitExpr(node.value);

    if (
      expectedType &&
      actualType &&
      !this.isAssignable(expectedType, actualType)
    ) {
      this.validationAccept(
        "error",
        `Variable '${node.name}' expects type '${expectedType}', but got '${actualType}'.`,
        {
          node,
          property: "value",
        },
      );
    }
  }

  visitAssign(node: Assign): void {
    const actualType = this.visitExpr(node.value);
    const targetVar = node.target.ref;
    if (!targetVar) {
      return;
    }

    const expectedType = this.resolveType(targetVar.type);
    if (
      expectedType &&
      actualType &&
      !this.isAssignable(expectedType, actualType)
    ) {
      this.validationAccept(
        "error",
        `Variable '${targetVar.name}' expects type '${expectedType}', but got '${actualType}'.`,
        {
          node,
          property: "value",
        },
      );
    }
  }

  visitReturn(node: Return): void {
    const expectedType = this.currentFunctionReturnType;

    if (node.value) {
      const actualType = this.visitExpr(node.value);
      if (expectedType === "void") {
        this.validationAccept(
          "error",
          `Cannot return a value from a 'void' function.`,
          {
            node,
            property: "value",
          },
        );
      } else if (
        expectedType &&
        actualType &&
        !this.isAssignable(expectedType, actualType)
      ) {
        this.validationAccept(
          "error",
          `Return statement expects type '${expectedType}', but got '${actualType}'.`,
          {
            node,
            property: "value",
          },
        );
      }
    } else if (expectedType && expectedType !== "void") {
      this.validationAccept(
        "error",
        `Function expects a return value of type '${expectedType}'.`,
        {
          node,
        },
      );
    }
  }

  visitWhile(node: While): void {
    const condType = this.visitExpr(node.condition);
    if (condType && condType !== "bool") {
      this.validationAccept(
        "error",
        `Loop condition must be of type 'bool', but got '${condType}'.`,
        {
          node,
          property: "condition",
        },
      );
    }

    for (const instr of node.instructions) {
      this.visitInstr(instr);
    }
  }

  visitIf(node: If): void {
    const condType = this.visitExpr(node.condition);
    if (condType && condType !== "bool") {
      this.validationAccept(
        "error",
        `If condition must be of type 'bool', but got '${condType}'.`,
        {
          node,
          property: "condition",
        },
      );
    }

    for (const instr of node.thenInstructions) {
      this.visitInstr(instr);
    }
    for (const instr of node.elseInstructions) {
      this.visitInstr(instr);
    }
  }

  // --- Actions ---

  visitAction(node: Action): void {
    this.visitInstr(node);
  }

  visitMove(node: Move): void {
    const distType = this.visitExpr(node.distance);
    if (distType && !this.isNumber(distType)) {
      this.validationAccept(
        "error",
        `Move distance must be numeric ('int' or 'float'), but got '${distType}'.`,
        {
          node,
          property: "distance",
        },
      );
    }
  }

  visitForward(node: Forward): void {
    this.visitMove(node);
  }

  visitBackward(node: Backward): void {
    this.visitMove(node);
  }

  visitLeft(node: Left): void {
    this.visitMove(node);
  }

  visitRight(node: Right): void {
    this.visitMove(node);
  }

  visitRotate(node: Rotate): void {
    const degreesType = this.visitExpr(node.degrees);
    if (degreesType && !this.isNumber(degreesType)) {
      this.validationAccept(
        "error",
        `Rotation angle must be numeric ('int' or 'float'), but got '${degreesType}'.`,
        {
          node,
          property: "degrees",
        },
      );
    }
  }

  visitSetSpeed(node: SetSpeed): void {
    const speedType = this.visitExpr(node.speed);
    if (speedType && !this.isNumber(speedType)) {
      this.validationAccept(
        "error",
        `Speed must be numeric ('int' or 'float'), but got '${speedType}'.`,
        {
          node,
          property: "speed",
        },
      );
    }
  }

  // --- Expressions ---

  visitExpression(node: Expression): SimpleType | undefined {
    return this.visitExpr(node);
  }

  visitBinOp(node: BinOp): SimpleType | undefined {
    const left = this.visitExpr(node.leftExpression);
    const right = this.visitExpr(node.rightExpression);
    const op = node.operator;

    if (op === "&&" || op === "||") {
      if (left && left !== "bool") {
        this.validationAccept(
          "error",
          `Operator '${op}' expects 'bool', but got '${left}'.`,
          {
            node,
            property: "leftExpression",
          },
        );
      }
      if (right && right !== "bool") {
        this.validationAccept(
          "error",
          `Operator '${op}' expects 'bool', but got '${right}'.`,
          {
            node,
            property: "rightExpression",
          },
        );
      }
      return "bool";
    }

    if (op === "==" || op === "!=") {
      if (left && right) {
        const compatible =
          (this.isNumber(left) && this.isNumber(right)) ||
          (left === right && left !== "void");
        if (!compatible) {
          this.validationAccept(
            "error",
            `Cannot compare '${left}' and '${right}' with '${op}'.`,
            {
              node,
            },
          );
        }
      }
      return "bool";
    }

    if (op === "<" || op === "<=" || op === ">" || op === ">=") {
      if (left && !this.isNumber(left)) {
        this.validationAccept(
          "error",
          `Operator '${op}' expects a numeric value ('int' or 'float'), but got '${left}'.`,
          {
            node,
            property: "leftExpression",
          },
        );
      }
      if (right && !this.isNumber(right)) {
        this.validationAccept(
          "error",
          `Operator '${op}' expects a numeric value ('int' or 'float'), but got '${right}'.`,
          {
            node,
            property: "rightExpression",
          },
        );
      }
      return "bool";
    }

    if (op === "%") {
      if (left && left !== "int") {
        this.validationAccept(
          "error",
          `Operator '%' expects 'int', but got '${left}'.`,
          {
            node,
            property: "leftExpression",
          },
        );
      }
      if (right && right !== "int") {
        this.validationAccept(
          "error",
          `Operator '%' expects 'int', but got '${right}'.`,
          {
            node,
            property: "rightExpression",
          },
        );
      }
      return "int";
    }

    // Opérateurs arithmétiques : '+', '-', '*', '/', '^'
    if (left && !this.isNumber(left)) {
      this.validationAccept(
        "error",
        `Operator '${op}' expects a numeric value ('int' or 'float'), but got '${left}'.`,
        {
          node,
          property: "leftExpression",
        },
      );
    }
    if (right && !this.isNumber(right)) {
      this.validationAccept(
        "error",
        `Operator '${op}' expects a numeric value ('int' or 'float'), but got '${right}'.`,
        {
          node,
          property: "rightExpression",
        },
      );
    }

    if (!left || !right) {
      return undefined;
    }
    return left === "float" || right === "float" ? "float" : "int";
  }

  visitUnOp(node: UnOp): SimpleType | undefined {
    const exprType = this.visitExpr(node.expression);

    if (node.operator === "!") {
      if (exprType && exprType !== "bool") {
        this.validationAccept(
          "error",
          `Operator '!' expects 'bool', but got '${exprType}'.`,
          {
            node,
            property: "expression",
          },
        );
      }
      return "bool";
    }

    // Opérateur unaire '-'
    if (exprType && !this.isNumber(exprType)) {
      this.validationAccept(
        "error",
        `Unary '-' expects a numeric value ('int' or 'float'), but got '${exprType}'.`,
        {
          node,
          property: "expression",
        },
      );
      return undefined;
    }
    return exprType;
  }

  visitFunctionCall(node: FunctionCall): SimpleType | undefined {
    const argTypes = node.arguments.map((arg) => this.visitExpr(arg));

    const targetFunc = node.target.ref;
    if (!targetFunc) {
      return undefined;
    }

    const expected = targetFunc.arguments.length;
    const actual = node.arguments.length;

    if (actual !== expected) {
      this.validationAccept(
        "error",
        `Function '${targetFunc.name}' expects ${expected} argument(s), but got ${actual}.`,
        {
          node,
          property: "target",
        },
      );
    } else {
      for (let i = 0; i < expected; i++) {
        const expectedType = this.resolveType(targetFunc.arguments[i].type);
        const actualType = argTypes[i];
        if (
          expectedType &&
          actualType &&
          !this.isAssignable(expectedType, actualType)
        ) {
          this.validationAccept(
            "error",
            `Argument ${i + 1} of '${targetFunc.name}' expects type '${expectedType}', but got '${actualType}'.`,
            {
              node,
              property: "arguments",
              index: i,
            },
          );
        }
      }
    }

    return this.resolveType(targetFunc.returnType);
  }

  visitIdentifier(node: Identifier): SimpleType | undefined {
    return this.resolveType(node.target.ref?.type);
  }

  visitLiteral(_node: Literal): SimpleType | undefined {
    throw Error("Should not be called");
  }

  visitBooleanLiteral(_node: BooleanLiteral): SimpleType {
    return "bool";
  }

  visitFloatLiteral(_node: FloatLiteral): SimpleType {
    return "float";
  }

  visitIntLiteral(_node: IntLiteral): SimpleType {
    return "int";
  }

  visitSensor(node: Sensor): SimpleType | undefined {
    throw Error("Should not be called");
  }

  visitDistanceSensor(_node: DistanceSensor): SimpleType {
    return "float";
  }

  visitTimeSensor(_node: TimeSensor): SimpleType {
    return "int";
  }

  visitUnitConversion(node: UnitConversion): SimpleType | undefined {
    const valType = this.visitExpr(node.value);
    if (valType && !this.isNumber(valType)) {
      this.validationAccept(
        "error",
        `Unit conversion expects a numeric value ('int' or 'float'), but got '${valType}'.`,
        {
          node,
          property: "value",
        },
      );
      return undefined;
    }
    return valType;
  }

  visitDistanceUnitConversion(
    node: DistanceUnitConversion,
  ): SimpleType | undefined {
    return this.visitUnitConversion(node);
  }

  visitTimeUnitConversion(node: TimeUnitConversion): SimpleType | undefined {
    return this.visitUnitConversion(node);
  }

  // --- Types ---

  visitReturnType(node: ReturnType): SimpleType | undefined {
    throw Error("Should not be called");
  }

  visitType(node: Type): SimpleType | undefined {
    throw Error("Should not be called");
  }

  visitNumberType(node: NumberType): SimpleType | undefined {
    throw Error("Should not be called");
  }

  visitBooleanType(_node: BooleanType): SimpleType {
    return "bool";
  }

  visitFloatType(_node: FloatType): SimpleType {
    return "float";
  }

  visitIntType(_node: IntType): SimpleType {
    return "int";
  }

  visitVoidType(_node: VoidType): SimpleType {
    return "void";
  }
}
