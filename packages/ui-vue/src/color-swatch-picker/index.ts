import type {
  ChangeEventDetails,
  ColorSwatchPickerChangeReason,
  FieldRootState,
} from '@hamur/ui-core'
import {
  ColorSwatchPickerFieldLink,
  colorSwatchPickerPrimitive,
  colorSwatchPickerTags,
} from '@hamur/ui-dom/color-swatch-picker'
import { useFieldContext } from '../internals'
import { useDirection } from '../direction-provider'
import { createParts } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { formControl, groupControl, useHiddenInput } from '../primitive-form'
import { useFormatLocale } from '../server'
import { getHiddenInputType } from '../valuePopup'
import { useColorPickerRootContext } from '../color-picker/context'

export interface ColorSwatchPickerRootState extends FieldRootState {
  /** Whether the swatch picker is disabled. */
  disabled: boolean
  /** Whether the user should be unable to change the color. */
  readOnly: boolean
  /** Whether the user must choose a color before submitting a form. */
  required: boolean
}
export interface ColorSwatchPickerItemState {
  /** Whether the item's color is the value. */
  checked: boolean
  /** Whether the item or the swatch picker is disabled. */
  disabled: boolean
}

export type ColorSwatchPickerRootChangeEventReason = ColorSwatchPickerChangeReason
export type ColorSwatchPickerRootChangeEventDetails =
  ChangeEventDetails<ColorSwatchPickerChangeReason>

export const ColorSwatchPickerRootDataAttributes = {
  disabled: 'data-disabled',
  readonly: 'data-readonly',
} as const
export const ColorSwatchPickerItemDataAttributes = {
  checked: 'data-checked',
  unchecked: 'data-unchecked',
  disabled: 'data-disabled',
} as const
export const ColorSwatchPickerItemCssVariables = { color: '--color' } as const

const group = groupControl(ColorSwatchPickerFieldLink, { legend: true, scoped: false })

/**
 * The Root is a radio group that is its Field's control, with the hidden input after it. Inside a
 * `ColorPicker.Root` the picker is the Field's control: the group has no link and no input.
 */
const colorSwatchPickerRoot: RootCapability = {
  props: { inputRef: formControl.props.inputRef },
  before(props) {
    const picker = useColorPickerRootContext(true)
    const direction = useDirection()
    // The names' transparency is formatted in en-US while hydrating when no locale is given.
    const locale = useFormatLocale(() => props.locale as Intl.LocalesArgument | undefined)
    return () => ({
      direction: direction.value,
      formatLocale: locale.value,
      picker: picker?.model,
      pickerActions: picker?.actions,
    })
  },
  setup(instance, props, attrs, expose, sync) {
    const inPicker = useColorPickerRootContext(true) !== undefined
    const field = useFieldContext()
    const control = inPicker ? undefined : group.setup(instance, props, attrs, expose, sync)
    const hidden = inPicker
      ? undefined
      : useHiddenInput(instance, field.validation, () => props.inputRef as never)
    let root: Element | undefined
    // The Root renders a Fragment with the hidden input, so `$el` is the group.
    expose({
      get $el() {
        return root ?? null
      },
    })
    return {
      attrs: (rest) => control?.attrs(rest) ?? rest,
      element: (element) => void (root = element),
      after: () => {
        if (!hidden) return []
        const { name, required } = instance.options as { name?: string; required: boolean }
        const type = getHiddenInputType(
          field.provided,
          field.name.value ?? name,
          undefined,
          required,
          props.inputRef,
        )
        return [hidden({}, { type })]
      },
    }
  },
}

/** `aria-label` and `aria-labelledby` are internal props of the item: it reads them from its attributes. */
const itemLife: PartLife = (_instance, props, attrs) => ({
  props: new Proxy(props, {
    get: (target, key) =>
      key === 'ariaLabel'
        ? attrs['aria-label']
        : key === 'ariaLabelledby'
          ? attrs['aria-labelledby']
          : target[key as string],
  }),
  tag: () => (props.nativeButton ? 'button' : 'span'),
})

const parts = createParts(
  colorSwatchPickerPrimitive,
  colorSwatchPickerTags,
  colorSwatchPickerRoot,
  {
    item: itemLife,
  },
)

/**
 * A radio group of preset colors, checked by parsed equality. Inside `ColorPicker.Root` it reads
 * and sets the picker's color and renders no hidden input of its own.
 * Renders a `<div>` element (and a hidden `<input>` beside it outside a picker).
 */
export const ColorSwatchPickerRoot = parts.Root

/**
 * A preset color: a radio named by the color's description (or its `aria-label`), checked when
 * its color equals the value.
 * Renders a `<span>` element.
 */
export const ColorSwatchPickerItem = parts.Item

export const ColorSwatchPicker = {
  Root: ColorSwatchPickerRoot,
  Item: ColorSwatchPickerItem,
}
