import type { Group } from '@hamur/ui-core'
import type { SelectRuntime } from '@hamur/ui-dom/popups/selectRuntime'

export interface SelectChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export type SelectOpenChangeEventDetails = SelectChangeEventDetails & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
}

export interface SelectOpenChangeEvent {
  open: boolean
  details: SelectOpenChangeEventDetails
}

export interface SelectValueChangeEvent<Value = any> {
  value: Value
  details: SelectChangeEventDetails
}

export interface SelectRootActions {
  unmount: () => void
  close: () => void
}

export interface SelectItemHighlightedEvent {
  item: HTMLElement | undefined
}

export type SelectItems =
  | Record<string, unknown>
  | ReadonlyArray<{ label: unknown; value: any }>
  | ReadonlyArray<Group<any>>
  | undefined

export type SelectStore = SelectRuntime['store']
