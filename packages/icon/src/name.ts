/** A prefix and a name of an icon. */
export const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

export interface IconName {
  prefix: string
  name: string
}

function pair(text: string): IconName | undefined {
  const at = text.indexOf(":")
  if (at === -1) return undefined
  const prefix = text.slice(0, at)
  const name = text.slice(at + 1)
  return NAME_PATTERN.test(prefix) && NAME_PATTERN.test(name) ? { prefix, name } : undefined
}

/**
 * `prefix:name`, or the class form `<selectorPrefix>prefix:name` and `<selectorPrefix>prefix-name`; the last is read against
 * the prefixes the build knows, the longest that leaves a name winning. Shared by the server, the browser and the scanner.
 */
export function normalizeName(input: string, prefixes: readonly string[], selectorPrefix = "i-"): IconName | undefined {
  if (selectorPrefix !== "" && input.startsWith(selectorPrefix)) {
    const rest = input.slice(selectorPrefix.length)
    if (rest.includes(":")) {
      const found = pair(rest)
      if (found) return found
    } else {
      for (const prefix of [...prefixes].sort((a, b) => b.length - a.length)) {
        const name = rest.slice(prefix.length + 1)
        if (rest.startsWith(`${prefix}-`) && NAME_PATTERN.test(name)) return { prefix, name }
      }
    }
  }
  return pair(input)
}

/** The most icons one request may ask for. */
export const MAX_ICONS = 100
