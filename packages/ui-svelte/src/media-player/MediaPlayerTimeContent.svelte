<script lang="ts">
  import type { MediaPlayerTimeType } from '@hamur/ui-core'
  import { getMediaPlayerTimeText } from '@hamur/ui-dom/media-player-primitive'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import MediaPlayerTimeDrawn from './parts/MediaPlayerTimeDrawn.svelte'
  import MediaPlayerTimeSpoken from './parts/MediaPlayerTimeSpoken.svelte'

  let { type }: { children?: unknown; type?: MediaPlayerTimeType | undefined } = $props()
  const instance = useInstance('media-player')!
  const spoken = useSelect(instance, (state, options) => getMediaPlayerTimeText(state, options, type).spoken)
  const drawn = useSelect(instance, (state, options) => getMediaPlayerTimeText(state, options, type).drawn)
</script>

<MediaPlayerTimeSpoken>{spoken.value}</MediaPlayerTimeSpoken><MediaPlayerTimeDrawn
  >{drawn.value}</MediaPlayerTimeDrawn
>
