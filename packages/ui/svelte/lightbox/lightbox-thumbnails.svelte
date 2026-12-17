<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxThumbnailsProps,
  } from '@hamur/ui-svelte/lightbox'
  import { lightboxThumbnailsClassName } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LightboxThumbnailsProps & { class?: ClassValue } = $props()
</script>

<LightboxPrimitive.Thumbnails
  bind:ref
  data-slot="lightbox-thumbnails"
  class={cn(lightboxThumbnailsClassName, className)}
  {...restProps}
/>
