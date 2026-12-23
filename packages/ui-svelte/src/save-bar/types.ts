import type { Snippet } from 'svelte'
import type {
  SaveBarActionEventDetails,
  SaveBarActions,
  SaveBarDirtyChangeEventDetails,
  SaveBarLabels,
  SaveBarReason,
  SaveBarSaveEventDetails,
  SaveBarSaveResult,
} from '@hamur/ui-core'
import type { SaveBarForm } from '@hamur/ui-dom/save-bar'
import type { PartProps } from '../internals/primitive.svelte'

export type SaveBarRootActions = SaveBarActions
export type SaveBarRootChangeEventReason = SaveBarReason
export type SaveBarRootSaveResult = SaveBarSaveResult
export type SaveBarRootSaveEventDetails = SaveBarSaveEventDetails
export type SaveBarRootActionEventDetails = SaveBarActionEventDetails
export type SaveBarRootDirtyChangeEventDetails = SaveBarDirtyChangeEventDetails

export interface SaveBarRootProps {
  /** The forms to track: the `id` of each `<form>`, or the element. */
  forms?: readonly SaveBarForm[] | undefined
  /**
   * Whether there are unsaved changes no form holds, such as a new order of a list. The changes of
   * `forms` count beside it.
   * @default false
   */
  dirty?: boolean | undefined
  /**
   * Saves the values of every form in one call. A rejection or returned `errors` keep the changes
   * unsaved. Without it each form with changes is submitted.
   */
  saveAction?:
    | ((
        values: Record<string, any>,
        eventDetails: SaveBarRootSaveEventDetails,
      ) => void | SaveBarRootSaveResult | Promise<void | SaveBarRootSaveResult>)
    | undefined
  /**
   * Event handler called when `saveAction` throws or rejects. Without it the error is reported to
   * the page.
   */
  onActionError?: ((error: unknown, eventDetails: SaveBarRootSaveEventDetails) => void) | undefined
  /**
   * Event handler called after the forms were reset, to put back the values the app holds and the
   * fields that were added, removed or mounted again. It is not called when a form refused its reset.
   */
  onDiscard?: ((eventDetails: SaveBarRootActionEventDetails) => void) | undefined
  /** Event handler called when there are unsaved changes and when there are none again. */
  onDirtyChange?:
    | ((dirty: boolean, eventDetails: SaveBarRootDirtyChangeEventDetails) => void)
    | undefined
  /**
   * Whether the browser asks before the page is left with unsaved changes. A navigation of a client
   * router is the app's to stop.
   * @default true
   */
  guard?: boolean | undefined
  /**
   * The hotkey that saves, or `false` for none.
   * @default 'Mod+S'
   */
  hotkey?: string | false | undefined
  /**
   * The name of the Bar and the announced texts, in English by default. An empty text announces
   * nothing.
   */
  labels?: Partial<SaveBarLabels> | undefined
  /** A ref to imperative actions: `save`, `discard`, `check`, `commit` and `isDirty`. */
  actionsRef?: { current: SaveBarRootActions | null } | undefined
  children?: Snippet | undefined
}

export interface SaveBarBarState {
  /** Whether there are unsaved changes. */
  dirty: boolean
  /** Whether a save is running. */
  pending: boolean
  /** Whether the last save failed. */
  failed: boolean
  /** Whether there is nothing to save. */
  hidden: boolean
  /** Whether the bar is shifted from its place to hold its edge. */
  stuck: boolean
}

export interface SaveBarBarProps extends PartProps<SaveBarBarState> {
  [attribute: string]: unknown
}

export interface SaveBarStatusState {}

export interface SaveBarStatusProps extends PartProps<SaveBarStatusState> {}

export interface SaveBarDiscardState {
  /** Whether there are unsaved changes. */
  dirty: boolean
  /** Whether a save is running. */
  pending: boolean
}

export interface SaveBarSaveState extends SaveBarDiscardState {
  /** Whether the last save failed. */
  failed: boolean
}

export interface SaveBarSaveProps extends PartProps<SaveBarSaveState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the
   * `render` prop.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export interface SaveBarDiscardProps extends PartProps<SaveBarDiscardState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the
   * `render` prop.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}
