export const GUIDE = "Guide"
export const ORDER_PREFIX = /^\d+\./

/** Folders of `content/` the sidebar has no group for. */
export const OFF_SIDEBAR = new Set(["errors"])

export const humanize = (stem: string) =>
  stem
    .split("/")
    .at(-1)!
    .replace(ORDER_PREFIX, "")
    .replace(/-/g, " ")
    .replace(/^./, (char) => char.toUpperCase())

export interface LlmsSection {
  title: string
  collection: "docs"
  where: { field: "stem"; operator: "LIKE" | "NOT LIKE"; value: string }
}

/** The groups of the sidebar as sections of `llms.txt`: the pages at the top level, then each folder; `stems` are the sort keys of `docsEntries`. */
export function navigationSections(stems: readonly string[]): LlmsSection[] {
  const folders: string[] = []
  for (const stem of stems) {
    const [top] = stem.split("/")
    if (stem.includes("/") && !OFF_SIDEBAR.has(top!.replace(ORDER_PREFIX, "")) && !folders.includes(top!))
      folders.push(top!)
  }
  return [
    { title: GUIDE, collection: "docs", where: { field: "stem", operator: "NOT LIKE", value: "%/%" } },
    ...folders.map((folder): LlmsSection => ({
      title: humanize(folder),
      collection: "docs",
      where: { field: "stem", operator: "LIKE", value: `${folder}/%` },
    })),
  ]
}
