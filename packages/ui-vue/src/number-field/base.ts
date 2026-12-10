import { Teleport, computed, defineComponent, h, inject, provide } from 'vue'
import type { InjectionKey, ShallowRef } from 'vue'
import { REASONS, shouldRenderScrubCursor } from '@hamur/ui-core'
import type { ChangeEventDetails, FieldRootState, NumberFieldDirection } from '@hamur/ui-core'
import { numberFieldPrimitive, numberFieldTags } from '@hamur/ui-dom/number-field'
import type { NumberFieldView } from '@hamur/ui-dom/number-field'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { formControl, heldValue, rootControl } from '../primitive-form'
import { createParts, instanceKey, usePart, useOption } from '../primitive'
import type { PartLife } from '../primitive'
import { skipWhenPrevented } from '../syntheticEvents'

export type NumberFieldChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear
  | typeof REASONS.inputBlur
  | typeof REASONS.inputPaste
  | typeof REASONS.keyboard
  | typeof REASONS.incrementPress
  | typeof REASONS.decrementPress
  | typeof REASONS.wheel
  | typeof REASONS.scrub
  | typeof REASONS.none

export type NumberFieldChangeEventDetails = ChangeEventDetails<NumberFieldChangeEventReason> & {
  direction?: NumberFieldDirection | undefined
}

export type NumberFieldCommitEventReason =
  | typeof REASONS.inputBlur
  | typeof REASONS.inputClear
  | typeof REASONS.keyboard
  | typeof REASONS.incrementPress
  | typeof REASONS.decrementPress
  | typeof REASONS.wheel
  | typeof REASONS.scrub
  | typeof REASONS.none

export interface NumberFieldCommitEventDetails {
  reason: NumberFieldCommitEventReason
  event: Event
}

export interface NumberFieldRootState extends FieldRootState {
  /** The raw numeric value of the field. */
  value: number | null
  /** The formatted string value presented in the input element. */
  inputValue: string
  /** Whether the user must enter a value before submitting a form. */
  required: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the user should be unable to change the field value. */
  readOnly: boolean
  /** Whether the user is currently scrubbing the field. */
  scrubbing: boolean
}

export const NumberFieldRootDataAttributes = {
  /** Present when the number field is disabled. */
  disabled: 'data-disabled',
  /** Present when the number field is readonly. */
  readOnly: 'data-readonly',
  /** Present when the number field is required. */
  required: 'data-required',
  /** Present when the user is scrubbing the field. */
  scrubbing: 'data-scrubbing',
  /** Present when the field is in a valid state. */
  valid: 'data-valid',
  /** Present when the field is in an invalid state. */
  invalid: 'data-invalid',
  /** Present when the field has been touched. */
  touched: 'data-touched',
  /** Present when the field's value has changed. */
  dirty: 'data-dirty',
  /** Present when the field has a value. */
  filled: 'data-filled',
  /** Present when the field is focused. */
  focused: 'data-focused',
} as const

interface Ref<T> {
  current: T
}

interface ScrubAreaContext {
  isScrubbing: Readonly<ShallowRef<boolean>>
  isTouchInput: Readonly<ShallowRef<boolean>>
  isPointerLockDenied: Readonly<ShallowRef<boolean>>
  scrubAreaRef: Ref<HTMLElement | null>
  scrubAreaCursorRef: Ref<HTMLElement | null>
}

export const NumberFieldScrubAreaKey: InjectionKey<ScrubAreaContext> =
  Symbol('NumberFieldScrubArea')
export type { ScrubAreaContext as NumberFieldScrubAreaContextValue }

const held = heldValue()

const numberFieldControl: typeof formControl = {
  ...rootControl({
    before: held.before,
    init: held.sync,
  }),
  props: { inputRef: formControl.props.inputRef },
}

const inputLife: PartLife = (_instance, _props, attrs) => ({
  attrs: skipWhenPrevented(attrs, 'focus', 'blur'),
})

