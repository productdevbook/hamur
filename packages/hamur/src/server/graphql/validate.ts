import type { DocumentNode } from "./ast.ts"
import type { GraphQLSchema } from "./schema.ts"
import * as allVariableUsagesAreAllowed from "./rules/all-variable-usages-are-allowed.ts"
import * as allVariableUsesDefined from "./rules/all-variable-uses-defined.ts"
import * as allVariablesUsed from "./rules/all-variables-used.ts"
import * as argumentNames from "./rules/argument-names.ts"
import * as argumentUniqueness from "./rules/argument-uniqueness.ts"
import * as directivesAreDefined from "./rules/directives-are-defined.ts"
import * as directivesAreInValidLocations from "./rules/directives-are-in-valid-locations.ts"
import * as directivesAreUniquePerLocation from "./rules/directives-are-unique-per-location.ts"
import * as executableDefinitions from "./rules/executable-definitions.ts"
import * as fieldSelectionMerging from "./rules/field-selection-merging.ts"
import * as fieldSelections from "./rules/field-selections.ts"
import * as fragmentNameUniqueness from "./rules/fragment-name-uniqueness.ts"
import * as fragmentSpreadIsPossible from "./rules/fragment-spread-is-possible.ts"
import * as fragmentSpreadTargetDefined from "./rules/fragment-spread-target-defined.ts"
import * as fragmentSpreadTypeExistence from "./rules/fragment-spread-type-existence.ts"
import * as fragmentSpreadsMustNotFormCycles from "./rules/fragment-spreads-must-not-form-cycles.ts"
import * as fragmentsMustBeUsed from "./rules/fragments-must-be-used.ts"
import * as fragmentsOnCompositeTypes from "./rules/fragments-on-composite-types.ts"
import * as inputObjectFieldNames from "./rules/input-object-field-names.ts"
import * as inputObjectFieldUniqueness from "./rules/input-object-field-uniqueness.ts"
import * as inputObjectRequiredFields from "./rules/input-object-required-fields.ts"
import * as leafFieldSelections from "./rules/leaf-field-selections.ts"
import * as loneAnonymousOperation from "./rules/lone-anonymous-operation.ts"
import * as operationNameUniqueness from "./rules/operation-name-uniqueness.ts"
import * as operationTypeExistence from "./rules/operation-type-existence.ts"
import * as requiredArguments from "./rules/required-arguments.ts"
import * as singleRootField from "./rules/single-root-field.ts"
import * as valuesOfCorrectType from "./rules/values-of-correct-type.ts"
import * as variableUniqueness from "./rules/variable-uniqueness.ts"
import * as variablesAreInputTypes from "./rules/variables-are-input-types.ts"
import {
  createValidationContext,
  ErrorLimitReached,
  MAX_VALIDATION_ERRORS,
  ValidationError,
  type ValidationContext,
  type ValidationOptions,
} from "./validation-context.ts"

export { ValidationError, createValidationContext, type ValidationContext, type ValidationOptions }

export interface ValidationRule {
  readonly section: string
  check(context: ValidationContext): void
}

export const rules: ReadonlyArray<ValidationRule> = [
  executableDefinitions,
  operationTypeExistence,
  operationNameUniqueness,
  loneAnonymousOperation,
  singleRootField,
  fieldSelections,
  fieldSelectionMerging,
  leafFieldSelections,
  argumentNames,
  argumentUniqueness,
  requiredArguments,
  fragmentNameUniqueness,
  fragmentSpreadTypeExistence,
  fragmentsOnCompositeTypes,
  fragmentsMustBeUsed,
  fragmentSpreadTargetDefined,
  fragmentSpreadsMustNotFormCycles,
  fragmentSpreadIsPossible,
  valuesOfCorrectType,
  inputObjectFieldNames,
  inputObjectFieldUniqueness,
  inputObjectRequiredFields,
  directivesAreDefined,
  directivesAreInValidLocations,
  directivesAreUniquePerLocation,
  variableUniqueness,
  variablesAreInputTypes,
  allVariableUsesDefined,
  allVariablesUsed,
  allVariableUsagesAreAllowed,
]

export function runRules(
  ruleList: ReadonlyArray<ValidationRule>,
  schema: GraphQLSchema,
  document: DocumentNode,
  options: ValidationOptions = {},
): ValidationError[] {
  const context = createValidationContext(schema, document, options)
  try {
    for (const rule of ruleList) rule.check(context)
  } catch (error) {
    if (!(error instanceof ErrorLimitReached)) throw error
    context.errors.push(
      new ValidationError(
        "Too many validation errors, error limit reached. Validation aborted.",
        [],
        "5",
        "GRAPHQL_VALIDATION_FAILED",
      ),
    )
  }
  return context.errors
}

export function validate(
  schema: GraphQLSchema,
  document: DocumentNode,
  options: ValidationOptions = {},
): ValidationError[] {
  return runRules(rules, schema, document, options)
}

export { MAX_VALIDATION_ERRORS }
