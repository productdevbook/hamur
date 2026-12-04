import type {
  ArgumentNode,
  ConstValueNode,
  DefinitionNode,
  DirectiveDefinitionNode,
  DirectiveExtensionNode,
  DirectiveNode,
  DocumentNode,
  EnumTypeDefinitionNode,
  EnumTypeExtensionNode,
  EnumValueDefinitionNode,
  FieldDefinitionNode,
  FieldNode,
  FragmentDefinitionNode,
  InputObjectTypeDefinitionNode,
  InputObjectTypeExtensionNode,
  InputValueDefinitionNode,
  InterfaceTypeDefinitionNode,
  InterfaceTypeExtensionNode,
  Location,
  NameNode,
  NamedTypeNode,
  ObjectFieldNode,
  ObjectTypeDefinitionNode,
  ObjectTypeExtensionNode,
  OperationDefinitionNode,
  OperationType,
  OperationTypeDefinitionNode,
  ScalarTypeDefinitionNode,
  ScalarTypeExtensionNode,
  SchemaCoordinateNode,
  SchemaDefinitionNode,
  SchemaExtensionNode,
  SelectionNode,
  SelectionSetNode,
  StringValueNode,
  TypeNode,
  UnionTypeDefinitionNode,
  UnionTypeExtensionNode,
  ValueNode,
  VariableDefinitionNode,
  VariableNode,
} from "./ast.ts"
import { createLexer, GraphQLSyntaxError, type Token, type TokenKind } from "./lexer.ts"

export interface ParseOptions {
  maxTokens?: number
}

const MAX_NESTING = 500

const DIRECTIVE_LOCATIONS = new Set([
  "QUERY",
  "MUTATION",
  "SUBSCRIPTION",
  "FIELD",
  "FRAGMENT_DEFINITION",
  "FRAGMENT_SPREAD",
  "INLINE_FRAGMENT",
  "VARIABLE_DEFINITION",
  "SCHEMA",
  "SCALAR",
  "OBJECT",
  "FIELD_DEFINITION",
  "ARGUMENT_DEFINITION",
  "INTERFACE",
  "UNION",
  "ENUM",
  "ENUM_VALUE",
  "INPUT_OBJECT",
  "INPUT_FIELD_DEFINITION",
  "DIRECTIVE_DEFINITION",
])

function describeToken(token: Token): string {
  switch (token.kind) {
    case "<EOF>":
    case "<SOF>":
      return token.kind
    case "Name":
    case "Int":
    case "Float":
    case "String":
    case "BlockString":
      return `${token.kind} "${token.value}"`
    default:
      return `"${token.kind}"`
  }
}

