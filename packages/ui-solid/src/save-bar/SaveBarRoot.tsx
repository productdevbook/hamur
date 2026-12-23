import { createComponent, createEffect, createSignal, isHydrating, onSettled } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { saveBarPrimitive, saveBarTags } from '@hamur/ui-dom/save-bar'
import type { SaveBarForm } from '@hamur/ui-dom/save-bar'
import type {
  SaveBarActionEventDetails,
  SaveBarActions,
  SaveBarDirtyChangeEventDetails,
  SaveBarLabels,
  SaveBarReason,
  SaveBarSaveEventDetails,
  SaveBarSaveResult,
} from '@hamur/ui-core'
import { createParts } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { RefObject } from '../internals/refs'

const saveBarRoot: RootCapability = (instance, _options, props) => {
  createEffect(
    () => props.actionsRef as RefObject<SaveBarActions> | undefined,
    (actionsRef) => {
      if (!actionsRef) return
      const { save, discard, check, commit, isDirty } = instance.api as unknown as SaveBarActions
      actionsRef.current = { save, discard, check, commit, isDirty }
    },
  )
  return { props }
}

export const saveBarParts = createParts(saveBarPrimitive, saveBarTags, saveBarRoot, () => {
  const [hydrating, setHydrating] = createSignal(isServer || isHydrating(), { ownedWrite: true })
  // The forms are read in a microtask after the parts bind, which a hydration delays.
  onSettled(() => {
    setTimeout(() => setHydrating(false))
  })
  return () => ({ hydrating: hydrating() })
})

/**
 * Tracks the forms of a page and provides their unsaved changes to the parts.
 * Does not render its own HTML element.
 */
export function SaveBarRoot(props: SaveBarRootProps): JSX.Element {
  return createComponent(saveBarParts.Root, props as never)
}

export type SaveBarRootActions = SaveBarActions
export type SaveBarRootChangeEventReason = SaveBarReason
export type SaveBarRootSaveResult = SaveBarSaveResult
export type SaveBarRootSaveEventDetails = SaveBarSaveEventDetails
export type SaveBarRootActionEventDetails = SaveBarActionEventDetails
export type SaveBarRootDirtyChangeEventDetails = SaveBarDirtyChangeEventDetails

export interface SaveBarRootProps {
  /**
   * The forms to track: the `id` of each `<form>`, or the element.
   */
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
  /**
   * Event handler called when there are unsaved changes and when there are none again.
   */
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
  /**
   * A ref to imperative actions: `save`, `discard`, `check`, `commit` and `isDirty`.
   */
  actionsRef?: RefObject<SaveBarRootActions> | undefined
  children?: JSX.Element
}

export namespace SaveBarRoot {
  export type Props = SaveBarRootProps
}
