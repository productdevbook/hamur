<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerSeekTrackProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerSliderTrackClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerSeekTrackProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.SeekTrack
  bind:ref
  data-slot="media-player-seek-track"
  class={cn(mediaPlayerSliderTrackClassName, className)}
  {...restProps}
/>
