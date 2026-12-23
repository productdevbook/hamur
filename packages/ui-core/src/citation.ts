import type { REASONS } from './events'

/** A source of a Citation; an application adds what its cards show (a URL, an excerpt). */
export interface CitationSource {
  id: string
  title: string
}

/** What a marker of the text cites, with the id the app gave the marker. */
export interface CitationReference {
  sources: string | readonly string[]
  id: string
}

/** What each marker of the text cites, in text order: one source id, or several. */
export type CitationReferences = readonly (string | readonly string[] | CitationReference)[]

const readReference = (reference: CitationReferences[number]): Partial<CitationReference> =>
  typeof reference === 'object' && 'sources' in reference ? reference : { sources: reference }

export interface CitationNavigateDetails {
  /** Where the link goes: the source list, a note, or back to a marker in the text. */
  type: 'list' | 'note' | 'back'
  /** The id of the source the link belongs to. */
  source: string
  reason: typeof REASONS.linkPress
  /** The click. `event.preventDefault()` stops the navigation and the focus move. */
  event: Event
  /** The element that takes the focus; `undefined` when it is not in the page. */
  target: HTMLElement | undefined
}

/**
 * The texts of Citation. `{number}`, `{numbers}`, `{title}`, `{index}`, `{count}` and `{letter}` are
 * replaced where they apply.
 */
export interface CitationLabels {
  /** The name of a Trigger with one source. */
  trigger: string
  /** The name of a Trigger with several sources. */
  triggerMany: string
  /** The name of a NoteRef. */
  note: string
  /** The text of Title. */
  title: string
  /** The name of Previous. */
  previous: string
  /** The name of Next. */
  next: string
  /** The text of Status. */
  status: string
  /** The text of ListLink. */
  listLink: string
  /** The name of a BackLink. */
  backLink: string
  /** The name of a BackLink that is one of several. */
  backLinkNth: string
}

export const DEFAULT_CITATION_LABELS: CitationLabels = {
  trigger: 'Source {number}: {title}',
  triggerMany: 'Sources {numbers}',
  note: 'Note {number}',
  title: 'Source {number}',
  previous: 'Previous source',
  next: 'Next source',
  status: '{index} of {count}',
  listLink: 'Show in source list',
  backLink: 'Back to text',
  backLinkNth: 'Back to text, reference {letter}',
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getCitationLabels(labels: Partial<CitationLabels> | undefined): CitationLabels {
  const result = { ...DEFAULT_CITATION_LABELS }
  for (const key of Object.keys(labels ?? {}) as (keyof CitationLabels)[]) {
    const value = labels![key]
    if (value !== undefined) result[key] = value
  }
  return result
}

/** Replaces each `{name}` of the template; an unknown name stays as written. */
export function formatCitationLabel(template: string, values: Record<string, number | string>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match))
}

/** The number of a source: its position in `sources`, from 1. `undefined` for an unknown id. */
export function getCitationNumber(
  sources: readonly CitationSource[],
  id: string,
): number | undefined {
  const index = sources.findIndex((source) => source.id === id)
  return index === -1 ? undefined : index + 1
}

/** The known sources among `ids`, each once, in the order of their numbers. */
export function getCitedSources<Source extends CitationSource>(
  sources: readonly Source[],
  ids: string | readonly string[],
): Source[] {
  const cited = new Set(typeof ids === 'string' ? [ids] : ids)
  return sources.filter((source) => cited.delete(source.id))
}

/**
 * The sources in the order `references` first cite them, for a document whose numbers follow its
 * text; the ones it does not cite come last, in their own order.
 */
export function orderSources<Source extends CitationSource>(
  sources: readonly Source[],
  references: CitationReferences,
): Source[] {
  const byId = new Map(sources.map((source) => [source.id, source]))
  const ordered = new Set<Source>()
  for (const id of references.flatMap((reference) => readReference(reference).sources ?? [])) {
    const source = byId.get(id)
    if (source) ordered.add(source)
  }
  for (const source of sources) ordered.add(source)
  return [...ordered]
}

/** "2", "1, 4", and a run of three or more as "1–3". */
export function formatCitationNumbers(numbers: readonly number[]): string {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b)
  const parts: (number | string)[] = []
  for (let start = 0; start < sorted.length;) {
    let end = start
    while (sorted[end + 1] === sorted[end] + 1) end += 1
    if (end - start >= 2) parts.push(`${sorted[start]}–${sorted[end]}`)
    else parts.push(...sorted.slice(start, end + 1))
    start = end + 1
  }
  return parts.join(', ')
}

/** The letter of the reference at `position`, from 1: a to z, then aa. */
export function getCitationLetter(position: number): string {
  let letters = ''
  for (let rest = position; rest > 0; rest = Math.floor((rest - 1) / 26)) {
    letters = String.fromCharCode(97 + ((rest - 1) % 26)) + letters
  }
  return letters
}

/** The id of the list entry of the source with `number`. */
export const getCitationEntryId = (rootId: string, number: number) => `${rootId}-source-${number}`

/** The id of the marker that is the `occurrence`th, from 1, whose lowest number is `number`. */
export const getCitationReferenceId = (rootId: string, number: number, occurrence: number) =>
  `${rootId}-ref-${number}-${occurrence}`

export interface CitationReferenceIndex {
  /** The ids of the markers that cite each source, in text order. */
  readonly markers: ReadonlyMap<string, readonly string[]>
  /** How many markers have each number as their lowest. */
  readonly counts: ReadonlyMap<number, number>
}

/** The marker ids `references` give, which the server and the client agree on. */
export function getCitationReferenceIndex(
  rootId: string,
  sources: readonly CitationSource[],
  references: CitationReferences,
): CitationReferenceIndex {
  const markers = new Map<string, string[]>()
  const counts = new Map<number, number>()
  for (const reference of references) {
    const own = readReference(reference)
    const cited = getCitedSources(sources, own.sources ?? [])
    if (cited.length === 0) continue
    const number = getCitationNumber(sources, cited[0].id)!
    const occurrence = (counts.get(number) ?? 0) + 1
    counts.set(number, occurrence)
    const id = own.id ?? getCitationReferenceId(rootId, number, occurrence)
    for (const source of cited) {
      const ids = markers.get(source.id)
      if (ids) ids.push(id)
      else markers.set(source.id, [id])
    }
  }
  return { markers, counts }
}

/** The page `step` away from `index`, kept inside the `count` pages: the pager does not wrap. */
export function getCitationPage(index: number, count: number, step: number): number {
  return Math.max(0, Math.min(count - 1, index + step))
}

export function getCitationUnknownSourceWarning(id: string) {
  return (
    `Citation: no source has the id "${id}", so what cites it is shown as text, with no number and ` +
    'nothing to open or follow. Add the source to `sources` of <Citation.Root>, or correct the id.'
  )
}
