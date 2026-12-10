<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerVolumeThumbProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerSliderThumbClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerVolumeThumbProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.VolumeThumb
  bind:ref
  data-slot="media-player-volume-thumb"
  class={cn(mediaPlayerSliderThumbClassName, className)}
  {...restProps}
/>
