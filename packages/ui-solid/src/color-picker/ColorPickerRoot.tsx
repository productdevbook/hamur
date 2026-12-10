import {
  createComponent,
  createEffect,
  createRenderEffect,
  merge,
  omit,
  onCleanup,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  Color,
  ColorFormat,
  ColorGamut,
  ColorPickerChangeReason,
  ColorPickerLabels,
  FieldRootState,
  WorkingColor,
  WorkingColorSpace,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  ColorPickerFieldLink,
  colorPickerPrimitive,
  colorPickerTags,
  getColorPickerModelOf,
} from '@hamur/ui-dom/color-picker'
import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import type { PartProps } from '../internals/Element'
import { useDirection } from '../internals/direction'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, usePart, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { getHiddenInputType } from '../internals/popups/valuePopup'
import { useFormatLocale } from '../internals/range'
import type { RefInput } from '../internals/refs'
import { PopoverRoot } from '../popover/PopoverRoot'
import type { PopoverRootActions } from '../popover/PopoverRoot'
import { usePopoverRootContext } from '../popover/context'
import type { PopoverChangeEventDetails } from '../popover/context'
/** The input the Field validates and the form submits, beside the Root. */
function HiddenInput(props: { instance: AnyInstance; inputRef: RefInput<HTMLInputElement> }) {
  const field = useFieldContext()
  const options = props.instance.options as { name?: string; required: boolean }
  onCleanup(() => {
    field.validation.inputRef.current = null
  })
  return usePart(
    props.instance,
    'hiddenInput',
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
      ref: [field.validation.inputRef, props.inputRef],
    },
    'input',
  )
}

/** The Root's Field side and its hidden input after it. */
const pickerField: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const model = useSelect(instance, getColorPickerModelOf as never)
  const link = new ColorPickerFieldLink(instance)
  const id = useBaseUiId(() => props.id as string | undefined)
  const input = {
    get id() {
      return id()
    },
    field,
    form,
    labelable,
    scope: undefined,
  } as unknown as GroupFieldInput
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () => [fieldStateOf(field, input.id, undefined), labelable.labelId, describedBy()] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        input.id,
        model(),
        options.disabled,
        options.name,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  // The instance for the popup's open change, which runs outside the Root.
  const holder = props.instanceRef as { current: AnyInstance | null } | undefined
  if (holder) holder.current = instance
  return {
    props: omit(props, 'inputRef', 'instanceRef'),
    after: () => createComponent(HiddenInput, { instance, inputRef: options.inputRef }),
  }
}

const parts = createParts(colorPickerPrimitive, colorPickerTags, pickerField, (props) => {
  const direction = useDirection()
  const store = usePopoverRootContext()
  const open = store.use<boolean>('open')
  // The numbers are formatted in en-US while hydrating when no locale is given.
  const formatLocale = useFormatLocale(() => props.locale)
  return () => ({
    open: open(),
    direction: direction(),
    formatLocale: formatLocale(),
    ariaLabel: props['aria-label'],
    ariaLabelledBy: props['aria-labelledby'],
    getPopup: () => store.context.popupRef.current,
  })
})

/**
 * Groups all parts of the color picker and holds the color. With a `Trigger` the editor parts
 * live in a popup; without one they render inline.
 * Renders a `<div>` element and a hidden `<input>` beside it.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export function ColorPickerRoot(props: ColorPickerRootProps): JSX.Element {
  const holder: { current: AnyInstance | null } = { current: null }

  const handleOpenChange = (nextOpen: boolean, details: ColorPickerRootOpenChangeEventDetails) => {
    const instance = holder.current
    if (instance) {
      if (
        nextOpen &&
        getColorPickerModelOf(instance.state as never, instance.options as never).disabled
      ) {
        details.cancel()
        return
      }
      if (!nextOpen) (instance.api as unknown as ColorPickerApi).flushInputs(details.event)
    }
    untrack(() => props.onOpenChange)?.(nextOpen, details)
  }

  return (
    <PopoverRoot
      open={props.open}
      defaultOpen={props.defaultOpen ?? false}
      onOpenChange={handleOpenChange as never}
      onOpenChangeComplete={props.onOpenChangeComplete}
      actionsRef={props.actionsRef}
      modal={props.modal ?? false}
    >
      {createComponent(
        parts.Root,
        merge(
          omit(
            props,
            'open',
            'defaultOpen',
            'onOpenChange',
            'onOpenChangeComplete',
            'actionsRef',
            'modal',
          ),
          { instanceRef: holder },
        ) as never,
      )}
    </PopoverRoot>
  )
}

export interface ColorPickerRootState extends FieldRootState {
  /**
   * Whether the user should be unable to change the color.
   */
  readOnly: boolean
  /**
   * Whether the user must choose a color before submitting a form.
   */
  required: boolean
  /**
   * Whether there is no color (the value is `null`).
   */
  empty: boolean
}

