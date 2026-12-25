const SPECIAL = /[.+^${}()|[\]\\/*?]/g
const literal = (text: string) => text.replace(SPECIAL, "\\$&")

/** The text of a brace group split at its unescaped commas; each part keeps its backslashes for `translate`. */
function alternatives(group: string): string[] {
  const parts = [""]
  for (let i = 0; i < group.length; i++) {
    if (group[i] === ",") parts.push("")
    else parts[parts.length - 1] += group[i] === "\\" ? group[i]! + (group[++i] ?? "") : group[i]
  }
  return parts
}

function translate(pattern: string): string {
  let out = ""
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i]!
    if (char === "\\" && i + 1 < pattern.length) out += literal(pattern[++i]!)
    else if (char === "*" && pattern[i + 1] === "*") {
      while (pattern[i + 1] === "*") i++
      if (pattern[i + 1] === "/") {
        i++
        out += "(?:[^]*/)?"
      } else out += "[^]*"
    } else if (char === "*") out += "[^/]*"
    else if (char === "?") out += "[^/]"
    else if (char === "{") {
      const end = pattern.indexOf("}", i)
      if (end === -1) out += "\\{"
      else {
        out += `(?:${alternatives(pattern.slice(i + 1, end))
          .map(translate)
          .join("|")})`
        i = end
      }
    } else out += literal(char)
  }
  return out
}

/**
 * The matcher of an `fs` `ignore` pattern, the same on every runtime. `*` is any run of characters but the separator, `?` one such
 * character, `**` any run including the separator, and a `**` followed by the separator may also match nothing, so `**` + `/*.bak`
 * matches `x.bak`. `{a,b}` is one of its comma-separated alternatives (no nesting) and a backslash takes the next character literally.
 * Nothing else is special: `!`, `[` and `]` are ordinary characters. A segment starting with `.` is matched like any other, and the match
 * is case-sensitive.
 */
export function globMatcher(pattern: string): (name: string) => boolean {
  const regex = new RegExp(`^${translate(pattern)}$`)
  return (name) => regex.test(name)
}
