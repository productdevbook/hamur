import type { ChangeEventDetails, REASONS } from '@hamur/ui-core'
import type { CascaderHighlightDetails } from '@hamur/ui-dom/cascader'

export type CascaderRootChangeEventReason =
  | typeof REASONS.itemPress
  | typeof REASONS.clearPress
  | typeof REASONS.formReset

export type CascaderRootChangeEventDetails = ChangeEventDetails<CascaderRootChangeEventReason> & {
  /** The pressed item. */
  item: unknown
  /** With `cascade`, what the change checked and unchecked. */
  changed?: { checked: unknown[]; unchecked: unknown[] } | undefined
}

export type CascaderRootInputValueChangeEventDetails = ChangeEventDetails<
  typeof REASONS.inputChange | typeof REASONS.inputClear
>

/** `valueChange`: an array when `multiple`; with `cascade`, in the `cascadeValue` form. */
export interface CascaderValueChangeEvent {
  value: any
  details: CascaderRootChangeEventDetails
}

/** `inputValueChange`: the text of `hamurCascaderInput`. */
export interface CascaderInputValueChangeEvent {
  value: string
  details: CascaderRootInputValueChangeEventDetails
}

/** `loadChildrenError`: `loadChildren` rejected for `item`. */
export interface CascaderLoadChildrenErrorEvent {
  item: any
  error: unknown
}

export type CascaderRootHighlightEventDetails = CascaderHighlightDetails

export type CascaderFilter = (
  item: any,
  query: string,
  itemToString: (item: any) => string,
) => boolean

export type CascaderLoadChildren = (
  item: any,
  options: { signal: AbortSignal },
) => Promise<readonly any[] | void>
