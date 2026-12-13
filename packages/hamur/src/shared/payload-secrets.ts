import { diagnostic } from "./diagnostic-link.ts"
import { HAMUR_W2011 } from "./diagnostics/server/HAMUR_W2011.ts"

const MIN_LENGTH = 8
const cache = new WeakMap<object, Array<{ key: string; value: string; escaped: string }>>()

function collect(
  value: unknown,
  key: string,
  publicValues: Set<string>,
  out: Array<{ key: string; value: string; escaped: string }>,
): void {
  if (typeof value === "string") {
    if (value.length >= MIN_LENGTH && !publicValues.has(value))
      out.push({ key, value, escaped: JSON.stringify(value).slice(1, -1) })
  } else if (typeof value === "object" && value !== null) {
    for (const [name, child] of Object.entries(value)) collect(child, `${key}.${name}`, publicValues, out)
  }
}

function strings(value: unknown, into: Set<string>): Set<string> {
  if (typeof value === "string") into.add(value)
  else if (typeof value === "object" && value !== null) for (const child of Object.values(value)) strings(child, into)
  return into
}

/** The string values of 8 or more characters under the private keys of the runtime config, each with its dotted key; a value the public part holds too is not private. */
function privateValues(config: Record<string, unknown>) {
  let found = cache.get(config)
  if (!found) {
    found = []
    const publicValues = strings(config.public, new Set())
    for (const [name, value] of Object.entries(config))
      if (name !== "public") collect(value, `runtimeConfig.${name}`, publicValues, found)
    cache.set(config, found)
  }
  return found
}

/**
 * In dev, `check(path, text, config)` reports through `warn` each private runtime config value that the serialized payload
 * `text` contains, once per page and key. A caller that is not in dev never calls it, so a build and a production server pay nothing.
 */
export function createPayloadSecretCheck(
  warn: (message: string) => void,
): (path: string, text: string, config: Record<string, unknown>) => void {
  const reported = new Set<string>()
  return (path, text, config) => {
    for (const { key, value, escaped } of privateValues(config)) {
      const id = `${path}\0${key}`
      if (reported.has(id) || !(text.includes(value) || text.includes(escaped))) continue
      reported.add(id)
      warn(diagnostic(HAMUR_W2011, { path, key }))
    }
  }
}
