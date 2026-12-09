<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerSeekProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerSeekClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerSeekProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.Seek
  bind:ref
  data-slot="media-player-seek"
  class={cn(mediaPlayerSeekClassName, className)}
  {...restProps}
/>
