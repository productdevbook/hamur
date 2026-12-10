<script lang="ts">
  import { getMediaPlayerSnapshot } from '@hamur/ui-dom/media-player-primitive'
  import { getMediaPlayerVolumeValues } from '@hamur/ui-dom'
  import type { MediaPlayerApi } from '@hamur/ui-dom/media-player-primitive'
  import SliderRoot from '../slider/parts/SliderRoot.svelte'
  import type { SliderRootChangeEventDetails } from '../slider/types'
  import { useSelect } from '../internals/primitive.svelte'
  import { requireMediaPlayer } from './mediaPlayerParts.svelte'
  import type { MediaPlayerVolumeProps } from './types'

  /**
   * The volume slider: Slider's Root from 0 to 1, at 0 while muted. Disabled with
   * `data-unavailable` where the volume cannot be set. Renders a `<div>`.
   */
  let {
    onValueChange,
    disabled: disabledProp = false,
    orientation = 'horizontal',
    step = 0.05,
    largeStep = 0.1,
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
  }: MediaPlayerVolumeProps = $props()

  const instance = requireMediaPlayer('Volume')
  const snapshot = useSelect(instance, getMediaPlayerSnapshot)
  const disabled = useSelect(instance, (_, options) => options.disabled)
  const values = $derived(getMediaPlayerVolumeValues(snapshot.value))
  const controller = () => (instance.api as unknown as MediaPlayerApi).controller
</script>

<SliderRoot
  {...rest}
  {...values.unavailable ? { 'data-unavailable': '' } : undefined}
  bind:ref
  {orientation}
  {step}
  {largeStep}
  {thumbAlignment}
  min={0}
  max={1}
  value={values.value}
  disabled={disabledProp || disabled.value || values.off}
  onValueChange={(next: number, eventDetails: SliderRootChangeEventDetails) => {
    onValueChange?.(next, eventDetails)
    if (!eventDetails.isCanceled) {
      controller().changeVolume(next, eventDetails.reason, eventDetails.event)
    }
  }}
/>
