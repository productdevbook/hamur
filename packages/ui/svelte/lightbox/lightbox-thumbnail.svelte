<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxThumbnailProps,
  } from '@hamur/ui-svelte/lightbox'
  import { lightboxThumbnailClassName } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LightboxThumbnailProps & { class?: ClassValue } = $props()
</script>

<LightboxPrimitive.Thumbnail
  bind:ref
  data-slot="lightbox-thumbnail"
  class={cn(lightboxThumbnailClassName, className)}
  {...restProps}
/>
