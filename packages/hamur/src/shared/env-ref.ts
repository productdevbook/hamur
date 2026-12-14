/** One member per `app/env.ts` entry, written by typegen into `.hamur/types/env-names.d.ts`. */
export interface HamurEnv {}

/** The names `env()` takes: those of `app/env.ts` once typegen ran, any string before. */
export type EnvName = [keyof HamurEnv] extends [never] ? string : keyof HamurEnv & string

/** The value an entry reads as: its schema's output, `string` before typegen ran. */
export type EnvValue<N extends string> = N extends keyof HamurEnv ? HamurEnv[N] : string

/** A config value read at server start from the `app/env.ts` entry it names (an env reference). */
export interface EnvRef<T = unknown> {
  readonly "~env": string
  /** Type only: the value the reference resolves to. */
  readonly "~value"?: T
}

/**
 * Names the `app/env.ts` entry a config value is read from at server start. Joined into a string, as in
 * `` `${env("DOCS_URL")}/docs/**` ``, it is written `{env:DOCS_URL}`, which a route rule's `redirect` or `proxy` target may start with.
 */
export function env<const N extends EnvName>(name: N): EnvRef<EnvValue<N>> {
  return Object.freeze(
    Object.defineProperty({ "~env": name }, Symbol.toPrimitive, { value: () => `{env:${name}}`, enumerable: false }),
  )
}

const ENV_TARGET = /^\{env:([A-Za-z_][A-Za-z0-9_]*)\}/

/** Every `{env:NAME}` in a string, as `env()` joined into it writes one. */
export function envMarks(text: string): string[] {
  return [...text.matchAll(/\{env:([^}]*)\}/g)].map((found) => found[1]!)
}

/** The entry a route rule target starts with, as `{env:NAME}`; `undefined` for a target without one. */
export function envTargetName(to: string): string | undefined {
  return ENV_TARGET.exec(to)?.[1]
}

/** Why `value` cannot start a target: it must be an absolute `http:` or `https:` URL without a query or a fragment. */
export function envTargetProblem(value: unknown): string | undefined {
  if (typeof value !== "string") return value === undefined ? "is unset" : "is not a string"
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return "is not an absolute URL"
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return "is not an http or https URL"
  if (url.search || url.hash || /[?#]/.test(value)) return "has a query or a fragment"
  return undefined
}

/**
 * The target with its leading `{env:NAME}` replaced by `read(NAME)` (one `/` between the value and a rest that starts with one);
 * `onProblem` gets the name and the reason when the value is not an absolute `http(s)` URL, and its return is thrown.
 */
export function fillEnvTarget(
  to: string,
  read: (name: string) => unknown,
  onProblem: (name: string, reason: string) => Error,
): string {
  const name = envTargetName(to)
  if (name === undefined) return to
  const value = read(name)
  const problem = envTargetProblem(value)
  if (problem !== undefined) throw onProblem(name, problem)
  const rest = to.slice(name.length + 6)
  return `${rest.startsWith("/") ? (value as string).replace(/\/+$/, "") : (value as string)}${rest}`
}

/** A plain object whose one key is `~env` holding a string: what `env()` returns, also after the build wrote it as JSON. */
export function isEnvRef(value: unknown): value is EnvRef {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return false
  const keys = Object.keys(value)
  return keys.length === 1 && keys[0] === "~env" && typeof (value as EnvRef)["~env"] === "string"
}

/** Every env reference under `value`, with its keys from the top and its path (`runtimeConfig.public.apiBase`, `routeRules["/admin/**"].basicAuth.password`, `modules[1][1].url`). */
export function envRefsOf(
  value: unknown,
  keys: ReadonlyArray<string | number>,
  seen = new WeakSet<object>(),
): Array<{ path: string; keys: ReadonlyArray<string | number>; name: string }> {
  if (isEnvRef(value)) return [{ path: pathOf(keys), keys, name: value["~env"] }]
  if (typeof value !== "object" || value === null || seen.has(value)) return []
  seen.add(value)
  if (Array.isArray(value)) return value.flatMap((item, index) => envRefsOf(item, [...keys, index], seen))
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return []
  return Object.entries(value).flatMap(([key, item]) => envRefsOf(item, [...keys, key], seen))
}

/** Every `{env:NAME}` in a string under `value`, with its keys from the top and its path, as `envRefsOf` gives a reference. */
export function envMarksOf(
  value: unknown,
  keys: ReadonlyArray<string | number>,
  seen = new WeakSet<object>(),
): Array<{ path: string; keys: ReadonlyArray<string | number>; name: string }> {
  if (typeof value === "string") return envMarks(value).map((name) => ({ path: pathOf(keys), keys, name }))
  if (typeof value !== "object" || value === null || seen.has(value)) return []
  seen.add(value)
  if (Array.isArray(value)) return value.flatMap((item, index) => envMarksOf(item, [...keys, index], seen))
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return []
  return Object.entries(value).flatMap(([key, item]) => envMarksOf(item, [...keys, key], seen))
}

/** Whether `keys` lead to a route rule's `redirect` or `proxy` target, the one place a string may hold `{env:NAME}`. */
export function isRuleTarget(keys: ReadonlyArray<string | number>): boolean {
  const last = keys.at(-1)
  return (
    keys[0] === "routeRules" &&
    (last === "proxy" || last === "redirect" || (last === "to" && keys.at(-2) === "redirect"))
  )
}

const pathOf = (keys: ReadonlyArray<string | number>): string =>
  keys.reduce<string>(
    (path, key) =>
      typeof key === "number"
        ? `${path}[${key}]`
        : /^[A-Za-z_$][\w$]*$/.test(key)
          ? path
            ? `${path}.${key}`
            : key
          : `${path}[${JSON.stringify(key)}]`,
    "",
  )
