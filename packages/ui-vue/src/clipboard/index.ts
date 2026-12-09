import { createTextVNode, h } from 'vue'
import type { VNode } from 'vue'
import { getClipboardInputValue } from '@hamur/ui-core/clipboard'
import type {
  ClipboardLabels,
  ClipboardStatus,
  ClipboardStatusChangeEventDetails,
  ClipboardStatusChangeReason,
} from '@hamur/ui-core'
import { clipboardPrimitive, clipboardTags } from '@hamur/ui-dom/clipboard'
import { labelledLife } from '../labelledLife'
import { createBareParts } from '../primitive'
import type { Parts, PartLife } from '../primitive'

export interface ClipboardRootState {
  /**
   * Where the copy is: `idle`, `copying` while the value is written, `copied` or `failed` until
   * the timeout.
   */
  status: ClipboardStatus
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}
export type ClipboardLabelState = ClipboardRootState
export type ClipboardInputState = ClipboardRootState
export type ClipboardValueState = ClipboardRootState
export type ClipboardTriggerState = ClipboardRootState
export type ClipboardIndicatorState = ClipboardRootState

export type ClipboardRootStatusChangeEventReason = ClipboardStatusChangeReason
export type ClipboardRootStatusChangeEventDetails = ClipboardStatusChangeEventDetails
export type ClipboardRootLabels = ClipboardLabels

const DATA_ATTRIBUTES = {
  /** Present while the value is being written. */
  copying: 'data-copying',
  /** Present after the copy succeeded, until the timeout. */
  copied: 'data-copied',
  /** Present after the copy failed, until the timeout. */
  failed: 'data-failed',
  /** Present when the component is disabled. */
  disabled: 'data-disabled',
} as const

export const ClipboardRootDataAttributes = DATA_ATTRIBUTES
export const ClipboardLabelDataAttributes = DATA_ATTRIBUTES
export const ClipboardInputDataAttributes = DATA_ATTRIBUTES
export const ClipboardValueDataAttributes = DATA_ATTRIBUTES
export const ClipboardTriggerDataAttributes = DATA_ATTRIBUTES
export const ClipboardIndicatorDataAttributes = DATA_ATTRIBUTES

/** The value's text stands in for a Value with no content. */
const valueLife: PartLife = (instance) => ({
  children: (slot) =>
    slot ??
    (() => [createTextVNode(getClipboardInputValue((instance.options as { value: never }).value))]),
})

/** The Label and the Input count themselves once mounted: the Trigger renders before they do while hydrating. */
const boundWhenMounted: PartLife = () => {}

const parts: Parts<typeof clipboardPrimitive, typeof clipboardTags> =
  /* @__PURE__ */ createBareParts(
    clipboardPrimitive,
    clipboardTags,
    {
      props: {},
      setup: () => ({
        attrs: (attrs) => attrs,
        after: () => [],
        end: (): VNode[] => [h(parts.Status)],
      }),
    },
    {
      label: boundWhenMounted,
      input: boundWhenMounted,
      value: valueLife,
      trigger: labelledLife({ slot: 'trigger', skip: () => parts.Indicator }),
    },
  )

/**
 * Groups all parts of the clipboard: a button that copies a text, with an optional label, field
 * and display of the text. Renders a `<div>` element, with the status region as its last child.
 */
export const ClipboardRoot = parts.Root

/**
 * Names the Input and, with its own text, the Trigger.
 * Renders a `<label>` element.
 */
export const ClipboardLabel = parts.Label

/**
 * A read-only text field holding the value, selected on focus so it can be copied by hand.
 * A copy from it counts as `copied`. Stays focusable while the component is disabled.
 * Renders an `<input>` element.
 */
export const ClipboardInput = parts.Input

/**
 * Shows the value as text; its default slot replaces it.
 * Renders a `<span>` element.
 */
export const ClipboardValue = parts.Value

/**
 * A button that copies the value. Its name stays the same in every status: its text, or "Copy"
 * when it has none, followed by the Label.
 * Renders a `<button>` element.
 */
export const ClipboardTrigger = parts.Trigger

/**
 * The Trigger's icon or text for each status, hidden from assistive technology: the status region
 * says the result. Pick its content from the state with `render` or `className`, or with CSS on
 * the data attributes.
 * Renders a `<span>` element.
 */
export const ClipboardIndicator = parts.Indicator

export const Clipboard = {
  Root: ClipboardRoot,
  Label: ClipboardLabel,
  Input: ClipboardInput,
  Value: ClipboardValue,
  Trigger: ClipboardTrigger,
  Indicator: ClipboardIndicator,
}
