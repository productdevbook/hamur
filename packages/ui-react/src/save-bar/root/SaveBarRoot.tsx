'use client'
import * as React from 'react'
import type {
  SaveBarActionEventDetails,
  SaveBarActions,
  SaveBarDirtyChangeEventDetails,
  SaveBarLabels,
  SaveBarReason,
  SaveBarSaveEventDetails,
  SaveBarSaveResult,
} from '@hamur/ui-core'
import { saveBarPrimitive, saveBarTags } from '@hamur/ui-dom/save-bar'
import type { SaveBarForm } from '@hamur/ui-dom/save-bar'
import { createParts } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'

const saveBarRoot: RootCapability = (instance, _options, props) => {
  const { actionsRef, ...rest } = props as SaveBarRootProps
  return {
    props: rest,
    commit() {
      if (!actionsRef) return
      const { save, discard, check, commit, isDirty } = instance.api as unknown as SaveBarActions
      actionsRef.current = { save, discard, check, commit, isDirty }
    },
    deps: [actionsRef],
  }
}

export const saveBarParts = createParts(saveBarPrimitive, saveBarTags, saveBarRoot)

const Root = saveBarParts.Root

const subscribe = () => () => {}
const onClient = () => false
const onServer = () => true

/**
 * Tracks the forms of a page and provides their unsaved changes to the parts.
 * Does not render its own HTML element.
 */
export function SaveBarRoot(props: SaveBarRoot.Props) {
  const hydrating = React.useSyncExternalStore(subscribe, onClient, onServer)
  return <Root {...(props as object)} {...({ hydrating } as object)} />
}

export type SaveBarRootActions = SaveBarActions

export type SaveBarRootLabels = SaveBarLabels

export type SaveBarRootSaveResult = SaveBarSaveResult

export type SaveBarRootChangeEventReason = SaveBarReason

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
        eventDetails: SaveBarRoot.SaveEventDetails,
      ) => void | SaveBarRoot.SaveResult | Promise<void | SaveBarRoot.SaveResult>)
    | undefined
  /**
   * Event handler called when `saveAction` throws or rejects. Without it the error is reported to
   * the page.
   */
  onActionError?: ((error: unknown, eventDetails: SaveBarRoot.SaveEventDetails) => void) | undefined
  /**
   * Event handler called after the forms were reset, to put back the values the app holds and the
   * fields that were added, removed or mounted again. It is not called when a form refused its reset.
   */
  onDiscard?: ((eventDetails: SaveBarRoot.ActionEventDetails) => void) | undefined
  /**
   * Event handler called when there are unsaved changes and when there are none again.
   */
  onDirtyChange?:
    | ((dirty: boolean, eventDetails: SaveBarRoot.DirtyChangeEventDetails) => void)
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
   * A ref to imperative actions.
   * - `save`: Validates and saves; resolves with whether everything was saved.
   * - `discard`: Resets the forms.
   * - `check`: Compares the values again, after a script wrote one.
   * - `commit`: Makes the current values the saved ones, of one form when its `id` or element is passed.
   * - `isDirty`: Whether there are unsaved changes.
   */
  actionsRef?: React.RefObject<SaveBarRoot.Actions | null> | undefined
  children?: React.ReactNode
}

export namespace SaveBarRoot {
  export type Props = SaveBarRootProps
  export type Actions = SaveBarRootActions
  export type Labels = SaveBarRootLabels
  export type SaveResult = SaveBarRootSaveResult
  export type ChangeEventReason = SaveBarRootChangeEventReason
  export type SaveEventDetails = SaveBarRootSaveEventDetails
  export type ActionEventDetails = SaveBarRootActionEventDetails
  export type DirtyChangeEventDetails = SaveBarRootDirtyChangeEventDetails
}
