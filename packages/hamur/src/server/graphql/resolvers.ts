import { entriesHandlerOf } from "../../runtime/function.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2382 } from "../../shared/diagnostics/texts/server.ts"
import type { ConstValueNode } from "./ast.ts"
import type { HamurEvent } from "../event.ts"
import type { GraphQLSchema } from "./schema.ts"
import { literalToJSON } from "./literal.ts"

export interface GraphQLContext {}
export interface GraphQLSchemaTypes {}
export interface GraphQLFields {}
export interface GraphQLModels {}
export interface GraphQLScalars {}

export type GraphQLScalarInternal<N extends string> = N extends keyof GraphQLScalars
  ? GraphQLScalars[N] extends { internal: infer T }
    ? T
    : unknown
  : unknown
export type GraphQLScalarExternal<N extends string> = N extends keyof GraphQLScalars
  ? GraphQLScalars[N] extends { external: infer T }
    ? T
    : unknown
  : unknown

type SchemaModel<T> = T extends { __typename?: infer K extends keyof GraphQLModels } ? GraphQLModels[K] : T
export type GraphQLModel<N extends string> = N extends keyof GraphQLModels
  ? GraphQLModels[N]
  : N extends keyof GraphQLSchemaTypes
    ? SchemaModel<GraphQLSchemaTypes[N]>
    : unknown

export interface GraphQLResolveInfo {
  fieldName: string
  coordinate: string
  path: ReadonlyArray<string | number>
  parentType: string
  returnType: string
  operation: { kind: "query" | "mutation" | "subscription"; name?: string }
  variables: Readonly<Record<string, unknown>>
  directives: ReadonlyArray<{ name: string; args: Record<string, unknown> }>
  signal: AbortSignal
}

export type ResolverContext = GraphQLContext & { event: HamurEvent }

export type FieldResolver<Parent = any, Args = any, Result = unknown> = (
  parent: Parent,
  args: Args,
  context: ResolverContext,
  info: GraphQLResolveInfo,
) => Result | Promise<Result>

/** A subscription root field: `subscribe` returns the source stream; `resolve` maps each event, else the event's own field is read. */
type SubscriptionResolver<Parent = any, Args = any, Result = unknown, Key extends PropertyKey = string> =
  | { subscribe: FieldResolver<Parent, Args, AsyncIterable<{ [K in Key]: Result }>>; resolve?: undefined }
  | { subscribe: FieldResolver<Parent, Args, AsyncIterable<any>>; resolve: FieldResolver<any, Args, Result> }

export type ResolveType = (value: any, context: ResolverContext, info: GraphQLResolveInfo) => string | Promise<string>

export interface GraphQLScalar<Internal = unknown, External = unknown> {
  readonly __hamurScalar: true
  serialize(value: Internal): External
  parseValue(value: unknown): Internal
  parseLiteral(node: ConstValueNode): Internal
}

export interface GraphQLContextFactory<T extends object = object> {
  (event: HamurEvent): T | Promise<T>
  readonly __hamurGraphQLContext?: true
}

type UntypedResolvers = Record<
  string,
  | Record<string, FieldResolver<any, any, any> | SubscriptionResolver>
  | { __resolveType: ResolveType }
  | GraphQLScalar<any, any>
>

type TypeResolvers<T> = {
  [F in keyof T]?: F extends "__resolveType"
    ? T[F] extends { parent: infer P; result: infer R }
      ? (value: P, context: ResolverContext, info: GraphQLResolveInfo) => R | Promise<R>
      : never
    : T[F] extends { parent: infer P; args: infer A; result: infer R; subscription: true }
      ? SubscriptionResolver<P, A, R, F>
      : T[F] extends { parent: infer P; args: infer A; result: infer R }
        ? FieldResolver<P, A, R>
        : never
}

type TypedResolvers = {
  [N in keyof GraphQLFields]?: GraphQLFields[N] extends GraphQLScalar<any, any>
    ? GraphQLFields[N]
    : TypeResolvers<GraphQLFields[N]>
}

export type GraphQLResolvers = [keyof GraphQLFields] extends [never] ? UntypedResolvers : TypedResolvers

export function defineResolvers(resolvers: GraphQLResolvers): GraphQLResolvers {
  return resolvers
}

export const defaultLiteralParsers = new WeakSet<GraphQLScalar["parseLiteral"]>()

export function defineScalar<Internal, External>(scalar: {
  serialize(value: Internal): External
  parseValue(value: unknown): Internal
  parseLiteral?(node: ConstValueNode): Internal
}): GraphQLScalar<Internal, External> {
  const parseLiteral = scalar.parseLiteral ?? ((node: ConstValueNode) => scalar.parseValue(literalToJSON(node)))
  if (!scalar.parseLiteral) defaultLiteralParsers.add(parseLiteral)
  return {
    __hamurScalar: true,
    serialize: scalar.serialize,
    parseValue: scalar.parseValue,
    parseLiteral,
  }
}

export function defineGraphQLContext<T extends object>(
  factory: (event: HamurEvent) => T | Promise<T>,
): GraphQLContextFactory<T> {
  return factory
}

