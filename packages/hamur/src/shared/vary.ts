/** `add` appended to a `Vary` value, each name once, and nothing after `*`. */
export function varyWith(existing: string | null, add: string[]): string {
  const names = (existing ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
  if (names.includes("*")) return names.join(", ")
  for (const name of add) if (!names.some((have) => have.toLowerCase() === name)) names.push(name)
  return names.join(", ")
}
