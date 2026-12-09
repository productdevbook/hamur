<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerVolumeTrackProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerSliderTrackClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerVolumeTrackProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.VolumeTrack
  bind:ref
  data-slot="media-player-volume-track"
  class={cn(mediaPlayerSliderTrackClassName, className)}
  {...restProps}
/>
