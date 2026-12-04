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

/** Names the `app/env.ts` entry a config value is read from at server start. */
export function env<const N extends EnvName>(name: N): EnvRef<EnvValue<N>> {
  return Object.freeze({ "~env": name })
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
