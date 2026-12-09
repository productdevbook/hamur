<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Accordion as AccordionPrimitive,
    type AccordionRootProps,
  } from '@hamur/ui-svelte/accordion'
  import { accordionClassName } from '../../styles/accordion.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AccordionRootProps & { class?: ClassValue } = $props()
</script>

<AccordionPrimitive.Root
  bind:ref
  data-slot="accordion"
  class={cn(accordionClassName, className)}
  {...restProps}
/>
