import type { CrdtDocument, CrdtLoad, CrdtOp } from "hamur/markdown/internal"

/** The form of what is sent and stored of a shared body: a later one that says it otherwise has another number. */
export const TYPING_FORM = 1

/** What one message or the document of one body holds: the writes of its changes, as `CrdtDocument` counts them, and the blocks they make. */
export const MESSAGE_MAX: CrdtLoad = { steps: 2_000_000, blocks: 50_000 }
export const DOCUMENT_MAX: CrdtLoad = { steps: 4_000_000, blocks: 100_000 }

export const isOver = (load: CrdtLoad, most: CrdtLoad): boolean => load.steps > most.steps || load.blocks > most.blocks

/** What both hold. */
export const bothLoads = (a: CrdtLoad, b: CrdtLoad): CrdtLoad => ({
  steps: a.steps + b.steps,
  blocks: a.blocks + b.blocks,
})

/** Whether `document` takes `changes`, told before anything is made of them. */
export function hasRoom(document: CrdtDocument, changes: readonly unknown[]): boolean {
  const load = document.loadOf(changes)
  return !isOver(load, MESSAGE_MAX) && !isOver(bothLoads(document.load, load), DOCUMENT_MAX)
}

/** How many tabs type in one body together. */
export const TYPING_TABS = 12
/** The refusal of changes the document of a body has no room for. */
export const NO_ROOM =
  "This body holds too many changes to take more. Copy what is not saved, and open the entry again when nobody else has it open"

const MEMBER_SITE = /^([0-9a-f]{16}\.[\w-]{8,64})\.(\d{1,9})$/

/** The tab whose site it is, and the number of the site among those of the tab; `undefined` for a site of the server. */
export function memberSite(site: string): { tab: string; number: number } | undefined {
  const [, tab, number] = MEMBER_SITE.exec(site) ?? []
  return tab === undefined ? undefined : { tab, number: Number(number) }
}

/** Changes of one tab as the server passed them on, with its word that they came from that tab; who gets them later is given both. */
export interface SealedChanges {
  from: string
  changes: readonly CrdtOp[]
  seal: string
}
