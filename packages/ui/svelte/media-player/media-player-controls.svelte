<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerControlsProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerControlsClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerControlsProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.Controls
  bind:ref
  data-slot="media-player-controls"
  class={cn(mediaPlayerControlsClassName, className)}
  {...restProps}
/>
