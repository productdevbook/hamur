'use client'
import * as React from 'react'
import type {
  Color,
  ColorFormat,
  ColorGamut,
  ColorPickerChangeReason,
  ColorPickerLabels,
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
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { useStableCallback } from '@hamur/ui-utils/useStableCallback'
import type { BaseUIComponentProps } from '../../internals/types'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/createBaseUIEventDetails'
import {
  createParts,
  holdWrites,
  instanceContext,
  memo,
  rootId,
  usePart,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { NOOP } from '../../internals/noop'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { getHiddenInputType } from '../../internals/getHiddenInputType'
import { useFormatLocale } from '../../utils/useFormatLocale'
import { PopoverRoot } from '../../popover/root/PopoverRoot'
import type { PopoverRootActions } from '../../popover/root/PopoverRoot'
import { usePopoverRootContext } from '../../popover/root/PopoverRootContext'
import type { PopoverRootContext } from '../../popover/root/PopoverRootContext'
import type { FieldRootState } from '../../field/root/FieldRoot'

const linkOf = memo((instance: AnyInstance) => new ColorPickerFieldLink(instance))
const popupOf = memo((store: PopoverRootContext) => () => store.context.popupRef.current)

/** The input the Field validates and the form submits, beside the Root. */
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
    'hiddenInput',
    { ref, type, onChange: NOOP, suppressHydrationWarning: true },
    'input',
  )
}

/** The Root's Field side and its hidden input after it. */
const pickerField: RootCapability = (instance, _options, props) => {
  const { inputRef, ...rest } = props
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const model = useSelect(instance, getColorPickerModelOf as never)
  const link = linkOf(instance)
  const input = {
    id: (rest.id as string | undefined) ?? `base-ui-${rootId(instance)}`,
    field,
    form,
    labelable,
    scope: undefined,
  } as never
  holdWrites(instance, () => link.write(input))
  return {
    props: rest,
    after: <HiddenInput instance={instance} inputRef={inputRef as React.Ref<HTMLInputElement>} />,
    commit: () => link.sync(input),
    deps: [rest.id, model, field, form, labelable],
  }
}

const parts = createParts(colorPickerPrimitive, colorPickerTags, pickerField)
const RootPart = parts.Root as React.FC<Record<string, unknown>>
const RootContext = instanceContext(colorPickerPrimitive)

/** Keeps the Root's instance for the popup's open change, which runs outside it. */
function Capture(props: { instanceRef: React.MutableRefObject<AnyInstance | null> }) {
  props.instanceRef.current = React.useContext(RootContext)
  return null
}

function ColorPickerRootImpl(
  props: Record<string, unknown> & {
    instanceRef: React.MutableRefObject<AnyInstance | null>
    children?: React.ReactNode
  },
) {
  const { instanceRef, children, ...rest } = props
  const store = usePopoverRootContext()
  const open = store.useState('open')
  const direction = useDirection()
  const formatLocale = useFormatLocale(rest.locale as Intl.LocalesArgument | undefined)
  return (
    <RootPart
      {...rest}
      open={open}
      direction={direction}
      formatLocale={formatLocale}
      ariaLabel={rest['aria-label']}
      ariaLabelledBy={rest['aria-labelledby']}
      getPopup={popupOf(store)}
    >
      <Capture instanceRef={instanceRef} />
      {children}
    </RootPart>
  )
}

/**
 * Groups all parts of the color picker and holds the color. With a `Trigger` the editor parts
 * live in a popup; without one they render inline.
 * Renders a `<div>` element and a hidden `<input>` beside it.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerRoot = function ColorPickerRoot(componentProps: ColorPickerRoot.Props) {
  const {
    open,
    defaultOpen = false,
    onOpenChange,
    onOpenChangeComplete,
    actionsRef,
    modal = false,
    ...rest
  } = componentProps
  const instanceRef = React.useRef<AnyInstance | null>(null)

  const handleOpenChange = useStableCallback(
    (nextOpen: boolean, details: ColorPickerRoot.OpenChangeEventDetails) => {
      const instance = instanceRef.current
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
      onOpenChange?.(nextOpen, details)
    },
  )

  return (
    <PopoverRoot
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={handleOpenChange as never}
      onOpenChangeComplete={onOpenChangeComplete}
      actionsRef={actionsRef}
      modal={modal}
    >
      <ColorPickerRootImpl {...(rest as Record<string, unknown>)} instanceRef={instanceRef} />
    </PopoverRoot>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorPickerRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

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

export interface ColorPickerRootProps extends Omit<
  BaseUIComponentProps<'div', ColorPickerRootState>,
  'defaultValue' | 'onChange'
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
    | ((value: string | null, eventDetails: ColorPickerRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when an interaction ends: a pointer release, a key press, an Input or
   * ChannelInput commit, a swatch press or an eyedropper pick.
   */
  onValueCommitted?:
    | ((value: string | null, eventDetails: ColorPickerRoot.CommitEventDetails) => void)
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
    | ((open: boolean, eventDetails: ColorPickerRoot.OpenChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the popup opens or closes.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions: `unmount` and `close`.
   */
  actionsRef?: React.RefObject<PopoverRootActions | null> | undefined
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
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export type ColorPickerRootChangeEventReason = ColorPickerChangeReason
export type ColorPickerRootChangeEventDetails =
  BaseUIChangeEventDetails<ColorPickerRoot.ChangeEventReason> & {
    /** The working color after the change; `null` when the color was cleared. */
    color: WorkingColor | null
    /** The channel that changed, when one did. */
    channel: string | undefined
  }
export type ColorPickerRootCommitEventReason = ColorPickerChangeReason
export type ColorPickerRootCommitEventDetails =
  BaseUIGenericEventDetails<ColorPickerRoot.CommitEventReason> & {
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
export type ColorPickerRootOpenChangeEventDetails =
  BaseUIChangeEventDetails<ColorPickerRoot.OpenChangeEventReason> & {
    preventUnmountOnClose: () => void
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
