<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Accordion as AccordionPrimitive,
    type AccordionItemProps,
  } from '@hamur/ui-svelte/accordion'
  import { accordionItemClassName } from '../../styles/accordion.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AccordionItemProps & { class?: ClassValue } = $props()
</script>

<AccordionPrimitive.Item
  bind:ref
  data-slot="accordion-item"
  class={cn(accordionItemClassName, className)}
  {...restProps}
/>
