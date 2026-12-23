<script lang="ts">
  import Image from './parts/AnimatedImageImage.svelte'
  import Picture from './parts/AnimatedImagePicture.svelte'
  import Source from './parts/AnimatedImageSource.svelte'
  import type { AnimatedImageImageProps } from './types'

  let {
    ref = $bindable(null),
    stillSrc,
    ...rest
  }: AnimatedImageImageProps & { ref?: HTMLElementTagNameMap['img'] | null | undefined } = $props()
</script>

{#if stillSrc}
  <Picture><Source {stillSrc} /><Image bind:ref {stillSrc} {...rest} /></Picture>
{:else}
  <Image bind:ref {...rest} />
{/if}