export type ColorPickerRootChangeEventReason = ColorPickerChangeReason
export type ColorPickerRootChangeEventDetails =
  CoreChangeEventDetails<ColorPickerRootChangeEventReason> & {
    /** The working color after the change; `null` when the color was cleared. */
    color: WorkingColor | null
    /** The channel that changed, when one did. */
    channel: string | undefined
  }
export type ColorPickerRootCommitEventReason = ColorPickerChangeReason
export interface ColorPickerRootCommitEventDetails {
  reason: ColorPickerRootCommitEventReason
  event: Event
  /** The working color. */
  color: WorkingColor | null
}
export type ColorPickerRootOpenChangeEventReason =
  | 'trigger-press'
  | 'outside-press'
  | 'escape-key'
  | 'close-press'
  | 'focus-out'
  | 'imperative-action'
  | 'none'
export type ColorPickerRootOpenChangeEventDetails = PopoverChangeEventDetails & {
  reason: ColorPickerRootOpenChangeEventReason
}

export interface ColorPickerRootProps
  extends
    PartProps<ColorPickerRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'value' | 'form'
    > {
  /**
   * The color, any CSS color string, or `null` for no color. Use when controlled.
   */
  value?: string | null | undefined
  /**
   * The color when the component is initially rendered. Use when uncontrolled.
   * @default null
   */
  defaultValue?: string | null | undefined
  /**
   * Event handler called when the color changes, with the color in `format`. It runs only when
   * that string differs; `eventDetails.color` is the working color and `eventDetails.channel` the
   * channel that changed.
   */
  onValueChange?:
    | ((value: string | null, eventDetails: ColorPickerRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when an interaction ends: a pointer release, a key press, an Input or
   * ChannelInput commit, a swatch press or an eyedropper pick.
   */
  onValueCommitted?:
    | ((value: string | null, eventDetails: ColorPickerRootCommitEventDetails) => void)
    | undefined
  /**
   * The format of the emitted and submitted string.
   * @default 'hex'
   */
  format?: ColorFormat | undefined
  /**
   * The space the Area, the sliders and the Wheel work in.
   * @default 'hsv'
   */
  colorSpace?: WorkingColorSpace | undefined
  /**
   * With `colorSpace="oklch"`, the gamut the controls map the color into.
   * @default 'srgb'
   */
  gamut?: ColorGamut | undefined
  /**
   * Whether the popup is open. Use when controlled. Used only with a `Trigger`.
   */
  open?: boolean | undefined
  /**
   * Whether the popup is initially open. Use when uncontrolled.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the popup opens or closes.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: ColorPickerRootOpenChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the popup opens or closes.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions: `unmount` and `close`.
   */
  actionsRef?: { current: PopoverRootActions | null } | undefined
  /**
   * Whether the rest of the page is inert while the popup is open.
   * @default false
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the color. The inputs stay focusable and the
   * value is submitted.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a color before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * The texts, in English by default: the channel names, the value text templates, the color
   * name words, the Trigger, EyeDropper and Input names.
   */
  labels?: Partial<ColorPickerLabels> | undefined
  /**
   * Names a color (in value texts, swatches and the Trigger) in place of the generated name.
   */
  getColorName?: ((color: Color) => string) | undefined
  /**
   * The locale of the numbers in value texts and channel inputs.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * Identifies the field when a form is submitted.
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
   * The parts of the color picker.
   */
  children?: JSX.Element
}

export namespace ColorPickerRoot {
  export type State = ColorPickerRootState
  export type Props = ColorPickerRootProps
  export type ChangeEventReason = ColorPickerRootChangeEventReason
  export type ChangeEventDetails = ColorPickerRootChangeEventDetails
  export type CommitEventReason = ColorPickerRootCommitEventReason
  export type CommitEventDetails = ColorPickerRootCommitEventDetails
  export type OpenChangeEventReason = ColorPickerRootOpenChangeEventReason
  export type OpenChangeEventDetails = ColorPickerRootOpenChangeEventDetails
  export type Labels = ColorPickerLabels
}
