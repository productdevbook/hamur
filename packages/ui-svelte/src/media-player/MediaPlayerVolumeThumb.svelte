<script lang="ts">
  import { getMediaPlayerVolumeValueText } from '@hamur/ui-core'
  import {
    getMediaPlayerLocale,
    getMediaPlayerOptionLabels,
    getMediaPlayerSnapshot,
  } from '@hamur/ui-dom/media-player-primitive'
  import SliderThumb from '../slider/parts/SliderThumb.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { requireMediaPlayer } from './mediaPlayerParts.svelte'
  import type { MediaPlayerVolumeThumbProps } from './types'

  /**
   * The volume slider's thumb, with a native `<input type="range">` named "Volume" whose value
   * text is the locale's percent, or "Muted". Renders a `<div>`.
   */
  let {
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    disabled = false,
    ref = $bindable(null),
    ...rest
  }: MediaPlayerVolumeThumbProps = $props()

  const instance = requireMediaPlayer('VolumeThumb')
  const label = useSelect(instance, (_, options) => getMediaPlayerOptionLabels(options.labels).volume)
  const valueText = useSelect(instance, (state, options) => {
    const snapshot = getMediaPlayerSnapshot(state, options)
    return getMediaPlayerVolumeValueText({
      volume: snapshot.volume,
      muted: snapshot.muted,
      labels: getMediaPlayerOptionLabels(options.labels),
      locale: getMediaPlayerLocale(state, options),
    })
  })
</script>

<SliderThumb
  aria-label={ariaLabel ?? (ariaLabelledBy ? undefined : label.value)}
  aria-labelledby={ariaLabelledBy}
  aria-valuetext={valueText.value}
  {disabled}
  {...rest}
  bind:ref
/>
