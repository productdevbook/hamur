<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerMediaProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerMediaClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerMediaProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.Media
  bind:ref
  data-slot="media-player-media"
  class={cn(mediaPlayerMediaClassName, className)}
  {...restProps}
/>
