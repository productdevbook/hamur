import type { RenderTree, RouteMatch } from "./types.ts"

const rendered = new Set<string>()

/** Dev only: an adapter's unnamed `Outlet` calls it with the id of the entry it sits in, under `import.meta.dev`. */
export function noteOutlet(entry: string | null | undefined): void {
  if (entry) rendered.add(entry)
}

/** The pairs of `tree` where a matched parent route has a matched child route right below it and no `Outlet` of the parent rendered; a parent whose outlet keeps pages alive is not judged. */
export function missingOutlets(
  tree: Pick<RenderTree, "components" | "kept">,
  route: { matched: ReadonlyArray<Pick<RouteMatch, "name">> },
): Array<{ parent: string; child: string }> {
  if (tree.kept) return []
  const names = new Set(route.matched.map((match) => match.name))
  const entries = tree.components.filter((entry) => !entry.id.startsWith("template:"))
  const missing: Array<{ parent: string; child: string }> = []
  for (let at = 0; at < entries.length - 1; at++) {
    const parent = entries[at]!
    const child = entries[at + 1]!
    if (parent.kept === undefined && names.has(parent.id) && names.has(child.id) && !rendered.has(parent.id))
      missing.push({ parent: parent.id, child: child.id })
  }
  return missing
}
