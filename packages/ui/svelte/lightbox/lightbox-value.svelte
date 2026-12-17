<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxValueProps,
  } from '@hamur/ui-svelte/lightbox'
  import { lightboxValueClassName } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LightboxValueProps & { class?: ClassValue } = $props()
</script>

<LightboxPrimitive.Value
  bind:ref
  data-slot="lightbox-value"
  class={cn(lightboxValueClassName, className)}
  {...restProps}
/>
