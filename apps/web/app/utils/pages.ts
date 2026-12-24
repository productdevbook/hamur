import { SECTIONS } from "../../lib/nav-groups.ts"

export interface Row {
  href: string
  title: string
  group: string
}

/** Every page of the menu. */
export const PAGES: Row[] = SECTIONS.flatMap((section) =>
  section.groups.flatMap((group) =>
    Object.entries(group.pages).map(([href, title]) => ({ href, title, group: group.title })),
  ),
)
