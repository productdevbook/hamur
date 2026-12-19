<script lang="ts">
  import type { Snippet } from "svelte"
  import type { HTMLImgAttributes } from "svelte/elements"
  import { useHead } from "@hamur/adapter-svelte"
  import { imgAttributes } from "../runtime/index.ts"
  import {
    applyPlaceholder,
    createImgEvents,
    imagePreloadLink,
    watchImage,
    type ImgOptions,
    type ImgState,
  } from "../runtime/img.ts"

  type Props = ImgOptions & {
    fetchpriority?: "high" | "low" | "auto"
    children?: Snippet<[ImgState]>
    imgEl?: HTMLImageElement | null
  } & Omit<HTMLImgAttributes, keyof ImgOptions | "srcset" | "fetchpriority" | "children">

  let { children, onload, onerror, imgEl = $bindable(null), ...props }: Props = $props()
  let isLoaded = $state(false)
  const events = createImgEvents(
    () => ({
      load: (onload ?? undefined) as ((event: Event) => void) | undefined,
      error: (onerror ?? undefined) as ((event: Event) => void) | undefined,
    }),
    (value) => (isLoaded = value),
  )
  if (props.preload) useHead(() => ({ link: [imagePreloadLink(imgAttributes(props))] }))
  const attrs: Record<string, unknown> = $derived({
    ...applyPlaceholder(imgAttributes(props), props, isLoaded),
    onload: events.load,
    onerror: events.error,
  })
  $effect(() => {
    if (children) return watchImage(attrs, events)
  })
</script>

{#if children}
  {@render children({ imgAttrs: attrs, src: String(attrs.src), isLoaded })}
{:else}
  <img {...attrs} bind:this={imgEl} />
{/if}
