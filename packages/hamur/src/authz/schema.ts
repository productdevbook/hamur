import { CedarSyntaxError, deepFreeze, describe, lex, type Loc, type Token } from "./lexer.ts"
import { createStream, parseAnnotations, type Annotation, type TokenStream } from "./parse.ts"

export interface Named {
  readonly name: string
  readonly loc: Loc
}

export type SchemaType =
  | { readonly kind: "name"; readonly name: string; readonly loc: Loc }
  | { readonly kind: "set"; readonly element: SchemaType; readonly loc: Loc }
  | RecordType

export interface RecordType {
  readonly kind: "record"
  readonly attributes: readonly AttributeDecl[]
  readonly loc: Loc
}

export interface AttributeDecl {
  readonly annotations: readonly Annotation[]
  readonly name: string
  readonly required: boolean
  readonly type: SchemaType
  readonly loc: Loc
}

export interface EntityDecl {
  readonly kind: "entity"
  readonly annotations: readonly Annotation[]
  readonly external: boolean
  readonly names: readonly Named[]
  readonly parents: readonly Named[]
  readonly shape: RecordType | null
  readonly tags: SchemaType | null
  readonly enum: readonly string[] | null
  readonly loc: Loc
}

export interface ActionRef {
  readonly type: string | null
  readonly id: string
  readonly loc: Loc
}

export interface AppliesTo {
  readonly principal: readonly Named[] | null
  readonly resource: readonly Named[] | null
  readonly context: SchemaType | null
  readonly loc: Loc
}

export interface ActionDecl {
  readonly kind: "action"
  readonly annotations: readonly Annotation[]
  readonly external: boolean
  readonly names: readonly Named[]
  readonly parents: readonly ActionRef[]
  readonly appliesTo: AppliesTo | null
  readonly loc: Loc
}

export interface TypeDecl {
  readonly kind: "type"
  readonly annotations: readonly Annotation[]
  readonly name: string
  readonly type: SchemaType
  readonly loc: Loc
}

export type Declaration = EntityDecl | ActionDecl | TypeDecl

export interface Namespace {
  readonly annotations: readonly Annotation[]
  readonly name: string
  readonly declarations: readonly Declaration[]
  readonly loc: Loc
}

export interface Schema {
  readonly declarations: readonly Declaration[]
  readonly namespaces: readonly Namespace[]
}

export const TYPE_RESERVED: ReadonlySet<string> = new Set([
  "Bool",
  "Boolean",
  "Entity",
  "Extension",
  "Long",
  "Record",
  "Set",
  "String",
])

export function parseSchema(source: string, file: string): Schema {
  const stream = createStream(lex(source, file, "schema"))
  const declarations: Declaration[] = []
  const namespaces: Namespace[] = []
  while (stream.peek().kind !== "eof") {
    const annotations = parseAnnotations(stream)
    if (stream.at("namespace")) namespaces.push(namespace(stream, annotations))
    else declarations.push(declaration(stream, annotations, `"entity", "action", "type" or "namespace"`))
  }
  return deepFreeze({ declarations, namespaces })
}

function namespace(stream: TokenStream, annotations: Annotation[]): Namespace {
  const keyword = stream.next()
  const name = stream.path(`after "namespace"`)
  stream.expect("{", `after the namespace name`)
  const declarations: Declaration[] = []
  while (!stream.at("}")) {
    if (stream.peek().kind === "eof") stream.expect("}", `to close namespace ${name}`)
    declarations.push(declaration(stream, parseAnnotations(stream), `"entity", "action", "type" or "}"`))
  }
  stream.next()
  return { annotations, name, declarations, loc: (annotations[0] ?? keyword).loc }
}

function declaration(stream: TokenStream, annotations: Annotation[], expected: string): Declaration {
  const start = stream.peek()
  const loc = (annotations[0] ?? start).loc
  const external = stream.at("external")
  if (external) {
    stream.next()
    if (!stream.at("entity") && !stream.at("action"))
      stream.fail(stream.peek(), `expected "entity" or "action" after "external", found ${describe(stream.peek())}`)
  }
  if (stream.at("entity")) return entity(stream, annotations, external, loc)
  if (stream.at("action")) return action(stream, annotations, external, loc)
  if (stream.at("type")) return typeDecl(stream, annotations, loc)
  return stream.fail(start, `expected ${expected}, found ${describe(start)}`)
}

function separated<T>(stream: TokenStream, item: () => T): T[] {
  const items = [item()]
  while (stream.at(",")) {
    stream.next()
    items.push(item())
  }
  return items
}

function named(token: Token): Named {
  return { name: token.text, loc: token.loc }
}

function entityTypes(stream: TokenStream, context: string): Named[] {
  const path = (): Named => {
    const { loc } = stream.peek()
    return { name: stream.path(context), loc }
  }
  if (!stream.at("[")) return [path()]
  stream.next()
  if (stream.at("]")) {
    stream.next()
    return []
  }
  const types = separated(stream, path)
  stream.expect("]", "to close the list of entity types")
  return types
}

