import type { ChangeEventDetails, REASONS } from './events'
import { mergeTagListLabels } from './tag-list'

export const SAVE_BAR_DEFAULTS = {
  guard: true,
  hotkey: 'Mod+S' as string | false,
}

export const SAVE_BAR_DIRTY_DELAY = 1000

export interface SaveBarLabels {
  bar: string
  dirty: string
  saving: string
  saved: string
  failed: string
}

export const DEFAULT_SAVE_BAR_LABELS: SaveBarLabels = {
  bar: 'Unsaved changes',
  dirty: 'You have unsaved changes',
  saving: 'Saving',
  saved: 'Changes saved',
  failed: 'Changes could not be saved',
}

export function getSaveBarLabels(labels: Partial<SaveBarLabels> | undefined): SaveBarLabels {
  return mergeTagListLabels(DEFAULT_SAVE_BAR_LABELS, labels)
}

export interface SaveBarState {
  readonly dirty: boolean
  readonly pending: boolean
  readonly failed: boolean
}

export const SAVE_BAR_INITIAL_STATE: SaveBarState = { dirty: false, pending: false, failed: false }

export type SaveBarEvent =
  | { readonly type: 'check'; readonly dirty: boolean }
  | { readonly type: 'change' }
  | { readonly type: 'save' }
  | { readonly type: 'invalid' }
  | { readonly type: 'settle'; readonly failed: boolean }
  | { readonly type: 'discard' }

export function reduceSaveBar(state: SaveBarState, event: SaveBarEvent): SaveBarState {
  switch (event.type) {
    case 'check':
      return event.dirty === state.dirty ? state : { ...state, dirty: event.dirty }
    case 'change':
    case 'discard':
      return state.failed ? { ...state, failed: false } : state
    case 'save':
      return { ...state, pending: true, failed: false }
    case 'invalid':
      return { ...state, failed: true }
    default:
      return { ...state, pending: false, failed: event.failed }
  }
}

export const isSaveBarShown = (state: SaveBarState) => state.dirty || state.pending

export type SaveBarStatus = 'dirty' | 'saving' | 'saved' | 'failed'

export function getSaveBarStatus(
  previous: SaveBarState,
  next: SaveBarState,
  saved: boolean,
): SaveBarStatus | null {
  if (next.pending) return previous.pending ? null : 'saving'
  if (next.failed) return previous.failed ? null : 'failed'
  if (saved) return 'saved'
  return next.dirty && !previous.dirty ? 'dirty' : null
}

export type SaveBarValues = ReadonlyMap<string, readonly string[]>

export interface SaveBarFile {
  readonly name: string
  readonly size: number
  readonly lastModified: number
}

export function getSaveBarValueKey(value: string | SaveBarFile) {
  if (typeof value === 'string') return value
  return value.name === '' && value.size === 0
    ? ''
    : `${value.name}\n${value.size}\n${value.lastModified}`
}

export function getSaveBarValues(
  entries: Iterable<readonly [string, string | SaveBarFile]>,
): SaveBarValues {
  const values = new Map<string, string[]>()
  for (const [name, value] of entries) {
    const list = values.get(name)
    if (list) list.push(getSaveBarValueKey(value))
    else values.set(name, [getSaveBarValueKey(value)])
  }
  return values
}

export function areSaveBarValuesEqual(a: SaveBarValues, b: SaveBarValues) {
  if (a.size !== b.size) return false
  for (const [name, values] of a) {
    const others = b.get(name)
    if (!others || others.length !== values.length) return false
    if (values.some((value, index) => value !== others[index])) return false
  }
  return true
}

export function mergeSaveBarValues(
  forms: Iterable<Readonly<Record<string, unknown>>>,
): Record<string, unknown> {
  return Object.assign({}, ...Array.from(forms)) as Record<string, unknown>
}

export type SaveBarReason =
  | typeof REASONS.none
  | typeof REASONS.initial
  | typeof REASONS.inputChange
  | typeof REASONS.formSubmit
  | typeof REASONS.formReset
  | typeof REASONS.submitPress
  | typeof REASONS.cancelPress
  | typeof REASONS.keyboard
  | typeof REASONS.imperativeAction

export type SaveBarDirtyChangeEventDetails = ChangeEventDetails<SaveBarReason>

export interface SaveBarActionEventDetails {
  readonly reason: SaveBarReason
  readonly event: Event
}

export interface SaveBarSaveEventDetails extends SaveBarActionEventDetails {
  readonly signal: AbortSignal
}

export interface SaveBarSaveResult {
  errors?: Record<string, string | string[]> | undefined
}

export interface SaveBarActions {
  save(): Promise<boolean>
  discard(): void
  check(): void
  commit(form?: string | HTMLFormElement): void
  isDirty(): boolean
}

export const SAVE_BAR_STATUS_WARNING =
  'SaveBar: no Status is rendered, so screen readers are not told of unsaved changes or of the ' +
  'result of a save. Render <SaveBar.Status> beside the Bar.'

export const SAVE_BAR_NESTED_STATUS_WARNING =
  'SaveBar: the Status is inside the Bar, which is inert while there is nothing to save, so its ' +
  'first message is lost. Render <SaveBar.Status> beside the Bar.'

export const getSaveBarFormWarning = (id: string) =>
  `SaveBar: \`forms\` names "${id}" and no <form> has that id, so its changes are not tracked. ` +
  'Give the form the id, or pass the form element.'
