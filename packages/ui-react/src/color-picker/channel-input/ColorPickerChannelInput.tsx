'use client'
import * as React from 'react'
import {
  REASONS,
  getColorChannelFormatOptions,
  getColorChannelState,
  setColorPickerChannel,
} from '@hamur/ui-core'
import type { ColorChannel, ColorPickerChangeReason } from '@hamur/ui-core'
import { createColorPickerPartDetails } from '@hamur/ui-dom'
import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
import { NumberFieldRoot } from '../../number-field/root/NumberFieldRoot'
import { NumberFieldInput } from '../../number-field/input/NumberFieldInput'
import type {
  NumberFieldInputProps,
  NumberFieldInputState,
} from '../../number-field/input/NumberFieldInput'
import {
  DEFAULT_FIELD_ROOT_CONTEXT,
  FieldRootContext,
} from '../../internals/field-root-context/FieldRootContext'
import {
  DEFAULT_LABELABLE_CONTEXT,
  LabelableContext,
} from '../../internals/labelable-provider/LabelableContext'
import { usePickerInstance, usePickerModel } from '../utils/colorPickerParts'

const REASON_MAP: Record<string, ColorPickerChangeReason> = {
  [REASONS.keyboard]: REASONS.keyboard,
  [REASONS.inputBlur]: REASONS.inputBlur,
  [REASONS.inputPaste]: REASONS.inputPaste,
}

const renderChildren = (props: { children?: React.ReactNode }) => (
  <React.Fragment>{props.children}</React.Fragment>
)

/**
 * A number input for one channel, with NumberField's keys and parsing, clamped to the channel's
 * range when it is committed. It submits nothing of its own.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerChannelInput = React.forwardRef(function ColorPickerChannelInput(
  componentProps: ColorPickerChannelInput.Props,
  forwardedRef: React.ForwardedRef<HTMLInputElement>,
) {
  const { channel, step, largeStep, smallStep, format, ...elementProps } = componentProps
  const instance = usePickerInstance()
  const model = usePickerModel(instance)
  const actions = () => (instance.api as unknown as ColorPickerApi).actions
  const state = getColorChannelState(model, channel, { step, largeStep })
  const named = elementProps['aria-label'] != null || elementProps['aria-labelledby'] != null

  return (
    <FieldRootContext.Provider value={DEFAULT_FIELD_ROOT_CONTEXT}>
      <LabelableContext.Provider value={DEFAULT_LABELABLE_CONTEXT}>
        <NumberFieldRoot
          render={renderChildren}
          value={state.value}
          min={state.range.min}
          max={state.range.max}
          step={state.range.step}
          largeStep={state.range.largeStep}
          smallStep={smallStep ?? state.range.step / 10}
          format={format ?? getColorChannelFormatOptions(channel)}
          locale={model.locale}
          disabled={model.disabled}
          readOnly={model.readOnly}
          onValueChange={(value, details) => {
            const reason = REASON_MAP[details.reason]
            // Typed text and a cleared input wait for the commit (blur), as Input's text does.
            if (value == null || reason === undefined) {
              return
            }
            const color = setColorPickerChannel(model, channel, value)
            if (
              !actions().setColor(
                color,
                createColorPickerPartDetails(reason, color, details.event, channel),
              )
            ) {
              details.cancel()
            }
          }}
          onValueCommitted={(value, details) => {
            if (value != null) {
              actions().commit(REASON_MAP[details.reason] ?? REASONS.none, details.event)
            }
          }}
        >
          <NumberFieldInput
            aria-label={named ? undefined : model.labels[channel]}
            {...elementProps}
            ref={forwardedRef}
          />
        </NumberFieldRoot>
      </LabelableContext.Provider>
    </FieldRootContext.Provider>
  )
})

export interface ColorPickerChannelInputState extends NumberFieldInputState {}

export interface ColorPickerChannelInputProps extends NumberFieldInputProps {
  /**
   * The channel the input shows and changes.
   */
  channel: ColorChannel
  /**
   * The step of the arrow keys. The channel's own by default.
   */
  step?: number | undefined
  /**
   * The step with Shift and Page Up or Page Down. The channel's own by default.
   */
  largeStep?: number | undefined
  /**
   * The step with Alt (or Meta). A tenth of the step by default.
   */
  smallStep?: number | undefined
  /**
   * The `Intl.NumberFormat` options of the number. Degrees for hue, percent for saturation,
   * brightness, lightness and alpha by default.
   */
  format?: Intl.NumberFormatOptions | undefined
}

export namespace ColorPickerChannelInput {
  export type State = ColorPickerChannelInputState
  export type Props = ColorPickerChannelInputProps
}
