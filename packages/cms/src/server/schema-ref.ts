const anchored = (value: unknown, name: string): unknown => {
  if (typeof value !== "object" || value === null) return undefined
  if ((value as Record<string, unknown>).$anchor === name) return value
  for (const child of Object.values(value)) {
    const found = anchored(child, name)
    if (found !== undefined) return found
  }
  return undefined
}

/** The schema a local `$ref` of `root` names, by its JSON Pointer or its `$anchor`. */
export const referred = (root: unknown, ref: string): unknown =>
  ref === "#" || ref.startsWith("#/")
    ? ref
        .split("/")
        .slice(1)
        .map((part) => decodeURIComponent(part).replaceAll("~1", "/").replaceAll("~0", "~"))
        .reduce<unknown>((at, part) => (at as Record<string, unknown> | null | undefined)?.[part], root)
    : anchored(root, decodeURIComponent(ref.slice(1)))
