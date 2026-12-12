const EXPORT_FROM =
  /^[ \t]*export\s+(?:type\s+)?(\*(?:\s+as\s+[\w$]+)?|\{[^}]*\})\s*from\s*(["'])([^"'\n]*)\2[ \t]*;?[^\S\n]*(?:\n|$)/gm

/** Puts `export * from "<specifier>"` among the door's `export * from "./…"` lines in code-point order; any other line stays where it is. */
export function insertDoorLine(door: string | undefined, specifier: string): string {
  const line = `export * from "${specifier}"`
  if (door === undefined || door === "") return `${line}\n`
  const semicolon = door.trimEnd().endsWith(";") ? ";" : ""
  const lines = [...door.matchAll(EXPORT_FROM)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    star: match[1] === "*" && match[3]!.startsWith("./") ? match[3]! : undefined,
  }))
  const stars = lines.filter((entry) => entry.star !== undefined)
  const after = stars.find((entry) => entry.star! > specifier)
  const at = after ? after.start : ((stars.at(-1) ?? lines.at(-1))?.end ?? door.length)
  const lead = at > 0 && door[at - 1] !== "\n" ? "\n" : ""
  return `${door.slice(0, at)}${lead}${line}${semicolon}\n${door.slice(at)}`
}
