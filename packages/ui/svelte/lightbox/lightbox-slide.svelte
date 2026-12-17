<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxSlideProps,
  } from '@hamur/ui-svelte/lightbox'
  import { lightboxSlideClassName } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LightboxSlideProps & { class?: ClassValue } = $props()
</script>

<LightboxPrimitive.Slide
  bind:ref
  data-slot="lightbox-slide"
  class={cn(lightboxSlideClassName, className)}
  {...restProps}
/>
