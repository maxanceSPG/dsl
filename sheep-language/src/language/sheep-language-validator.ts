import type { ValidationAcceptor, ValidationChecks } from "langium";
import {
  Expression,
  FunctionCall,
  isBinOp,
  isBooleanLiteral,
  isBooleanType,
  isDistanceSensor,
  isDistanceUnitConversion,
  isFloatLiteral,
  isFloatType,
  isFunctionCall,
  isIdentifier,
  isIntLiteral,
  isIntType,
  isTimeSensor,
  isTimeUnitConversion,
  isUnOp,
  isVoidType,
  Program,
  SheepLanguageAstType,
  ReturnType,
} from "./generated/ast.js";
import type { SheepLanguageServices } from "./sheep-language-module.js";

/**
 * Register custom validation checks.
 */
export function registerValidationChecks(services: SheepLanguageServices) {
  const registry = services.validation.ValidationRegistry;
  const validator = services.validation.SheepLanguageValidator;
  const checks: ValidationChecks<SheepLanguageAstType> = {
    Program: [
      validator.checkContainsMainFunction,
      validator.checkNotSameFunctionName,
    ],
    FunctionCall: [validator.checkAgumentsCount],
  };
  registry.register(checks, validator);
}

/**
 * Implementation of custom validations.
 */
export class SheepLanguageValidator {
  checkContainsMainFunction(program: Program, accept: ValidationAcceptor) {
    if (!program.functions.find((f) => f.name === "main")) {
      accept("error", "Program must contain a main function.", {
        node: program,
        property: "functions",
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

  checkAgumentsCount(call: FunctionCall, accept: ValidationAcceptor) {
    const targetFunc = call.target.ref;
    if (!targetFunc) {
      return; // Si la référence n'est pas résolue, Langium signale déjà une erreur de linking
    }

    const expected = targetFunc.arguments.length;
    const actual = call.arguments.length;

    if (actual !== expected) {
      accept(
        "error",
        `Function '${targetFunc.name}' expects ${expected} argument(s), but got ${actual}.`,
        {
          node: call,
          property: "target",
        },
      );
      return;
    }

    for (let i = 0; i < expected; i++) {
      const expectedType = getTypeName(targetFunc.arguments[i].type);
      const actualType = inferType(call.arguments[i]);
      if (expectedType && actualType && expectedType !== actualType) {
        accept(
          "error",
          `Argument ${i + 1} of '${targetFunc.name}' expects type '${expectedType}', but got '${actualType}'.`,
          {
            node: call,
            property: "arguments",
            index: i,
          },
        );
      }
    }
  }
}

type SimpleType = "int" | "float" | "bool" | "void";

function getTypeName(type: ReturnType | undefined): SimpleType | undefined {
  if (!type) return undefined;
  if (isIntType(type)) return "int";
  if (isFloatType(type)) return "float";
  if (isBooleanType(type)) return "bool";
  if (isVoidType(type)) return "void";
  return undefined;
}

function inferType(expr: Expression): SimpleType | undefined {
  if (isIntLiteral(expr)) return "int";
  if (isFloatLiteral(expr)) return "float";
  if (isBooleanLiteral(expr)) return "bool";
  if (isIdentifier(expr)) return getTypeName(expr.target.ref?.type);
  if (isFunctionCall(expr)) return getTypeName(expr.target.ref?.returnType);
  if (isDistanceSensor(expr) || isTimeSensor(expr)) return "float"; // ou 'int' selon ta sémantique
  if (isDistanceUnitConversion(expr) || isTimeUnitConversion(expr))
    return inferType(expr.value);

  if (isUnOp(expr)) {
    return expr.operator === "!" ? "bool" : inferType(expr.expression);
  }

  if (isBinOp(expr)) {
    if (
      ["||", "&&", "==", "!=", "<", "<=", ">", ">="].includes(expr.operator)
    ) {
      return "bool";
    }
    const left = inferType(expr.leftExpression);
    const right = inferType(expr.rightExpression);
    if (left === "float" || right === "float") return "float";
    if (left === "int" && right === "int") return "int";
  }

  return undefined;
}
