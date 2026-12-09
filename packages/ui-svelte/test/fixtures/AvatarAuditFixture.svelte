<script lang="ts">
  import { untrack } from 'svelte'
  import { Avatar } from '../../src/avatar'

  let {
    root = {},
    image = {},
    fallback = {},
    showImage = true,
    showFallback = true,
    renderImage = false,
    record = (_: string, __: unknown) => {},
  }: {
    root?: Record<string, unknown>
    image?: Record<string, unknown>
    fallback?: Record<string, unknown>
    showImage?: boolean
    showFallback?: boolean
    renderImage?: boolean
    record?: (name: string, value: unknown) => void
  } = $props()
  let rootRef = $state<HTMLElement | null>(null)
  let imageRef = $state<HTMLElement | null>(null)
  let fallbackRef = $state<HTMLElement | null>(null)
  $effect(() => {
    const refs = { root: rootRef, image: imageRef, fallback: fallbackRef }
    untrack(() => record('refs', refs))
  })
</script>

{#snippet picture(props: Record<string, any>, state: any)}
  <img data-rendered={state.imageLoadingStatus} {...props} />
{/snippet}

<Avatar.Root bind:ref={rootRef} data-testid="root" {...root}>
  {#if showImage}
    {#if renderImage}
      <Avatar.Image bind:ref={imageRef} data-testid="image" render={picture} {...image} />
    {:else}
      <Avatar.Image bind:ref={imageRef} data-testid="image" {...image} />
    {/if}
  {/if}
  {#if showFallback}
    <Avatar.Fallback bind:ref={fallbackRef} data-testid="fallback" {...fallback}>AC</Avatar.Fallback>
  {/if}
</Avatar.Root>
