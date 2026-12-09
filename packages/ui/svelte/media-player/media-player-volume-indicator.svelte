<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerVolumeIndicatorProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerSliderIndicatorClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerVolumeIndicatorProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.VolumeIndicator
  bind:ref
  data-slot="media-player-volume-indicator"
  class={cn(mediaPlayerSliderIndicatorClassName, className)}
  {...restProps}
/>
