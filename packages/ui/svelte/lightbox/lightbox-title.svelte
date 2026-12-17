<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxTitleProps,
  } from '@hamur/ui-svelte/lightbox'
  import { lightboxTitleClassName } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LightboxTitleProps & { class?: ClassValue } = $props()
</script>

<LightboxPrimitive.Title
  bind:ref
  data-slot="lightbox-title"
  class={cn(lightboxTitleClassName, className)}
  {...restProps}
/>
