<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxBackdropProps,
  } from '@hamur/ui-svelte/lightbox'
  import { lightboxBackdropClassName } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LightboxBackdropProps & { class?: ClassValue } = $props()
</script>

<LightboxPrimitive.Backdrop
  bind:ref
  data-slot="lightbox-backdrop"
  class={cn(lightboxBackdropClassName, className)}
  {...restProps}
/>
