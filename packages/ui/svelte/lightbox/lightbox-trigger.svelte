<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Lightbox as LightboxPrimitive,
    type LightboxTriggerProps,
  } from '@hamur/ui-svelte/lightbox'
  import { lightboxTriggerClassName } from '../../styles/lightbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: LightboxTriggerProps & { class?: ClassValue } = $props()
</script>

<LightboxPrimitive.Trigger
  bind:ref
  data-slot="lightbox-trigger"
  class={cn(lightboxTriggerClassName, className)}
  {...restProps}
/>
