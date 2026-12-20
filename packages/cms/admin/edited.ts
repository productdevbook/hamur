import type { MdRoot } from "hamur/markdown"
import { CrdtDocument, type CrdtDraft, type CrdtOp, type CrdtStep, type CrdtVersion } from "hamur/markdown/internal"
import { documentFrom } from "../src/shared-body.ts"
import type { Caret, Peer } from "./together.ts"

/** The body an editor shows and changes. */
export interface EditedBody {
  /** It is read alone and changed with `edit`. */
  readonly document: CrdtDocument
  /** The tab, as the others are told of it. */
  readonly tab: string
  /** The others who type in it. */
  readonly peers: readonly Peer[]
  /** Changes the body, or the body as it was at `version`. The step given back is for `undo`. */
  edit(run: (draft: CrdtDraft) => void, version?: CrdtVersion): CrdtStep
  /** Takes back what is left of one's own `step`. */
  undo(step: CrdtStep): CrdtStep
  /** The caret is at a place in the text of a block, in the form of one, or in none. */
  caret(place: Caret | undefined): void
}

/** A body nobody else types in: a field of rich text, or the body of an entry without a document on the server. */
export function ownBody(value: MdRoot | undefined): EditedBody {
  const document = new CrdtDocument("own.own00000.0")
  document.apply(documentFrom(value ?? ["root", {}]))
  return {
    document,
    tab: "own",
    peers: [],
    edit: (run, version) => document.edit(run, version).step,
    undo: (step) => document.undo(step).step,
    caret: () => {},
  }
}

/** Whether a step changed something, so there is something to take back. */
export const isStep = ({ writes, units, starts }: CrdtStep): boolean =>
  writes.length > 0 || units.length > 0 || starts.length > 0

/** Two steps as one. */
export const bothSteps = (a: CrdtStep, b: CrdtStep): CrdtStep => ({
  writes: [...a.writes, ...b.writes],
  units: [...a.units, ...b.units],
  starts: [...a.starts, ...b.starts],
})

/** Whether `version` is how far `document` is. */
export function isNow(document: CrdtDocument, version: CrdtVersion): boolean {
  const now = document.version
  return [...new Set([...Object.keys(now), ...Object.keys(version)])].every(
    (site) => (now[site] ?? 0) === (version[site] ?? 0),
  )
}

/** The last of `changes` that wrote `key` of the block `id`, when who made it did not know what `own`, a site, had made up to `end`. */
export function writtenBeside(
  changes: readonly CrdtOp[],
  { id, key }: { id: string; key: string },
  own: string,
  end: number,
): CrdtOp | undefined {
  const last = changes.findLast((one) => one.k === "set" && one.id === id && Object.hasOwn(one.a, key) && one.s !== own)
  if (!last) return undefined
  const knew = changes
    .filter(({ s, l }) => s === last.s && l <= last.l)
    .reduce((most, { d }) => Math.max(most, d?.[own] ?? 0), 0)
  return knew < end ? last : undefined
}
