<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerVolumeControlProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerSliderControlClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerVolumeControlProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.VolumeControl
  bind:ref
  data-slot="media-player-volume-control"
  class={cn(mediaPlayerSliderControlClassName, className)}
  {...restProps}
/>
