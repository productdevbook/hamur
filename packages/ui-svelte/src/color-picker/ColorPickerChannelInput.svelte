<script lang="ts">
  import {
    REASONS,
    getColorChannelFormatOptions,
    getColorChannelState,
    setColorPickerChannel,
  } from '@hamur/ui-core'
  import type { ColorPickerChangeReason } from '@hamur/ui-core'
  import { createColorPickerPartDetails } from '@hamur/ui-dom'
  import type { RenderProps } from '../internals/primitive.svelte'
  import {
    provideDefaultFieldContext,
    provideDefaultLabelableContext,
  } from '../internals/internals.svelte'
  import NumberFieldInput from '../number-field/parts/NumberFieldInput.svelte'
  import NumberFieldRoot from '../number-field/parts/NumberFieldRoot.svelte'
  import type {
    NumberFieldRootChangeEventDetails,
    NumberFieldRootCommitEventDetails,
  } from '../number-field/types'
  import { useColorPickerBinding, useColorPickerInstance } from './colorPickerParts.svelte'
  import type { ColorPickerChannelInputProps } from './types'

  const REASON_MAP: Record<string, ColorPickerChangeReason> = {
    [REASONS.keyboard]: REASONS.keyboard,
    [REASONS.inputBlur]: REASONS.inputBlur,
    [REASONS.inputPaste]: REASONS.inputPaste,
  }

  /**
   * A number input for one channel, with NumberField's keys and parsing, clamped to the channel's
   * range when it is committed. It submits nothing of its own. Renders an `<input>`.
   */
  let {
    channel,
    step,
    largeStep,
    smallStep,
    format,
    ref = $bindable(null),
    ...rest
  }: ColorPickerChannelInputProps = $props()

  useColorPickerInstance()
  const root = useColorPickerBinding()!
  provideDefaultFieldContext()
  provideDefaultLabelableContext()

  const state = $derived(getColorChannelState(root.model, channel, { step, largeStep }))
  const named = $derived(rest['aria-label'] != null || rest['aria-labelledby'] != null)

  function onValueChange(value: number | null, details: NumberFieldRootChangeEventDetails) {
    const reason = REASON_MAP[details.reason]
    // Typed text and a cleared input wait for the commit (blur), as Input's text does.
    if (value == null || reason === undefined) {
      return
    }
    const color = setColorPickerChannel(root.model, channel, value)
    if (
      !root.actions.setColor(
        color,
        createColorPickerPartDetails(reason, color, details.event, channel),
      )
    ) {
      details.cancel()
    }
  }

  function onValueCommitted(value: number | null, details: NumberFieldRootCommitEventDetails) {
    if (value != null) {
      root.actions.commit(REASON_MAP[details.reason] ?? REASONS.none, details.event)
    }
  }
</script>

{#snippet passthrough(props: RenderProps)}{@render props.children?.()}{/snippet}

<NumberFieldRoot
  render={passthrough}
  value={state.value}
  min={state.range.min}
  max={state.range.max}
  step={state.range.step}
  largeStep={state.range.largeStep}
  smallStep={smallStep ?? state.range.step / 10}
  format={format ?? getColorChannelFormatOptions(channel)}
  locale={root.model.locale}
  disabled={root.model.disabled}
  readOnly={root.model.readOnly}
  {onValueChange}
  {onValueCommitted}
>
  <NumberFieldInput aria-label={named ? undefined : root.model.labels[channel]} {...rest} bind:ref />
</NumberFieldRoot>
