import { createComponent, createEffect, createRenderEffect, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  Color,
  ColorNameLabels,
  ColorSwatchPickerChangeReason,
  FieldRootState,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  ColorSwatchPickerFieldLink,
  colorSwatchPickerPrimitive,
  colorSwatchPickerTags,
} from '@hamur/ui-dom/color-swatch-picker'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { PartProps } from '../internals/Element'
import { useDirection } from '../internals/direction'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, usePart, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { getHiddenInputType } from '../internals/popups/valuePopup'
import { useFormatLocale } from '../internals/range'
import type { RefInput } from '../internals/refs'
import { useFieldsetContext } from '../fieldset/context'
import { useOptionalColorPickerRootContext } from '../color-picker/context'

function HiddenInput(props: { instance: AnyInstance; inputRef: RefInput<HTMLInputElement> }) {
  const field = useFieldContext()
  const options = props.instance.options as { name?: string; required: boolean }
  return usePart(
    props.instance,
    'input',
    {
      get type() {
        return getHiddenInputType(
          field.provided,
          field.name ?? options.name,
          undefined,
          options.required,
          props.inputRef,
        )
      },
      ref: [
        (element: HTMLInputElement) => {
          field.validation.inputRef.current = element
        },
        props.inputRef,
      ],
    },
    colorSwatchPickerTags.input,
  )
}

/** Outside a `ColorPicker.Root` the group is its Field's control and submits through a hidden input. */
const groupField: RootCapability = (instance, options, props) => {
  if (useOptionalColorPickerRootContext()) return { props: omit(props, 'inputRef') }
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const id = useBaseUiId(() => props.id)
  const value = useSelect(instance, (state) => state.value)
  const link = new ColorSwatchPickerFieldLink(instance)
  // Read once, here: a read under the Root's children would follow every prop of a spread.
  const inputRef = untrack(() => options.inputRef)
  const input = {
    field,
    form,
    labelable,
    scope: undefined,
    get id() {
      return id()
    },
    get legendId() {
      return fieldset?.legendId
    },
  }
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () =>
      [
        fieldStateOf(field, id(), undefined),
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
      ] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        id(),
        value(),
        options.disabled,
        options.name,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  return {
    props: omit(props, 'inputRef'),
    after: () => createComponent(HiddenInput, { instance, inputRef }),
  }
}

export const colorSwatchPickerParts = createParts(
  colorSwatchPickerPrimitive,
  colorSwatchPickerTags,
  groupField,
  (props) => {
    const picker = useOptionalColorPickerRootContext()
    const direction = useDirection()
    // The names' transparency is formatted in en-US while hydrating when no locale is given.
    const formatLocale = useFormatLocale(() => props.locale)
    return () => ({
      direction: direction(),
      formatLocale: formatLocale(),
      picker: picker?.model,
      pickerActions: picker?.actions,
    })
  },
)

/**
 * A radio group of preset colors, checked by parsed equality. Inside `ColorPicker.Root` it reads
 * and sets the picker's color and renders no hidden input of its own.
 * Renders a `<div>` element (and a hidden `<input>` beside it outside a picker).
 *
 * Documentation: [Base UI Color Swatch Picker](https://base-ui.com/react/components/color-swatch-picker)
 */
export function ColorSwatchPickerRoot(props: ColorSwatchPickerRootProps): JSX.Element {
  return createComponent(colorSwatchPickerParts.Root, props as never)
}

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

export type ColorSwatchPickerRootChangeEventReason = ColorSwatchPickerChangeReason
export type ColorSwatchPickerRootChangeEventDetails =
  CoreChangeEventDetails<ColorSwatchPickerRootChangeEventReason>

export interface ColorSwatchPickerRootProps
  extends
    PartProps<ColorSwatchPickerRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'value' | 'form'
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
    | ((value: string | null, eventDetails: ColorSwatchPickerRootChangeEventDetails) => void)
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
  inputRef?: RefInput<HTMLInputElement>
  id?: string | undefined
  /**
   * The items of the swatch picker.
   */
  children?: JSX.Element
}

export namespace ColorSwatchPickerRoot {
  export type State = ColorSwatchPickerRootState
  export type Props = ColorSwatchPickerRootProps
  export type ChangeEventReason = ColorSwatchPickerRootChangeEventReason
  export type ChangeEventDetails = ColorSwatchPickerRootChangeEventDetails
}
