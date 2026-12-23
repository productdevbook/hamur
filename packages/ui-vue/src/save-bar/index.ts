import { h, onMounted, shallowRef, watchEffect } from 'vue'
import type { PropType } from 'vue'
import { STICKY_CSS } from '@hamur/ui-core'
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
import { useCSPContext } from '../csp-provider'
import { createParts } from '../primitive'
import type { PartLife, Parts, RootCapability } from '../primitive'
import { useIsHydrating } from '../server'

export type SaveBarRootActions = SaveBarActions
export type SaveBarRootChangeEventReason = SaveBarReason
export type SaveBarRootSaveResult = SaveBarSaveResult
export type SaveBarRootSaveEventDetails = SaveBarSaveEventDetails
export type SaveBarRootActionEventDetails = SaveBarActionEventDetails
export type SaveBarRootDirtyChangeEventDetails = SaveBarDirtyChangeEventDetails
export type { SaveBarForm, SaveBarLabels }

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
export interface SaveBarStatusState {}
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

type ActionsProp = { actionsRef?: { current: SaveBarRootActions | null } | undefined }

const saveBarRoot: RootCapability<ActionsProp> = {
  props: {
    actionsRef: {
      type: Object as PropType<{ current: SaveBarRootActions | null }>,
      default: undefined,
    },
  },
  before() {
    const adopting = useIsHydrating()
    const hydrating = shallowRef(adopting.value)
    // The forms are read in a microtask after the parts bind, which a hydration delays.
    onMounted(() => {
      if (hydrating.value) setTimeout(() => (hydrating.value = false))
    })
    return () => ({ hydrating: hydrating.value })
  },
  setup(instance, props, _attrs, expose) {
    const { save, discard, check, commit, isDirty } = instance.api as unknown as SaveBarActions
    const actions = { save, discard, check, commit, isDirty }
    expose(actions)
    watchEffect(() => {
      const ref = props.actionsRef as ActionsProp['actionsRef']
      if (ref) ref.current = actions
    })
    return { attrs: (rest) => rest, after: () => [] }
  },
}

const barLife: PartLife = () => {
  const csp = useCSPContext()
  return {
    before: () => {
      const { nonce, disableStyleElements } = csp.value
      // As `innerHTML`: the server renderer escapes a text child, and a `<style>` is raw text.
      return disableStyleElements ? [] : [h('style', { '^nonce': nonce, innerHTML: STICKY_CSS })]
    },
  }
}

const lives = { bar: barLife }

/** The parts of a SaveBar, written out so that a declaration file names them. */
export type SaveBarParts = Parts<
  typeof saveBarPrimitive,
  typeof saveBarTags,
  ActionsProp,
  typeof lives
>

const parts: SaveBarParts = createParts(saveBarPrimitive, saveBarTags, saveBarRoot, lives)

/**
 * Tracks the forms of a page and provides their unsaved changes to the parts. Does not render its
 * own HTML element.
 */
export const SaveBarRoot: SaveBarParts['Root'] = parts.Root
/**
 * The region with the message and the buttons, `inert` while there is nothing to save. Renders a
 * `<div>` element.
 */
export const SaveBarBar: SaveBarParts['Bar'] = parts.Bar
/**
 * The visually hidden region that announces unsaved changes and the result of a save. Render it
 * beside the Bar. Renders a `<div>` element.
 */
export const SaveBarStatus: SaveBarParts['Status'] = parts.Status
/** Validates and saves the changes. Renders a `<button>` element. */
export const SaveBarSave: SaveBarParts['Save'] = parts.Save
/** Puts the last saved values back. Renders a `<button>` element. */
export const SaveBarDiscard: SaveBarParts['Discard'] = parts.Discard

export const SaveBar = {
  Root: SaveBarRoot,
  Bar: SaveBarBar,
  Status: SaveBarStatus,
  Save: SaveBarSave,
  Discard: SaveBarDiscard,
}
