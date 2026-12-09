<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerErrorProps,
  } from '@hamur/ui-svelte/media-player'
  import { mediaPlayerErrorClassName } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MediaPlayerErrorProps & { class?: ClassValue } = $props()
</script>

<MediaPlayerPrimitive.Error
  bind:ref
  data-slot="media-player-error"
  class={cn(mediaPlayerErrorClassName, className)}
  {...restProps}
/>
