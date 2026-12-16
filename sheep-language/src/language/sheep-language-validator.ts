import type { ValidationAcceptor, ValidationChecks } from "langium";
import {
  BinOp,
  Expression,
  FunctionDecl,
  Instruction,
  isBinOp,
  isDistanceUnitConversion,
  isFloatLiteral,
  isIf,
  isIntLiteral,
  isTimeUnitConversion,
  isUnOp,
  isVarDecl,
  isWhile,
  Program,
  SetSpeed,
  SheepLanguageAstType,
} from "./generated/ast.js";
import type { SheepLanguageServices } from "./sheep-language-module.js";

/**
 * Enregistre les règles de validation personnalisées.
 * La vérification des types est gérée par SheepLanguageTypeChecker (enregistré comme visiteur de validation).
 */
export function registerValidationChecks(services: SheepLanguageServices) {
  const registry = services.validation.ValidationRegistry;
  const validator = services.validation.SheepLanguageValidator;
  const checks: ValidationChecks<SheepLanguageAstType> = {
    Program: [
      validator.checkContainsMainFunction,
      validator.checkNotSameFunctionName,
    ],
    FunctionDecl: [
      validator.checkNotSameArgumentName,
      validator.checkNotSameVarNameInFunction,
    ],
    SetSpeed: validator.checkSetSpeedNotZero,
    BinOp: validator.checkNoDivisionByZero,
  };
  registry.register(checks, validator);
}

/**
 * Implémentation des validations structurelles personnalisées.
 */
export class SheepLanguageValidator {
  checkContainsMainFunction(program: Program, accept: ValidationAcceptor) {
    const mainFunc = program.functions.find((f) => f.name === "main");
    if (!mainFunc) {
      accept("error", "Program must contain a main function.", {
        node: program,
        property: "functions",
      });
      return;
    }
    if (mainFunc.arguments.length > 0) {
      accept("error", "Main function must not have any arguments.", {
        node: mainFunc,
        property: "arguments",
      });
    }
  }

  checkNotSameFunctionName(program: Program, accept: ValidationAcceptor) {
    const functionNames = new Set<string>();
    for (const func of program.functions) {
      if (functionNames.has(func.name)) {
        accept("error", "Function names must be unique.", {
          node: func,
          property: "name",
        });
      }
      functionNames.add(func.name);
    }
  }

  checkNotSameArgumentName(func: FunctionDecl, accept: ValidationAcceptor) {
    const argNames = new Set<string>();
    for (const arg of func.arguments) {
      if (argNames.has(arg.name)) {
        accept("error", `Argument names must be unique ('${arg.name}').`, {
          node: arg,
          property: "name",
        });
      }
      argNames.add(arg.name);
    }
  }

  checkNotSameVarNameInFunction(
    func: FunctionDecl,
    accept: ValidationAcceptor,
  ) {
    const varNames = new Set<string>(func.arguments.map((a) => a.name));
    this.checkDuplicateVarDecls(func.instructions, varNames, accept);
  }

  private checkDuplicateVarDecls(
    instructions: Instruction[],
    varNames: Set<string>,
    accept: ValidationAcceptor,
  ) {
    for (const instr of instructions) {
      if (isVarDecl(instr)) {
        if (varNames.has(instr.name)) {
          accept(
            "error",
            `Variable '${instr.name}' is already declared in this function.`,
            {
              node: instr,
              property: "name",
            },
          );
        }
        varNames.add(instr.name);
      } else if (isIf(instr)) {
        this.checkDuplicateVarDecls(instr.thenInstructions, varNames, accept);
        this.checkDuplicateVarDecls(instr.elseInstructions, varNames, accept);
      } else if (isWhile(instr)) {
        this.checkDuplicateVarDecls(instr.instructions, varNames, accept);
      }
    }
  }

  checkSetSpeedNotZero(setSpeed: SetSpeed, accept: ValidationAcceptor) {
    const speed = this.evaluateConstantNumber(setSpeed.speed);
    if (speed !== undefined && speed <= 0) {
      accept("error", "Speed must be strictly positive (cannot be 0).", {
        node: setSpeed,
        property: "speed",
      });
    }
  }

  checkNoDivisionByZero(binOp: BinOp, accept: ValidationAcceptor) {
    if (binOp.operator !== "/" && binOp.operator !== "%") {
      return;
    }
    const right = this.evaluateConstantNumber(binOp.rightExpression);
    if (right === 0) {
      const message =
        binOp.operator === "/" ? "Division by zero." : "Modulo by zero.";
      accept("error", message, {
        node: binOp,
        property: "rightExpression",
      });
    }
  }

  private evaluateConstantNumber(expr: Expression): number | undefined {
    if (isIntLiteral(expr) || isFloatLiteral(expr)) {
      return expr.value;
    }
    if (isDistanceUnitConversion(expr)) {
      const val = this.evaluateConstantNumber(expr.value);
      return val === undefined ? undefined : expr.unit === "cm" ? val * 10 : val;
    }
    if (isTimeUnitConversion(expr)) {
      const val = this.evaluateConstantNumber(expr.value);
      return val === undefined ? undefined : expr.unit === "s" ? val * 1000 : val;
    }
    if (isUnOp(expr) && expr.operator === "-") {
      const val = this.evaluateConstantNumber(expr.expression);
      return val === undefined ? undefined : -val;
    }
    if (isBinOp(expr)) {
      const left = this.evaluateConstantNumber(expr.leftExpression);
      const right = this.evaluateConstantNumber(expr.rightExpression);
      if (left === undefined || right === undefined) {
        return undefined;
      }
      switch (expr.operator) {
        case "+":
          return left + right;
        case "-":
          return left - right;
        case "*":
          return left * right;
        case "/":
          return right === 0 ? undefined : left / right;
        case "%":
          return right === 0 ? undefined : left % right;
        case "^":
          return Math.pow(left, right);
        default:
          return undefined;
      }
    }
    return undefined;
  }
}
