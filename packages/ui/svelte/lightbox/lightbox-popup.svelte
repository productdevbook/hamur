<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxPopupProps,
  } from '@hamur/ui-svelte/lightbox'
  import { lightboxPopupClassName } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LightboxPopupProps & { class?: ClassValue } = $props()
</script>

<LightboxPrimitive.Popup
  bind:ref
  data-slot="lightbox-popup"
  class={cn(lightboxPopupClassName, className)}
  {...restProps}
/>
