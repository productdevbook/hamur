import { toRaw, unref } from "vue"

/** The state of a link or a redirect as plain data: refs and reactive proxies, at any depth, read to the objects they wrap, which `structuredClone` accepts. */
export function plainState<T>(value: T): T {
  const raw: unknown = toRaw(unref(value))
  if (Array.isArray(raw)) return raw.map(plainState) as T
  if (typeof raw === "object" && raw !== null && Object.getPrototypeOf(raw) === Object.prototype)
    return Object.fromEntries(Object.entries(raw).map(([key, item]) => [key, plainState(item)])) as T
  return raw as T
}