function entity(stream: TokenStream, annotations: Annotation[], external: boolean, loc: Loc): EntityDecl {
  stream.next()
  const names = separated(stream, () => named(stream.name(`after "entity"`)))
  const declared = { kind: "entity", annotations, external, names, loc } as const
  if (!external && stream.at("enum")) {
    stream.next()
    stream.expect("[", `after "enum"`)
    const choices = separated(stream, () => stream.string("as an enum choice"))
    stream.expect("]", "to close the enum choices")
    stream.expect(";", "after the entity declaration")
    return { ...declared, parents: [], shape: null, tags: null, enum: choices }
  }
  let parents: Named[] = []
  if (stream.at("in")) {
    stream.next()
    parents = entityTypes(stream, `after "in"`)
  }
  if (external) {
    stream.expect(";", "after the external entity declaration")
    return { ...declared, parents, shape: null, tags: null, enum: null }
  }
  let shape: RecordType | null = null
  if (stream.at("=")) {
    stream.next()
    if (!stream.at("{"))
      stream.fail(stream.peek(), `expected a record type after "=", found ${describe(stream.peek())}`)
  }
  if (stream.at("{")) shape = recordType(stream)
  let tags: SchemaType | null = null
  if (stream.at("tags")) {
    stream.next()
    tags = type(stream)
  }
  if (!stream.at(";"))
    stream.fail(stream.peek(), `expected ";" after the entity declaration, found ${describe(stream.peek())}`)
  stream.next()
  return { ...declared, parents, shape, tags, enum: null }
}

function actionName(stream: TokenStream): Named {
  const token = stream.peek()
  if (token.kind === "string") return { name: stream.string(""), loc: token.loc }
  return named(stream.name(`for an action`))
}

function actionRef(stream: TokenStream): ActionRef {
  const token = stream.peek()
  if (token.kind === "string") return { type: null, id: stream.string(""), loc: token.loc }
  const path = stream.path("for a parent action")
  if (!path.includes("::") && !stream.at("::")) return { type: null, id: path, loc: token.loc }
  stream.expect("::", `and an action id after "${path}"`)
  return { type: path, id: stream.string(`as the id of a ${path}`), loc: token.loc }
}

function action(stream: TokenStream, annotations: Annotation[], external: boolean, loc: Loc): ActionDecl {
  stream.next()
  const names = separated(stream, () => actionName(stream))
  let parents: ActionRef[] = []
  if (stream.at("in")) {
    stream.next()
    if (stream.at("[")) {
      stream.next()
      parents = separated(stream, () => actionRef(stream))
      stream.expect("]", "to close the parent actions")
    } else parents = [actionRef(stream)]
  }
  let appliesTo: AppliesTo | null = null
  if (!external && stream.at("appliesTo")) appliesTo = applies(stream)
  if (!stream.at(";"))
    stream.fail(stream.peek(), `expected ";" after the action declaration, found ${describe(stream.peek())}`)
  stream.next()
  return { kind: "action", annotations, external, names, parents, appliesTo, loc }
}

function applies(stream: TokenStream): AppliesTo {
  const { loc } = stream.next()
  stream.expect("{", `after "appliesTo"`)
  const found: { principal: Named[] | null; resource: Named[] | null; context: SchemaType | null } = {
    principal: null,
    resource: null,
    context: null,
  }
  do {
    const key = stream.peek()
    if (key.kind !== "ident" || !(key.text === "principal" || key.text === "resource" || key.text === "context"))
      stream.fail(key, `expected "principal", "resource" or "context", found ${describe(key)}`)
    const name = key.text as keyof typeof found
    if (found[name] !== null) stream.fail(key, `appliesTo gives ${name} twice`)
    stream.next()
    stream.expect(":", `after "${name}"`)
    if (name === "context") {
      const context = type(stream)
      if (context.kind === "set") throw new CedarSyntaxError(context.loc, "the context is a record type or a type name")
      found.context = context
    } else found[name] = entityTypes(stream, `as a ${name} type`)
    if (!stream.at(",")) break
    stream.next()
  } while (!stream.at("}"))
  stream.expect("}", `to close "appliesTo"`)
  return { ...found, loc }
}

function typeDecl(stream: TokenStream, annotations: Annotation[], loc: Loc): TypeDecl {
  stream.next()
  const token = stream.name(`after "type"`)
  if (TYPE_RESERVED.has(token.text))
    stream.fail(token, `"${token.text}" cannot name a common type; ${[...TYPE_RESERVED].join(", ")} are reserved`)
  stream.expect("=", `after the type name`)
  const declared = type(stream)
  stream.expect(";", "after the type declaration")
  return { kind: "type", annotations, name: token.text, type: declared, loc }
}

function type(stream: TokenStream): SchemaType {
  const token = stream.peek()
  if (stream.at("{")) return recordType(stream)
  if (stream.at("Set") && stream.peek(1).text === "<") {
    stream.next()
    stream.next()
    const element = type(stream)
    stream.expect(">", "to close Set<")
    return { kind: "set", element, loc: token.loc }
  }
  if (token.kind !== "ident") stream.fail(token, `expected a type, found ${describe(token)}`)
  if (token.text === "__cedar" && stream.peek(1).text === "::") {
    stream.next()
    stream.next()
    return { kind: "name", name: `__cedar::${stream.path(`after "__cedar::"`)}`, loc: token.loc }
  }
  return { kind: "name", name: stream.path("as a type"), loc: token.loc }
}

function recordType(stream: TokenStream): RecordType {
  const open = stream.next()
  const attributes: AttributeDecl[] = []
  while (!stream.at("}")) {
    const annotations = parseAnnotations(stream)
    const token = stream.peek()
    const name = token.kind === "string" ? stream.string("") : stream.name("for an attribute").text
    if (attributes.some((attribute) => attribute.name === name))
      stream.fail(token, `attribute ${JSON.stringify(name)} is declared twice`)
    let required = true
    if (stream.at("?")) {
      stream.next()
      required = false
    }
    stream.expect(":", `after the attribute name`)
    attributes.push({ annotations, name, required, type: type(stream), loc: (annotations[0] ?? token).loc })
    if (!stream.at(",")) break
    stream.next()
  }
  stream.expect("}", "to close the record type")
  return { kind: "record", attributes, loc: open.loc }
}
