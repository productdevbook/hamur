<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerTimeProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerTimeClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerTimeProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.Time
  bind:ref
  data-slot="media-player-time"
  class={cn(mediaPlayerTimeClassName, className)}
  {...restProps}
/>