/** A scrub area's flags as one number, so its context follows what it reads and nothing else. */
const scrubAreaLife: PartLife = (instance, _props, _attrs, element) => {
  const bits = useOption(
    instance,
    (state: NumberFieldView) =>
      Number(state.scrubbing && state.scrubArea !== null && state.scrubArea === element()) |
      (Number(state.touchInput) << 1) |
      (Number(state.pointerLockDenied) << 2),
  )
  provide(NumberFieldScrubAreaKey, {
    isScrubbing: computed(() => Boolean(bits.value & 1)),
    isTouchInput: computed(() => Boolean(bits.value & 2)),
    isPointerLockDenied: computed(() => Boolean(bits.value & 4)),
    scrubAreaRef: {
      get current() {
        return element() as HTMLElement | null
      },
    },
    scrubAreaCursorRef: { current: null },
  })
}

const parts = createParts(numberFieldPrimitive, numberFieldTags, numberFieldControl, {
  control: inputLife,
  scrubArea: scrubAreaLife,
})

/** Groups all parts of the number field and manages its state. Renders a `<div>` element and a hidden `<input>` beside. */
const NumberFieldRoot = parts.Root

/** Groups the input and the buttons. Renders a `<div>` element. */
const NumberFieldGroup = parts.Group

/** A stepper button that increases the field value when clicked. Renders a `<button>` element. */
const NumberFieldIncrement = parts.Increment

/** A stepper button that decreases the field value when clicked. Renders a `<button>` element. */
const NumberFieldDecrement = parts.Decrement

/** The native input control in the number field. Renders an `<input>` element. */
const NumberFieldInput = parts.Control

/** An interactive area where the user can click and drag to change the field value. Renders a `<span>` element. */
const NumberFieldScrubArea = parts.ScrubArea

/**
 * A custom element to display instead of the native cursor while using the scrub area.
 * Renders a `<span>` element in a Teleport to the control's document body.
 */
const NumberFieldScrubAreaCursor = /* @__PURE__ */ defineComponent({
  name: 'NumberFieldScrubAreaCursor',
  inheritAttrs: false,
  props: {
    className: { type: null, default: undefined },
    style: { type: null, default: undefined },
    render: { type: null, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const instance = inject(instanceKey(numberFieldPrimitive), null)
    if (!instance) {
      throw new Error(
        'Base UI: NumberFieldRootContext is missing. NumberField parts must be placed within <NumberField.Root>.',
      )
    }
    const area = inject(NumberFieldScrubAreaKey, undefined)
    if (!area) {
      throw new Error(
        'Base UI: NumberFieldScrubAreaContext is missing. NumberFieldScrubArea parts must be placed within <NumberField.ScrubArea>.',
      )
    }
    const part = usePart(instance, 'scrubAreaCursor', 'span', (element) => {
      area.scrubAreaCursorRef.current = (element as HTMLElement | undefined) ?? null
    })
    // The cursor renders in a Teleport, so `$el` would be a comment anchor.
    expose({
      get $el() {
        return area.scrubAreaCursorRef.current
      },
    })
    return () => {
      const shown = shouldRenderScrubCursor({
        isScrubbing: area.isScrubbing.value,
        isWebKit: platform.engine.webkit,
        isTouchInput: area.isTouchInput.value,
        isPointerLockDenied: area.isPointerLockDenied.value,
      })
      const node = shown ? part(props, attrs, slots.default as never) : null
      const { controlElement } = instance.state as { controlElement?: Element }
      return node && h(Teleport, { to: ownerDocument(controlElement ?? null).body }, [node])
    }
  },
})

export const NumberField = {
  Root: NumberFieldRoot,
  Group: NumberFieldGroup,
  Increment: NumberFieldIncrement,
  Decrement: NumberFieldDecrement,
  Input: NumberFieldInput,
  ScrubArea: NumberFieldScrubArea,
  ScrubAreaCursor: NumberFieldScrubAreaCursor,
}

export {
  NumberFieldRoot,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldDecrement,
  NumberFieldInput,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
}
