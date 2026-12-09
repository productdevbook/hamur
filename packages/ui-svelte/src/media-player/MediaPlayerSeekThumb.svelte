<script lang="ts">
  import { getMediaPlayerSeekValueText } from '@hamur/ui-core'
  import {
    getMediaPlayerLocale,
    getMediaPlayerOptionLabels,
    getMediaPlayerSnapshot,
  } from '@hamur/ui-dom/media-player-primitive'
  import { getMediaPlayerSeekValues } from '@hamur/ui-dom'
  import SliderThumb from '../slider/parts/SliderThumb.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { requireMediaPlayer } from './mediaPlayerParts.svelte'
  import type { MediaPlayerSeekThumbProps } from './types'

  /**
   * The seek bar's thumb, with a native `<input type="range">` named "Seek" whose value text is
   * "{current} of {duration}". Renders a `<div>`.
   */
  let {
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    disabled = false,
    ref = $bindable(null),
    ...rest
  }: MediaPlayerSeekThumbProps = $props()

  const instance = requireMediaPlayer('SeekThumb')
  const label = useSelect(instance, (_, options) => getMediaPlayerOptionLabels(options.labels).seek)
  const valueText = useSelect(instance, (state, options) => {
    const snapshot = getMediaPlayerSnapshot(state, options)
    return getMediaPlayerSeekValueText({
      currentTime: getMediaPlayerSeekValues(snapshot).shownTime,
      duration: snapshot.duration,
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
