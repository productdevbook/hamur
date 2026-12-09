<script lang="ts">
  import { getMediaPlayerSnapshot } from '@hamur/ui-dom/media-player-primitive'
  import { getMediaPlayerSeekValues } from '@hamur/ui-dom'
  import type { MediaPlayerApi } from '@hamur/ui-dom/media-player-primitive'
  import SliderRoot from '../slider/parts/SliderRoot.svelte'
  import type { SliderRootChangeEventDetails, SliderRootCommitEventDetails } from '../slider/types'
  import { useSelect } from '../internals/primitive.svelte'
  import { requireMediaPlayer } from './mediaPlayerParts.svelte'
  import type { MediaPlayerSeekProps } from './types'

  /**
   * The seek bar: Slider's Root with the current time as its value and the duration as its
   * maximum. Disabled until the duration is known and while there is an error. Renders a `<div>`.
   */
  let {
    onValueChange,
    onValueCommitted,
    disabled: disabledProp = false,
    orientation = 'horizontal',
    step = 1,
    largeStep = 10,
    thumbAlignment = 'center',
    ref = $bindable(null),
    // Row 24: taken here so they do not reach the Slider, even when passed untyped.
    value: _value,
    defaultValue: _defaultValue,
    min: _min,
    max: _max,
    minStepsBetweenValues: _minSteps,
    thumbCollisionBehavior: _collision,
    name: _name,
    form: _form,
    format: _format,
    ...rest
  }: MediaPlayerSeekProps = $props()

  const instance = requireMediaPlayer('Seek')
  const snapshot = useSelect(instance, getMediaPlayerSnapshot)
  const disabled = useSelect(instance, (_, options) => options.disabled)
  const values = $derived(getMediaPlayerSeekValues(snapshot.value))
  const controller = () => (instance.api as unknown as MediaPlayerApi).controller
</script>

<SliderRoot
  {...rest}
  bind:ref
  {orientation}
  {step}
  {largeStep}
  {thumbAlignment}
  min={0}
  max={values.max}
  value={values.value}
  disabled={disabledProp || disabled.value || !values.available}
  onValueChange={(next: number, eventDetails: SliderRootChangeEventDetails) => {
    onValueChange?.(next, eventDetails)
    if (!eventDetails.isCanceled) {
      controller().changeSeek(next, eventDetails.reason)
    }
  }}
  onValueCommitted={(next: number, eventDetails: SliderRootCommitEventDetails) => {
    onValueCommitted?.(next, eventDetails)
    controller().commitSeek(next, eventDetails.reason)
  }}
/>
