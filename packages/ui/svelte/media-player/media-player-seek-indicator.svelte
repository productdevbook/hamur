<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerSeekIndicatorProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerSliderIndicatorClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerSeekIndicatorProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.SeekIndicator
  bind:ref
  data-slot="media-player-seek-indicator"
  class={cn(mediaPlayerSliderIndicatorClassName, className)}
  {...restProps}
/>
