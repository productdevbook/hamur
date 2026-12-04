const RESERVED = ["local", "localhost", "arpa", "internal", "invalid", "onion", "alt", "example"]
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

/** Why a fetch of a host that came from input is refused before DNS, or `undefined`. */
export function hostProblem(host: string): string | undefined {
  if (host.length > 253) return "longer than 253 characters"
  const labels = host.split(".")
  if (labels.length < 2) return "fewer than two labels"
  if (!labels.every((label) => LABEL.test(label)))
    return "a label is not 1 to 63 of a-z, 0-9 and - without a - at either end"
  const last = labels.at(-1)!
  if (/^[0-9]/.test(last)) return "the last label starts with a digit"
  if (RESERVED.includes(last)) return `.${last} is reserved`
  return undefined
}

/** `hostProblem` for a whole URL: `https:` on the default port, no credentials, no IP literal. */
export function urlProblem(url: string): string | undefined {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return "not a URL"
  }
  if (parsed.protocol !== "https:") return `${parsed.protocol} is not https:`
  if (parsed.port !== "") return "a port is given"
  if (parsed.username !== "" || parsed.password !== "") return "credentials are given"
  if (parsed.hostname.startsWith("[")) return "the host is an IP literal"
  const problem = hostProblem(parsed.hostname)
  return problem === undefined ? undefined : `host ${parsed.hostname}: ${problem}`
}
