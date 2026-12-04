import type {
  DocumentNode,
  FieldNode,
  FragmentDefinitionNode,
  OperationDefinitionNode,
  SelectionSetNode,
} from "./ast.ts"
import type { GraphQLSchema } from "./schema.ts"
import { namedTypeOf } from "./values.ts"
import { ValidationError } from "./validation-context.ts"

export interface Limits {
  depth: number | false
  aliases: number | false
  cost: number | false
  listSize: number
}

const SECTION = "12.10"
const LIST_ARGUMENTS = ["first", "last", "limit"]

function fragmentsOf(document: DocumentNode): Map<string, FragmentDefinitionNode> {
  const fragments = new Map<string, FragmentDefinitionNode>()
  for (const definition of document.definitions) {
    if (definition.kind === "FragmentDefinition" && !fragments.has(definition.name.value)) {
      fragments.set(definition.name.value, definition)
    }
  }
  return fragments
}

function isIntrospectionRoot(field: FieldNode): boolean {
  return field.name.value === "__schema" || field.name.value === "__type"
}

export function operationDepth(document: DocumentNode, operation: OperationDefinitionNode): number {
  const fragments = fragmentsOf(document)
  const memo = new Map<SelectionSetNode, number>()
  const active = new Set<SelectionSetNode>()
  const depthOf = (set: SelectionSetNode): number => {
    const known = memo.get(set)
    if (known !== undefined) return known
    if (active.has(set)) return 0
    active.add(set)
    let deepest = 0
    for (const selection of set.selections) {
      if (selection.kind === "Field") {
        if (isIntrospectionRoot(selection)) continue
        deepest = Math.max(deepest, 1 + (selection.selectionSet ? depthOf(selection.selectionSet) : 0))
      } else if (selection.kind === "FragmentSpread") {
        const fragment = fragments.get(selection.name.value)
        if (fragment) deepest = Math.max(deepest, depthOf(fragment.selectionSet))
      } else {
        deepest = Math.max(deepest, depthOf(selection.selectionSet))
      }
    }
    active.delete(set)
    memo.set(set, deepest)
    return deepest
  }
  return depthOf(operation.selectionSet)
}

export function aliasCount(document: DocumentNode, operation: OperationDefinitionNode): number {
  const fragments = fragmentsOf(document)
  const memo = new Map<SelectionSetNode, number>()
  const active = new Set<SelectionSetNode>()
  const countOf = (set: SelectionSetNode): number => {
    const known = memo.get(set)
    if (known !== undefined) return known
    if (active.has(set)) return 0
    active.add(set)
    let total = 0
    for (const selection of set.selections) {
      if (selection.kind === "Field") {
        if (isIntrospectionRoot(selection)) continue
        total += (selection.alias ? 1 : 0) + (selection.selectionSet ? countOf(selection.selectionSet) : 0)
      } else if (selection.kind === "FragmentSpread") {
        const fragment = fragments.get(selection.name.value)
        if (fragment) total += countOf(fragment.selectionSet)
      } else {
        total += countOf(selection.selectionSet)
      }
    }
    active.delete(set)
    memo.set(set, total)
    return total
  }
  return countOf(operation.selectionSet)
}

export function checkStaticLimits(
  document: DocumentNode,
  operation: OperationDefinitionNode,
  limits: Pick<Limits, "depth" | "aliases">,
): ValidationError[] {
  return staticLimitErrors(
    operation,
    {
      depth: limits.depth === false ? 0 : operationDepth(document, operation),
      aliases: limits.aliases === false ? 0 : aliasCount(document, operation),
    },
    limits,
  )
}

