<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerVolumeProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerVolumeClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerVolumeProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.Volume
  bind:ref
  data-slot="media-player-volume"
  class={cn(mediaPlayerVolumeClassName, className)}
  {...restProps}
/>
