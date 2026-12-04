import type {
  ArgumentNode,
  DirectiveNode,
  DocumentNode,
  ExecutableDefinitionNode,
  SelectionNode,
  SelectionSetNode,
  StringValueNode,
  TypeNode,
  ValueNode,
  VariableDefinitionNode,
} from "./ast.ts"

export type PrintableNode =
  DocumentNode | ExecutableDefinitionNode | SelectionSetNode | SelectionNode | ValueNode | TypeNode | DirectiveNode

const ESCAPES: Record<string, string> = {
  '"': '\\"',
  "\\": "\\\\",
  "\b": "\\b",
  "\f": "\\f",
  "\n": "\\n",
  "\r": "\\r",
  "\t": "\\t",
}

function printString(value: string): string {
  return `"${value.replace(/["\\\u0000-\u001f\u007f-\u009f]/g, (char) => ESCAPES[char] ?? `\\u${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`)}"`
}

function printValue(node: ValueNode): string {
  switch (node.kind) {
    case "Variable":
      return `$${node.name.value}`
    case "IntValue":
    case "FloatValue":
    case "EnumValue":
      return node.value
    case "StringValue":
      return printString(node.value)
    case "BooleanValue":
      return node.value ? "true" : "false"
    case "NullValue":
      return "null"
    case "ListValue":
      return `[${node.values.map(printValue).join(", ")}]`
    case "ObjectValue":
      return node.fields.length
        ? `{ ${node.fields.map((field) => `${field.name.value}: ${printValue(field.value)}`).join(", ")} }`
        : "{}"
  }
}

function printType(node: TypeNode): string {
  if (node.kind === "NamedType") return node.name.value
  if (node.kind === "ListType") return `[${printType(node.type)}]`
  return `${printType(node.type)}!`
}

const printArguments = (args: ReadonlyArray<ArgumentNode>) =>
  args.length ? `(${args.map((arg) => `${arg.name.value}: ${printValue(arg.value)}`).join(", ")})` : ""
const printDirective = (node: DirectiveNode) => `@${node.name.value}${printArguments(node.arguments)}`
const printDirectives = (nodes: ReadonlyArray<DirectiveNode>) =>
  nodes.map((node) => ` ${printDirective(node)}`).join("")
const printDescription = (node: StringValueNode | undefined) => (node ? `${printString(node.value)}\n` : "")

function printVariable(node: VariableDefinitionNode): string {
  const value = node.defaultValue ? ` = ${printValue(node.defaultValue)}` : ""
  return `${node.description ? `${printString(node.description.value)} ` : ""}$${node.variable.name.value}: ${printType(node.type)}${value}${printDirectives(node.directives)}`
}

function printSelectionSet(node: SelectionSetNode): string {
  if (node.selections.length === 0) return "{}"
  const body = node.selections.map((selection) => printSelection(selection).replace(/^/gm, "  ")).join("\n")
  return `{\n${body}\n}`
}

function printSelection(node: SelectionNode): string {
  switch (node.kind) {
    case "Field": {
      const head = `${node.alias ? `${node.alias.value}: ` : ""}${node.name.value}${printArguments(node.arguments)}${printDirectives(node.directives)}`
      return node.selectionSet ? `${head} ${printSelectionSet(node.selectionSet)}` : head
    }
    case "FragmentSpread":
      return `...${node.name.value}${printDirectives(node.directives)}`
    case "InlineFragment":
      return `...${node.typeCondition ? ` on ${node.typeCondition.name.value}` : ""}${printDirectives(node.directives)} ${printSelectionSet(node.selectionSet)}`
  }
}

function printDefinition(node: ExecutableDefinitionNode): string {
  if (node.kind === "FragmentDefinition") {
    return `${printDescription(node.description)}fragment ${node.name.value} on ${node.typeCondition.name.value}${printDirectives(node.directives)} ${printSelectionSet(node.selectionSet)}`
  }
  const shorthand =
    node.operation === "query" &&
    !node.name &&
    !node.description &&
    node.variableDefinitions.length === 0 &&
    node.directives.length === 0
  if (shorthand) return printSelectionSet(node.selectionSet)
  const variables = node.variableDefinitions.length ? `(${node.variableDefinitions.map(printVariable).join(", ")})` : ""
  const name = node.name ? ` ${node.name.value}` : variables ? " " : ""
  return `${printDescription(node.description)}${node.operation}${name}${variables}${printDirectives(node.directives)} ${printSelectionSet(node.selectionSet)}`
}

/** Prints an executable document or one of its nodes in canonical form: two-space indents, every string quoted, no comments. */
export function print(node: PrintableNode): string {
  switch (node.kind) {
    case "Document":
      return node.definitions
        .map((definition) => {
          if (definition.kind !== "OperationDefinition" && definition.kind !== "FragmentDefinition")
            throw new TypeError(`print: ${definition.kind} is not an executable definition`)
          return printDefinition(definition)
        })
        .join("\n\n")
    case "OperationDefinition":
    case "FragmentDefinition":
      return printDefinition(node)
    case "SelectionSet":
      return printSelectionSet(node)
    case "Field":
    case "FragmentSpread":
    case "InlineFragment":
      return printSelection(node)
    case "Directive":
      return printDirective(node)
    case "NamedType":
    case "ListType":
    case "NonNullType":
      return printType(node)
    default:
      return printValue(node)
  }
}