export interface GraphQLResolverModules {
  resolvers: Array<{ file: string; load: () => Promise<{ default?: unknown }> }>
  context?: () => Promise<{ default?: unknown }>
}

export interface LoadedResolvers {
  fields: Map<string, FieldResolver>
  /** The `subscribe` of every subscription root field, by coordinate; its `resolve` is in `fields`. */
  subscribers?: Map<string, FieldResolver>
  abstract: Map<string, ResolveType>
  scalars: Map<string, GraphQLScalar>
  context?: GraphQLContextFactory
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
/**
 * `loadSubscriber` of `subscribe.ts`: takes a subscription root field's `{ subscribe, resolve? }` and returns the
 * resolver of its events, or pushes a problem and returns `undefined`. Passed only for a schema with a subscription
 * root, so a build without one carries none of it.
 */
export type SubscriptionLoader = (
  loaded: LoadedResolvers,
  coordinate: string,
  value: unknown,
  file: string,
  problems: string[],
) => FieldResolver | undefined

const isScalar = (value: unknown): value is GraphQLScalar =>
  isObject(value) && (value as { __hamurScalar?: boolean }).__hamurScalar === true

/** Merges the resolver files in order and checks them against the schema; every problem is listed in one error. */
export async function loadResolvers(
  modules: GraphQLResolverModules,
  schema: GraphQLSchema,
  subscriber?: SubscriptionLoader,
): Promise<LoadedResolvers> {
  const loaded: LoadedResolvers = { fields: new Map(), abstract: new Map(), scalars: new Map() }
  const origin = new Map<string, string>()
  const problems: string[] = []

  const claim = (key: string, file: string): boolean => {
    const earlier = origin.get(key)
    if (earlier !== undefined) {
      problems.push(`${key} is defined in both ${earlier} and ${file}`)
      return false
    }
    origin.set(key, file)
    return true
  }

  for (const { file, load } of modules.resolvers) {
    const exported = (await load()).default
    if (!isObject(exported)) {
      problems.push(`${file}: the default export is not an object; wrap it in defineResolvers()`)
      continue
    }
    for (const [name, entry] of Object.entries(exported)) {
      const type = schema.getType(name)
      if (!type) {
        problems.push(`${file}: "${name}" is not a type of the schema`)
        continue
      }
      if (type.kind === "scalar") {
        if (type.builtIn) problems.push(`${file}: "${name}" is a built-in scalar and cannot be redefined`)
        else if (!isScalar(entry)) problems.push(`${file}: "${name}" is a scalar; define it with defineScalar()`)
        else if (claim(name, file)) loaded.scalars.set(name, entry)
        continue
      }
      if (type.kind === "enum" || type.kind === "input") {
        problems.push(
          `${file}: "${name}" is ${type.kind === "enum" ? "an enum" : "an input object"} and has no resolvers`,
        )
        continue
      }
      if (!isObject(entry) || isScalar(entry)) {
        problems.push(`${file}: "${name}" must be an object of resolvers`)
        continue
      }
      for (let [key, resolver] of Object.entries(entry)) {
        const handler = [resolver, ...(isObject(resolver) ? [resolver.subscribe, resolver.resolve] : [])]
          .map((value) => (typeof value === "function" ? entriesHandlerOf(value) : undefined))
          .find((found) => found)
        if (handler) {
          problems.push(
            `${file}: "${name}.${key}" is ${handler.name}, the entries of ${handler.path}, which only the build calls; write a second handler for it`,
          )
          continue
        }
        if (
          type === schema.roots.subscription &&
          !(resolver = subscriber?.(loaded, `${name}.${key}`, resolver, file, problems))
        )
          continue
        if (typeof resolver !== "function") {
          problems.push(`${file}: "${name}.${key}" is not a function`)
        } else if (type.kind === "object") {
          if (key === "__resolveType") problems.push(`${file}: "${name}" is an object type and has no __resolveType`)
          else if (!type.fields.has(key)) problems.push(`${file}: "${name}.${key}" is not a field of the schema`)
          else if (claim(`${name}.${key}`, file)) loaded.fields.set(`${name}.${key}`, resolver as FieldResolver)
        } else if (key !== "__resolveType") {
          problems.push(
            `${file}: "${name}" is ${type.kind === "union" ? "a union" : "an interface"}; only __resolveType is allowed, not "${key}"`,
          )
        } else if (claim(`${name}.__resolveType`, file)) {
          loaded.abstract.set(name, resolver as ResolveType)
        }
      }
    }
  }

  for (const root of [schema.roots.query, schema.roots.mutation, schema.roots.subscription]) {
    if (!root) continue
    for (const field of root.fields.keys()) {
      if (!loaded.fields.has(`${root.name}.${field}`))
        problems.push(`The root field ${root.name}.${field} has no resolver`)
    }
  }

  if (modules.context) {
    const factory = (await modules.context()).default
    if (typeof factory !== "function")
      problems.push(
        "server/graphql/context.ts: the default export is not a function; wrap it in defineGraphQLContext()",
      )
    else loaded.context = factory as GraphQLContextFactory
  }

  if (problems.length > 0)
    throw new DiagnosticError(HAMUR_E2382, { problems: problems.map((problem) => `  ${problem}`).join("\n") })
  return loaded
}
