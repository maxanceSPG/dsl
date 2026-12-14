import type { ValidationAcceptor, ValidationChecks } from "langium";
import {
  Program,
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
}
