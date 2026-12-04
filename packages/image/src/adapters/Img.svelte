<script lang="ts">
  import type { Snippet } from "svelte"
  import type { HTMLImgAttributes } from "svelte/elements"
  import { useHead } from "@hamur/adapter-svelte"
  import { imgAttributes } from "../runtime/index.ts"
  import { applyPlaceholder, imagePreloadLink, type ImgOptions, type ImgState } from "../runtime/img.ts"

  type Props = ImgOptions & {
    fetchpriority?: "high" | "low" | "auto"
    children?: Snippet<[ImgState]>
  } & Omit<HTMLImgAttributes, keyof ImgOptions | "srcset" | "fetchpriority" | "children">

  let { children, onload, onerror, ...props }: Props = $props()
  let isLoaded = $state(false)
  if (props.preload) useHead(() => ({ link: [imagePreloadLink(imgAttributes(props))] }))
  const attrs = $derived({
    ...applyPlaceholder(imgAttributes(props), props, isLoaded),
    onload: (event: Event) => {
      isLoaded = true
      ;(onload as ((event: Event) => void) | null | undefined)?.(event)
    },
    onerror: (event: Event) => {
      isLoaded = false
      ;(onerror as ((event: Event) => void) | null | undefined)?.(event)
    },
  })
</script>

{#if children}
  {@render children({ imgAttrs: attrs, src: String(attrs.src), isLoaded })}
{:else}
  <img {...attrs} />
{/if}
