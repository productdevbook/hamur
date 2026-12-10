'use client'
import type * as React from 'react'
import type { Color, ColorNameLabels, ColorSwatchPickerChangeReason } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  ColorSwatchPickerFieldLink,
  colorSwatchPickerPrimitive,
  colorSwatchPickerTags,
} from '@hamur/ui-dom/color-swatch-picker'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import {
  createParts,
  holdWrites,
  memo,
  rootId,
  usePart,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { getHiddenInputType } from '../../internals/getHiddenInputType'
import { NOOP } from '../../internals/noop'
import { useFormatLocale } from '../../utils/useFormatLocale'
import { useColorPickerBinding } from '../../color-picker/utils/colorPickerParts'
import type { FieldRootState } from '../../field/root/FieldRoot'

const linkOf = memo((instance: AnyInstance) => new ColorSwatchPickerFieldLink(instance))
const selectValue = (state: { value: unknown }) => state.value

function HiddenInput(props: {
  instance: AnyInstance
  inputRef: React.Ref<HTMLInputElement> | undefined
}) {
  const { name: fieldName, validation, setValidityData } = useFieldRootContext()
  const ref = useMergedRefs(props.inputRef, validation.inputRef)
  const { name, required } = props.instance.options as { name?: string; required: boolean }
  const type = getHiddenInputType(
    setValidityData !== NOOP,
    fieldName ?? name,
    undefined,
    required,
    props.inputRef,
  )
  return usePart(
    props.instance,
    'input',
    { ref, type, onChange: NOOP, suppressHydrationWarning: true },
    'input',
  )
}

// Inside a `ColorPicker.Root` the picker is the Field's control and submits the color.
const swatchField: RootCapability = (instance, options, props) => {
  const { inputRef, ...rest } = props
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetRootContext(true)
  const value = useSelect(instance, selectValue)
  if (options.picker !== undefined) return { props: rest }
  const link = linkOf(instance)
  const input = {
    id: (rest.id as string | undefined) ?? `base-ui-${rootId(instance)}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  }
  holdWrites(instance, () => link.write(input))
  return {
    props: rest,
    after: <HiddenInput instance={instance} inputRef={inputRef as React.Ref<HTMLInputElement>} />,
    commit: () => link.sync(input),
    deps: [rest.id, value, field, form, labelable, fieldset?.legendId],
  }
}

const parts = createParts(colorSwatchPickerPrimitive, colorSwatchPickerTags, swatchField)

/**
 * A radio group of preset colors, checked by parsed equality. Inside `ColorPicker.Root` it reads
 * and sets the picker's color and renders no hidden input of its own.
 * Renders a `<div>` element (and a hidden `<input>` beside it outside a picker).
 *
 * Documentation: [Base UI Color Swatch Picker](https://base-ui.com/react/components/color-swatch-picker)
 */
export const ColorSwatchPickerRoot = function ColorSwatchPickerRoot(
  props: ColorSwatchPickerRoot.Props,
) {
  const picker = useColorPickerBinding()
  const direction = useDirection()
  // The names' transparency is formatted in en-US while hydrating when no locale is given.
  const formatLocale = useFormatLocale(props.locale)
  return (
    <parts.Root
      {...(props as object)}
      direction={direction}
      formatLocale={formatLocale}
      picker={picker?.model}
      pickerActions={picker?.actions}
    />
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorSwatchPickerRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ColorSwatchPickerRootState extends FieldRootState {
  /**
   * Whether the swatch picker is disabled.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to change the color.
   */
  readOnly: boolean
  /**
   * Whether the user must choose a color before submitting a form.
   */
  required: boolean
}

export interface ColorSwatchPickerRootProps extends Omit<
  BaseUIComponentProps<'div', ColorSwatchPickerRootState>,
  'defaultValue' | 'onChange'
> {
  /**
   * The checked color, or `null` for none. Use when controlled. Inside `ColorPicker.Root` the
   * picker's color.
   */
  value?: string | null | undefined
  /**
   * The checked color when the component is initially rendered. Use when uncontrolled.
   * @default null
   */
  defaultValue?: string | null | undefined
  /**
   * Event handler called when an item is checked, with the item's `value`.
   */
  onValueChange?:
    | ((value: string | null, eventDetails: ColorSwatchPickerRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the color. The items stay focusable.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a color before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the arrow keys wrap from the last item to the first and back.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * The color name words of the items' names, in English by default.
   */
  labels?: Partial<ColorNameLabels> | undefined
  /**
   * Names an item's color in place of the generated name.
   */
  getColorName?: ((color: Color) => string) | undefined
  /**
   * The locale of the transparency percentage in the names.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * Identifies the field when a form is submitted. Not used inside `ColorPicker.Root`.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   */
  form?: string | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export type ColorSwatchPickerRootChangeEventReason = ColorSwatchPickerChangeReason
export type ColorSwatchPickerRootChangeEventDetails =
  BaseUIChangeEventDetails<ColorSwatchPickerRoot.ChangeEventReason>

export namespace ColorSwatchPickerRoot {
  export type State = ColorSwatchPickerRootState
  export type Props = ColorSwatchPickerRootProps
  export type ChangeEventReason = ColorSwatchPickerRootChangeEventReason
  export type ChangeEventDetails = ColorSwatchPickerRootChangeEventDetails
}
