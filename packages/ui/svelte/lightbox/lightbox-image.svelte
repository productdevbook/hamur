<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxImageProps,
  } from '@hamur/ui-svelte/lightbox'
  import { lightboxImageClassName } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LightboxImageProps & { class?: ClassValue } = $props()
</script>

<LightboxPrimitive.Image
  bind:ref
  data-slot="lightbox-image"
  class={cn(lightboxImageClassName, className)}
  {...restProps}
/>
