<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerSeekControlProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerSliderControlClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerSeekControlProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.SeekControl
  bind:ref
  data-slot="media-player-seek-control"
  class={cn(mediaPlayerSliderControlClassName, className)}
  {...restProps}
/>
