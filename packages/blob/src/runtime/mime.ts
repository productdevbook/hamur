const TOKEN = "[!#$%&'*+.^_`|~0-9A-Za-z-]+"
const QUOTED = '"(?:[\\x20\\x21\\x23-\\x2b\\x2d-\\x5b\\x5d-\\x7e]|\\\\[\\x20-\\x7e])*"'
const PARAM = `[ \\t]*;[ \\t]*(${TOKEN})=(${TOKEN}|${QUOTED})`
const TYPE = new RegExp(`^[ \\t]*(${TOKEN})/(${TOKEN})((?:${PARAM})*)[ \\t]*$`)
const PARAMS = new RegExp(PARAM, "g")

/**
 * One `type/subtype` with optional `; name=value` parameters, in canonical form (type, subtype and parameter names in
 * lowercase), or undefined. A comma is refused anywhere, quoted or not: a browser reading `image/png, text/html` keeps the
 * last type, so a list would pass a check on its first.
 */
export function parseContentType(value: string): string | undefined {
  if (value.includes(",")) return undefined
  const match = TYPE.exec(value)
  if (!match) return undefined
  const params = [...match[3]!.matchAll(PARAMS)].map(([, name, param]) => `; ${name!.toLowerCase()}=${param}`).join("")
  return `${match[1]!.toLowerCase()}/${match[2]!.toLowerCase()}${params}`
}
