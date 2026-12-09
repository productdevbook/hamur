<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerSeekThumbProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerSliderThumbClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerSeekThumbProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.SeekThumb
  bind:ref
  data-slot="media-player-seek-thumb"
  class={cn(mediaPlayerSliderThumbClassName, className)}
  {...restProps}
/>
