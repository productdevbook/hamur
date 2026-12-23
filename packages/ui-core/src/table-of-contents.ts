/**
 * The pure decisions of TableOfContents: the defaults, the texts, the section a link points to and
 * the development warnings. Which section is current is `active-section.ts`. Nothing here reads
 * the DOM.
 */

export const TABLE_OF_CONTENTS_DEFAULTS = {
  value: null as string | null,
  focusTarget: true,
}

export interface TableOfContentsLabels {
  /** The name of the landmark. */
  root: string
}

export const DEFAULT_TABLE_OF_CONTENTS_LABELS: TableOfContentsLabels = {
  root: 'On this page',
}

export function getTableOfContentsLabels(
  labels: Partial<TableOfContentsLabels> | undefined,
): TableOfContentsLabels {
  return { root: labels?.root ?? DEFAULT_TABLE_OF_CONTENTS_LABELS.root }
}

/** The `id` a link's `href` points to: its fragment, decoded; `null` without one. */
export function getTableOfContentsValue(href: string | null | undefined): string | null {
  const start = href?.indexOf('#') ?? -1
  const fragment = start < 0 ? '' : href!.slice(start + 1)
  if (!fragment) return null
  try {
    return decodeURIComponent(fragment)
  } catch {
    return fragment
  }
}

export function getTableOfContentsTargetWarning(id: string) {
  return (
    `TableOfContents: no element has the id "${id}" a Link points to, so the Link is never current ` +
    `and goes nowhere. Give the section's heading \`id="${id}"\`, or remove the Link.`
  )
}

export function getTableOfContentsDuplicateWarning(id: string) {
  return (
    `TableOfContents: two Links point to "${id}", so both are announced as the current location. ` +
    'Render one Link for a section.'
  )
}
