<script lang="ts">
  import type { HTMLImgAttributes } from "svelte/elements"
  import { useHead } from "@hamur/adapter-svelte"
  import { pictureAttributes } from "../runtime/index.ts"
  import { applyPlaceholder } from "../runtime/img.ts"
  import { picturePreloadLink, type PictureOptions } from "../runtime/picture.ts"

  type Props = PictureOptions & { fetchpriority?: "high" | "low" | "auto"; imgEl?: HTMLImageElement | null } & Omit<
      HTMLImgAttributes,
      keyof PictureOptions | "srcset" | "fetchpriority"
    >

  let { onload, onerror, imgEl = $bindable(null), ...props }: Props = $props()
  let isLoaded = $state(false)
  const parts = $derived(pictureAttributes(props))
  const img = $derived({
    ...applyPlaceholder(parts.img, props, isLoaded),
    onload: (event: Event) => {
      isLoaded = true
      ;(onload as ((event: Event) => void) | null | undefined)?.(event)
    },
    onerror: (event: Event) => {
      isLoaded = false
      ;(onerror as ((event: Event) => void) | null | undefined)?.(event)
    },
  })
  if (props.preload) useHead(() => ({ link: [picturePreloadLink(parts)] }))
</script>

{#if parts.sources.length === 0}
  <img {...img} bind:this={imgEl} />
{:else}
  <picture>
    {#each parts.sources as source (source.type)}
      <source {...source} />
    {/each}
    <img {...img} bind:this={imgEl} />
  </picture>
{/if}
