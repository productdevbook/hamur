import { createMemo, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  REASONS,
  getColorChannelFormatOptions,
  getColorChannelState,
  setColorPickerChannel,
} from '@hamur/ui-core'
import type { ColorChannel, ColorPickerChangeReason } from '@hamur/ui-core'
import { createColorPickerPartDetails } from '@hamur/ui-dom'
import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
import { FieldRootContext, LabelableRootContext } from '../internals/field'
import { NumberFieldRoot } from '../number-field/NumberFieldRoot'
import { NumberFieldInput } from '../number-field/NumberFieldInput'
import type { NumberFieldInputProps, NumberFieldInputState } from '../number-field/NumberFieldInput'
import { usePickerInstance, usePickerModel } from './context'

const REASON_MAP: Record<string, ColorPickerChangeReason> = {
  [REASONS.keyboard]: REASONS.keyboard,
  [REASONS.inputBlur]: REASONS.inputBlur,
  [REASONS.inputPaste]: REASONS.inputPaste,
}

const renderChildren = (props: { children?: unknown }) => props.children as any

/**
 * A number input for one channel, with NumberField's keys and parsing, clamped to the channel's
 * range when it is committed. It submits nothing of its own.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export function ColorPickerChannelInput(props: ColorPickerChannelInputProps): JSX.Element {
  const instance = usePickerInstance()
  const model = usePickerModel(instance)
  const actions = () => (instance.api as unknown as ColorPickerApi).actions
  const channelState = createMemo(() =>
    getColorChannelState(model(), props.channel, {
      step: props.step,
      largeStep: props.largeStep,
    }),
  )
  const named = () => props['aria-label'] != null || props['aria-labelledby'] != null

  const onValueChange = (value: number | null, details: NumberFieldRoot.ChangeEventDetails) => {
    const reason = REASON_MAP[details.reason]
    // Typed text and a cleared input wait for the commit (blur), as Input's text does.
    if (value == null || reason === undefined) {
      return
    }
    untrack(() => {
      const color = setColorPickerChannel(model(), props.channel, value)
      if (
        !actions().setColor(
          color,
          createColorPickerPartDetails(reason, color, details.event, props.channel),
        )
      ) {
        details.cancel()
      }
    })
  }

  const inputProps = merge(
    {
      get 'aria-label'() {
        return named() ? undefined : model().labels[props.channel]
      },
    },
    omit(props, 'channel', 'step', 'largeStep', 'smallStep', 'format'),
  ) as NumberFieldInputProps

  return (
    <FieldRootContext value={null}>
      <LabelableRootContext value={null}>
        <NumberFieldRoot
          render={renderChildren}
          value={channelState().value}
          min={channelState().range.min}
          max={channelState().range.max}
          step={channelState().range.step}
          largeStep={channelState().range.largeStep}
          smallStep={props.smallStep ?? channelState().range.step / 10}
          format={props.format ?? getColorChannelFormatOptions(props.channel)}
          locale={model().locale}
          disabled={model().disabled}
          readOnly={model().readOnly}
          onValueChange={onValueChange}
          onValueCommitted={(value, details) => {
            if (value != null) {
              actions().commit(REASON_MAP[details.reason] ?? REASONS.none, details.event)
            }
          }}
        >
          <NumberFieldInput {...inputProps} />
        </NumberFieldRoot>
      </LabelableRootContext>
    </FieldRootContext>
  )
}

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
