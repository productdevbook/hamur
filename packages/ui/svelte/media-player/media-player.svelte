<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerRootProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerRootProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.Root
  bind:ref
  data-slot="media-player"
  class={cn(mediaPlayerClassName, className)}
  {...restProps}
/>