function createParser(source: string, options: ParseOptions) {
  const lexer = createLexer(source, options)
  let depth = 0
  lexer.advance()

  const peek = (kind: TokenKind) => lexer.token.kind === kind

  function loc(start: Token): Location {
    return { start: start.start, end: lexer.lastToken.end, line: start.line, column: start.column }
  }

  function fail(description: string, token: Token = lexer.token): never {
    throw new GraphQLSyntaxError(description, token.line, token.column)
  }

  function unexpected(token: Token = lexer.token): never {
    return fail(`Unexpected ${describeToken(token)}.`, token)
  }

  function nested<T>(fn: () => T): T {
    if (++depth > MAX_NESTING) fail("Document is nested too deeply. Parsing aborted.")
    const result = fn()
    depth--
    return result
  }

  function expect(kind: TokenKind): Token {
    const token = lexer.token
    if (token.kind !== kind) {
      const expected = kind === "Name" ? "Name" : `"${kind}"`
      return fail(`Expected ${expected}, found ${describeToken(token)}.`)
    }
    lexer.advance()
    return token
  }

  function optional(kind: TokenKind): boolean {
    if (lexer.token.kind !== kind) return false
    lexer.advance()
    return true
  }

  function expectKeyword(value: string) {
    const token = lexer.token
    if (token.kind !== "Name" || token.value !== value) {
      fail(`Expected "${value}", found ${describeToken(token)}.`)
    }
    lexer.advance()
  }

  function optionalKeyword(value: string): boolean {
    const token = lexer.token
    if (token.kind !== "Name" || token.value !== value) return false
    lexer.advance()
    return true
  }

  function any<T>(open: TokenKind, parse: () => T, close: TokenKind): T[] {
    expect(open)
    const nodes: T[] = []
    while (!optional(close)) nodes.push(parse())
    return nodes
  }

  function optionalMany<T>(open: TokenKind, parse: () => T, close: TokenKind): T[] {
    if (!optional(open)) return []
    const nodes: T[] = []
    do nodes.push(parse())
    while (!optional(close))
    return nodes
  }

  function many<T>(open: TokenKind, parse: () => T, close: TokenKind): T[] {
    expect(open)
    const nodes: T[] = []
    do nodes.push(parse())
    while (!optional(close))
    return nodes
  }

  function delimitedMany<T>(delimiter: TokenKind, parse: () => T): T[] {
    optional(delimiter)
    const nodes: T[] = []
    do nodes.push(parse())
    while (optional(delimiter))
    return nodes
  }

  function parseName(): NameNode {
    const token = expect("Name")
    return { kind: "Name", value: token.value, loc: loc(token) }
  }

  function parseDocument(): DocumentNode {
    const start = lexer.token
    const definitions: DefinitionNode[] = []
    do definitions.push(parseDefinition())
    while (!peek("<EOF>"))
    return { kind: "Document", definitions, loc: loc(start) }
  }

  function peekDescription(): boolean {
    return peek("String") || peek("BlockString")
  }

  function parseDescription(): StringValueNode | undefined {
    return peekDescription() ? parseStringLiteral() : undefined
  }

  function parseDefinition(): DefinitionNode {
    if (peek("{")) return parseOperationDefinition()
    const hasDescription = peekDescription()
    const keyword = hasDescription ? lexer.lookahead() : lexer.token
    if (keyword.kind === "Name") {
      switch (keyword.value) {
        case "schema":
          return parseSchemaDefinition()
        case "scalar":
          return parseScalarTypeDefinition()
        case "type":
          return parseObjectTypeDefinition()
        case "interface":
          return parseInterfaceTypeDefinition()
        case "union":
          return parseUnionTypeDefinition()
        case "enum":
          return parseEnumTypeDefinition()
        case "input":
          return parseInputObjectTypeDefinition()
        case "directive":
          return parseDirectiveDefinition()
        case "query":
        case "mutation":
        case "subscription":
          return parseOperationDefinition()
        case "fragment":
          return parseFragmentDefinition()
        case "extend":
          if (hasDescription) {
            fail("Unexpected description, descriptions cannot be used on extensions.", lexer.token)
          }
          return parseTypeSystemExtension()
      }
    }
    return unexpected(keyword)
  }

  function parseOperationType(): OperationType {
    const token = expect("Name")
    switch (token.value) {
      case "query":
      case "mutation":
      case "subscription":
        return token.value
    }
    return unexpected(token)
  }

  function parseOperationDefinition(): OperationDefinitionNode {
    const start = lexer.token
    if (peek("{")) {
      return {
        kind: "OperationDefinition",
        operation: "query",
        variableDefinitions: [],
        directives: [],
        selectionSet: parseSelectionSet(),
        loc: loc(start),
      }
    }
    const description = parseDescription()
    const operation = parseOperationType()
    const name = peek("Name") ? parseName() : undefined
    const variableDefinitions = optionalMany("(", parseVariableDefinition, ")")
    const directives = parseDirectives(false)
    const selectionSet = parseSelectionSet()
    return {
      kind: "OperationDefinition",
      operation,
      description,
      name,
      variableDefinitions,
      directives,
      selectionSet,
      loc: loc(start),
    }
  }

  function parseVariable(): VariableNode {
    const start = lexer.token
    expect("$")
    const name = parseName()
    return { kind: "Variable", name, loc: loc(start) }
  }

  function parseVariableDefinition(): VariableDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    const variable = parseVariable()
    expect(":")
    const type = parseTypeReference()
    const defaultValue = optional("=") ? (parseValueLiteral(true) as ConstValueNode) : undefined
    const directives = parseDirectives(true)
    return { kind: "VariableDefinition", description, variable, type, defaultValue, directives, loc: loc(start) }
  }

  function parseSelectionSet(): SelectionSetNode {
    const start = lexer.token
    const selections = nested(() => {
      expect("{")
      const nodes: SelectionNode[] = []
      while (!optional("}")) nodes.push(parseSelection())
      return nodes
    })
    return { kind: "SelectionSet", selections, loc: loc(start) }
  }

  function parseSelection(): SelectionNode {
    return peek("...") ? parseFragment() : parseField()
  }

  function parseField(): FieldNode {
    const start = lexer.token
    const nameOrAlias = parseName()
    let alias: NameNode | undefined
    let name: NameNode
    if (optional(":")) {
      alias = nameOrAlias
      name = parseName()
    } else {
      name = nameOrAlias
    }
    const args = parseArguments(false)
    const directives = parseDirectives(false)
    const selectionSet = peek("{") ? parseSelectionSet() : undefined
    return { kind: "Field", alias, name, arguments: args, directives, selectionSet, loc: loc(start) }
  }

  function parseArguments(isConst: boolean): ArgumentNode[] {
    return optionalMany("(", () => parseArgument(isConst), ")")
  }

  function parseArgument(isConst: boolean): ArgumentNode {
    const start = lexer.token
    const name = parseName()
    expect(":")
    const value = parseValueLiteral(isConst)
    return { kind: "Argument", name, value, loc: loc(start) }
  }

  function parseFragmentName(): NameNode {
    if (lexer.token.kind === "Name" && lexer.token.value === "on") return unexpected()
    return parseName()
  }

  function parseFragment(): SelectionNode {
    const start = lexer.token
    expect("...")
    const hasTypeCondition = optionalKeyword("on")
    if (!hasTypeCondition && peek("Name")) {
      const name = parseFragmentName()
      const directives = parseDirectives(false)
      return { kind: "FragmentSpread", name, directives, loc: loc(start) }
    }
    const typeCondition = hasTypeCondition ? parseNamedType() : undefined
    const directives = parseDirectives(false)
    const selectionSet = parseSelectionSet()
    return { kind: "InlineFragment", typeCondition, directives, selectionSet, loc: loc(start) }
  }

  function parseFragmentDefinition(): FragmentDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    expectKeyword("fragment")
    const name = parseFragmentName()
    expectKeyword("on")
    const typeCondition = parseNamedType()
    const directives = parseDirectives(false)
    const selectionSet = parseSelectionSet()
    return { kind: "FragmentDefinition", description, name, typeCondition, directives, selectionSet, loc: loc(start) }
  }

  function parseStringLiteral(): StringValueNode {
    const token = lexer.token
    lexer.advance()
    return { kind: "StringValue", value: token.value, block: token.kind === "BlockString", loc: loc(token) }
  }

  function parseValueLiteral(isConst: boolean): ValueNode {
    const token = lexer.token
    switch (token.kind) {
      case "[": {
        const values = nested(() => any("[", () => parseValueLiteral(isConst), "]"))
        return { kind: "ListValue", values, loc: loc(token) }
      }
      case "{": {
        const fields = nested(() => any("{", () => parseObjectField(isConst), "}"))
        return { kind: "ObjectValue", fields, loc: loc(token) }
      }
      case "Int":
        lexer.advance()
        return { kind: "IntValue", value: token.value, loc: loc(token) }
      case "Float":
        lexer.advance()
        return { kind: "FloatValue", value: token.value, loc: loc(token) }
      case "String":
      case "BlockString":
        return parseStringLiteral()
      case "Name":
        lexer.advance()
        switch (token.value) {
          case "true":
            return { kind: "BooleanValue", value: true, loc: loc(token) }
          case "false":
            return { kind: "BooleanValue", value: false, loc: loc(token) }
          case "null":
            return { kind: "NullValue", loc: loc(token) }
          default:
            return { kind: "EnumValue", value: token.value, loc: loc(token) }
        }
      case "$":
        if (isConst) {
          lexer.advance()
          const name = lexer.token
          return fail(
            name.kind === "Name"
              ? `Unexpected variable "$${name.value}" in constant value.`
              : `Unexpected ${describeToken(token)}.`,
            token,
          )
        }
        return parseVariable()
      default:
        return unexpected()
    }
  }

  function parseObjectField(isConst: boolean): ObjectFieldNode {
    const start = lexer.token
    const name = parseName()
    expect(":")
    const value = parseValueLiteral(isConst)
    return { kind: "ObjectField", name, value, loc: loc(start) }
  }

  function parseDirectives(isConst: boolean): DirectiveNode[] {
    const directives: DirectiveNode[] = []
    while (peek("@")) {
      const start = lexer.token
      expect("@")
      const name = parseName()
      const args = parseArguments(isConst)
      directives.push({ kind: "Directive", name, arguments: args, loc: loc(start) })
    }
    return directives
  }

  function parseTypeReference(): TypeNode {
    const start = lexer.token
    let type: TypeNode
    if (optional("[")) {
      const inner = nested(parseTypeReference)
      expect("]")
      type = { kind: "ListType", type: inner, loc: loc(start) }
    } else {
      type = parseNamedType()
    }
    if (optional("!")) return { kind: "NonNullType", type, loc: loc(start) }
    return type
  }

  function parseNamedType(): NamedTypeNode {
    const start = lexer.token
    const name = parseName()
    return { kind: "NamedType", name, loc: loc(start) }
  }

  function parseSchemaDefinition(): SchemaDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    expectKeyword("schema")
    const directives = parseDirectives(true)
    const operationTypes = many("{", parseOperationTypeDefinition, "}")
    return { kind: "SchemaDefinition", description, directives, operationTypes, loc: loc(start) }
  }

  function parseOperationTypeDefinition(): OperationTypeDefinitionNode {
    const start = lexer.token
    const operation = parseOperationType()
    expect(":")
    const type = parseNamedType()
    return { kind: "OperationTypeDefinition", operation, type, loc: loc(start) }
  }

  function parseScalarTypeDefinition(): ScalarTypeDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    expectKeyword("scalar")
    const name = parseName()
    const directives = parseDirectives(true)
    return { kind: "ScalarTypeDefinition", description, name, directives, loc: loc(start) }
  }

  function parseImplementsInterfaces(): NamedTypeNode[] {
    return optionalKeyword("implements") ? delimitedMany("&", parseNamedType) : []
  }

  function parseFieldsDefinition(): FieldDefinitionNode[] {
    return optionalMany("{", parseFieldDefinition, "}")
  }

  function parseFieldDefinition(): FieldDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    const name = parseName()
    const args = parseArgumentDefs()
    expect(":")
    const type = parseTypeReference()
    const directives = parseDirectives(true)
    return { kind: "FieldDefinition", description, name, arguments: args, type, directives, loc: loc(start) }
  }

  function parseArgumentDefs(): InputValueDefinitionNode[] {
    return optionalMany("(", parseInputValueDef, ")")
  }

  function parseInputValueDef(): InputValueDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    const name = parseName()
    expect(":")
    const type = parseTypeReference()
    const defaultValue = optional("=") ? (parseValueLiteral(true) as ConstValueNode) : undefined
    const directives = parseDirectives(true)
    return { kind: "InputValueDefinition", description, name, type, defaultValue, directives, loc: loc(start) }
  }

  function parseObjectTypeDefinition(): ObjectTypeDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    expectKeyword("type")
    const name = parseName()
    const interfaces = parseImplementsInterfaces()
    const directives = parseDirectives(true)
    const fields = parseFieldsDefinition()
    return { kind: "ObjectTypeDefinition", description, name, interfaces, directives, fields, loc: loc(start) }
  }

  function parseInterfaceTypeDefinition(): InterfaceTypeDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    expectKeyword("interface")
    const name = parseName()
    const interfaces = parseImplementsInterfaces()
    const directives = parseDirectives(true)
    const fields = parseFieldsDefinition()
    return { kind: "InterfaceTypeDefinition", description, name, interfaces, directives, fields, loc: loc(start) }
  }

  function parseUnionMemberTypes(): NamedTypeNode[] {
    return optional("=") ? delimitedMany("|", parseNamedType) : []
  }

  function parseUnionTypeDefinition(): UnionTypeDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    expectKeyword("union")
    const name = parseName()
    const directives = parseDirectives(true)
    const types = parseUnionMemberTypes()
    return { kind: "UnionTypeDefinition", description, name, directives, types, loc: loc(start) }
  }

  function parseEnumValuesDefinition(): EnumValueDefinitionNode[] {
    return optionalMany("{", parseEnumValueDefinition, "}")
  }

  function parseEnumValueDefinition(): EnumValueDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    const nameToken = lexer.token
    if (
      nameToken.kind === "Name" &&
      (nameToken.value === "true" || nameToken.value === "false" || nameToken.value === "null")
    ) {
      fail(`Name "${nameToken.value}" is reserved and cannot be used for an enum value.`)
    }
    const name = parseName()
    const directives = parseDirectives(true)
    return { kind: "EnumValueDefinition", description, name, directives, loc: loc(start) }
  }

  function parseEnumTypeDefinition(): EnumTypeDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    expectKeyword("enum")
    const name = parseName()
    const directives = parseDirectives(true)
    const values = parseEnumValuesDefinition()
    return { kind: "EnumTypeDefinition", description, name, directives, values, loc: loc(start) }
  }

  function parseInputFieldsDefinition(): InputValueDefinitionNode[] {
    return optionalMany("{", parseInputValueDef, "}")
  }

  function parseInputObjectTypeDefinition(): InputObjectTypeDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    expectKeyword("input")
    const name = parseName()
    const directives = parseDirectives(true)
    const fields = parseInputFieldsDefinition()
    return { kind: "InputObjectTypeDefinition", description, name, directives, fields, loc: loc(start) }
  }

  function parseDirectiveLocation(): NameNode {
    const token = lexer.token
    const name = parseName()
    if (!DIRECTIVE_LOCATIONS.has(name.value)) return unexpected(token)
    return name
  }

  function parseDirectiveDefinition(): DirectiveDefinitionNode {
    const start = lexer.token
    const description = parseDescription()
    expectKeyword("directive")
    expect("@")
    const name = parseName()
    const args = parseArgumentDefs()
    const directives = parseDirectives(true)
    const repeatable = optionalKeyword("repeatable")
    expectKeyword("on")
    const locations = delimitedMany("|", parseDirectiveLocation)
    return {
      kind: "DirectiveDefinition",
      description,
      name,
      arguments: args,
      directives,
      repeatable,
      locations,
      loc: loc(start),
    }
  }

  function parseDirectiveExtension(): DirectiveExtensionNode {
    const start = lexer.token
    expectKeyword("extend")
    expectKeyword("directive")
    expect("@")
    const name = parseName()
    const directives = parseDirectives(true)
    if (directives.length === 0) unexpected()
    return { kind: "DirectiveExtension", name, directives, loc: loc(start) }
  }

  function parseTypeSystemExtension(): DefinitionNode {
    const keyword = lexer.lookahead()
    if (keyword.kind === "Name") {
      switch (keyword.value) {
        case "schema":
          return parseSchemaExtension()
        case "scalar":
          return parseScalarTypeExtension()
        case "type":
          return parseObjectTypeExtension()
        case "interface":
          return parseInterfaceTypeExtension()
        case "union":
          return parseUnionTypeExtension()
        case "enum":
          return parseEnumTypeExtension()
        case "input":
          return parseInputObjectTypeExtension()
        case "directive":
          return parseDirectiveExtension()
      }
    }
    return unexpected(keyword)
  }

  function parseSchemaExtension(): SchemaExtensionNode {
    const start = lexer.token
    expectKeyword("extend")
    expectKeyword("schema")
    const directives = parseDirectives(true)
    const operationTypes = optionalMany("{", parseOperationTypeDefinition, "}")
    if (directives.length === 0 && operationTypes.length === 0) unexpected()
    return { kind: "SchemaExtension", directives, operationTypes, loc: loc(start) }
  }

  function parseScalarTypeExtension(): ScalarTypeExtensionNode {
    const start = lexer.token
    expectKeyword("extend")
    expectKeyword("scalar")
    const name = parseName()
    const directives = parseDirectives(true)
    if (directives.length === 0) unexpected()
    return { kind: "ScalarTypeExtension", name, directives, loc: loc(start) }
  }

  function parseObjectTypeExtension(): ObjectTypeExtensionNode {
    const start = lexer.token
    expectKeyword("extend")
    expectKeyword("type")
    const name = parseName()
    const interfaces = parseImplementsInterfaces()
    const directives = parseDirectives(true)
    const fields = parseFieldsDefinition()
    if (interfaces.length === 0 && directives.length === 0 && fields.length === 0) unexpected()
    return { kind: "ObjectTypeExtension", name, interfaces, directives, fields, loc: loc(start) }
  }

  function parseInterfaceTypeExtension(): InterfaceTypeExtensionNode {
    const start = lexer.token
    expectKeyword("extend")
    expectKeyword("interface")
    const name = parseName()
    const interfaces = parseImplementsInterfaces()
    const directives = parseDirectives(true)
    const fields = parseFieldsDefinition()
    if (interfaces.length === 0 && directives.length === 0 && fields.length === 0) unexpected()
    return { kind: "InterfaceTypeExtension", name, interfaces, directives, fields, loc: loc(start) }
  }

  function parseUnionTypeExtension(): UnionTypeExtensionNode {
    const start = lexer.token
    expectKeyword("extend")
    expectKeyword("union")
    const name = parseName()
    const directives = parseDirectives(true)
    const types = parseUnionMemberTypes()
    if (directives.length === 0 && types.length === 0) unexpected()
    return { kind: "UnionTypeExtension", name, directives, types, loc: loc(start) }
  }

  function parseEnumTypeExtension(): EnumTypeExtensionNode {
    const start = lexer.token
    expectKeyword("extend")
    expectKeyword("enum")
    const name = parseName()
    const directives = parseDirectives(true)
    const values = parseEnumValuesDefinition()
    if (directives.length === 0 && values.length === 0) unexpected()
    return { kind: "EnumTypeExtension", name, directives, values, loc: loc(start) }
  }

  function parseInputObjectTypeExtension(): InputObjectTypeExtensionNode {
    const start = lexer.token
    expectKeyword("extend")
    expectKeyword("input")
    const name = parseName()
    const directives = parseDirectives(true)
    const fields = parseInputFieldsDefinition()
    if (directives.length === 0 && fields.length === 0) unexpected()
    return { kind: "InputObjectTypeExtension", name, directives, fields, loc: loc(start) }
  }

  function parseSchemaCoordinate(): SchemaCoordinateNode {
    const start = lexer.token
    if (optional("@")) {
      const name = parseName()
      if (optional("(")) {
        const argumentName = parseName()
        expect(":")
        expect(")")
        return { kind: "DirectiveArgumentCoordinate", name, argumentName, loc: loc(start) }
      }
      return { kind: "DirectiveCoordinate", name, loc: loc(start) }
    }
    const name = parseName()
    if (!optional(".")) return { kind: "TypeCoordinate", name, loc: loc(start) }
    const member = parseName()
    if (optional("(")) {
      const fieldArgumentName = parseName()
      expect(":")
      expect(")")
      return { kind: "ArgumentCoordinate", name, fieldName: member, fieldArgumentName, loc: loc(start) }
    }
    return { kind: "MemberCoordinate", name, memberName: member, loc: loc(start) }
  }

  return {
    parseDocument,
    parseValueLiteral,
    parseTypeReference,
    parseSchemaCoordinate,
    expectEnd: () => {
      expect("<EOF>")
    },
  }
}

export function parse(source: string, options: ParseOptions = {}): DocumentNode {
  return createParser(source, options).parseDocument()
}

export function parseValue(source: string, options: ParseOptions = {}): ValueNode {
  const parser = createParser(source, options)
  const value = parser.parseValueLiteral(false)
  parser.expectEnd()
  return value
}

export function parseType(source: string, options: ParseOptions = {}): TypeNode {
  const parser = createParser(source, options)
  const type = parser.parseTypeReference()
  parser.expectEnd()
  return type
}

export function parseSchemaCoordinate(source: string, options: ParseOptions = {}): SchemaCoordinateNode {
  const parser = createParser(source, options)
  const coordinate = parser.parseSchemaCoordinate()
  parser.expectEnd()
  return coordinate
}
