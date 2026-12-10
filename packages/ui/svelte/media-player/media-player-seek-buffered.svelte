<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerSeekBufferedProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerSeekBufferedClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerSeekBufferedProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.SeekBuffered
  bind:ref
  data-slot="media-player-seek-buffered"
  class={cn(mediaPlayerSeekBufferedClassName, className)}
  {...restProps}
/>