/** The depth and alias errors for measures taken earlier, as a persisted document carries them. */
export function staticLimitErrors(
  operation: OperationDefinitionNode,
  measured: { depth: number; aliases: number },
  limits: Pick<Limits, "depth" | "aliases">,
): ValidationError[] {
  const errors: ValidationError[] = []
  const at = [{ line: operation.loc.line, column: operation.loc.column }]
  if (limits.depth !== false && measured.depth > limits.depth) {
    errors.push(
      new ValidationError(
        `Operation depth of ${measured.depth} exceeds the limit of ${limits.depth}.`,
        at,
        SECTION,
        "DEPTH_LIMIT",
      ),
    )
  }
  if (limits.aliases !== false && measured.aliases > limits.aliases) {
    errors.push(
      new ValidationError(
        `Operation uses ${measured.aliases} aliases, which exceeds the limit of ${limits.aliases}.`,
        at,
        SECTION,
        "ALIAS_LIMIT",
      ),
    )
  }
  return errors
}

export function operationCost(
  schema: GraphQLSchema,
  document: DocumentNode,
  operation: OperationDefinitionNode,
  options: { listSize: number; cost?: Readonly<Record<string, number>>; variables?: Readonly<Record<string, unknown>> },
): number {
  const fragments = fragmentsOf(document)
  const costs = options.cost ?? {}
  const variables = options.variables ?? {}
  const memo = new Map<SelectionSetNode, Map<string, number>>()
  const active = new Set<SelectionSetNode>()

  const listFactor = (field: FieldNode): number => {
    const name = LIST_ARGUMENTS.find((candidate) =>
      field.arguments.some((argument) => argument.name.value === candidate),
    )
    if (!name) return options.listSize
    const value = field.arguments.find((argument) => argument.name.value === name)!.value
    const size =
      value.kind === "IntValue"
        ? Number(value.value)
        : value.kind === "Variable"
          ? variables[value.name.value]
          : undefined
    return typeof size === "number" && Number.isInteger(size) && size >= 0 ? size : options.listSize
  }

  const costOf = (set: SelectionSetNode, typeName: string): number => {
    const byType = memo.get(set) ?? new Map<string, number>()
    memo.set(set, byType)
    const known = byType.get(typeName)
    if (known !== undefined) return known
    if (active.has(set)) return 0
    active.add(set)
    const parent = schema.getType(typeName)
    const fields = parent?.kind === "object" || parent?.kind === "interface" ? parent.fields : undefined
    let total = 0
    for (const selection of set.selections) {
      if (selection.kind === "Field") {
        if (selection.name.value.startsWith("__")) continue
        const def = fields?.get(selection.name.value)
        if (!def) continue
        const returned = namedTypeOf(def.type)
        const returnedType = schema.getType(returned)
        const composite =
          returnedType?.kind === "object" || returnedType?.kind === "interface" || returnedType?.kind === "union"
        const own = costs[`${typeName}.${selection.name.value}`] ?? costs[returned] ?? (composite ? 1 : 0)
        let children = 0
        if (selection.selectionSet && composite) {
          const unwrapped = def.type.kind === "nonNull" ? def.type.of : def.type
          children = costOf(selection.selectionSet, returned) * (unwrapped.kind === "list" ? listFactor(selection) : 1)
        }
        total += own + children
      } else if (selection.kind === "FragmentSpread") {
        const fragment = fragments.get(selection.name.value)
        if (fragment) total += costOf(fragment.selectionSet, fragment.typeCondition.name.value)
      } else {
        total += costOf(selection.selectionSet, selection.typeCondition?.name.value ?? typeName)
      }
    }
    active.delete(set)
    byType.set(typeName, total)
    return total
  }

  const root = schema.roots[operation.operation]
  return root ? costOf(operation.selectionSet, root.name) : 0
}

export function checkCost(
  schema: GraphQLSchema,
  document: DocumentNode,
  operation: OperationDefinitionNode,
  limits: Pick<Limits, "cost" | "listSize">,
  options: { cost?: Readonly<Record<string, number>>; variables?: Readonly<Record<string, unknown>> } = {},
): ValidationError | undefined {
  if (limits.cost === false) return undefined
  const cost = operationCost(schema, document, operation, { listSize: limits.listSize, ...options })
  if (cost <= limits.cost) return undefined
  return new ValidationError(
    `Operation cost of ${cost} exceeds the limit of ${limits.cost}.`,
    [{ line: operation.loc.line, column: operation.loc.column }],
    SECTION,
    "COST_LIMIT",
  )
}
