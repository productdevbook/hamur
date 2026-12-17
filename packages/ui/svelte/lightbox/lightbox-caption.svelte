<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxCaptionProps,
  } from '@hamur/ui-svelte/lightbox'
  import { lightboxCaptionClassName } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LightboxCaptionProps & { class?: ClassValue } = $props()
</script>

<LightboxPrimitive.Caption
  bind:ref
  data-slot="lightbox-caption"
  class={cn(lightboxCaptionClassName, className)}
  {...restProps}
/>
