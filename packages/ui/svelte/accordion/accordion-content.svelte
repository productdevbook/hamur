<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Accordion as AccordionPrimitive,
    type AccordionPanelProps,
  } from '@hamur/ui-svelte/accordion'
  import {
    accordionContentClassName,
    accordionContentInnerClassName,
  } from '../../styles/accordion.ts'
  import { cn } from '../../styles/utils.ts'

  // As in base-vega, `class` goes to the panel's inner `<div>`; the panel keeps its own classes.
  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: AccordionPanelProps & { class?: ClassValue } = $props()
</script>

<AccordionPrimitive.Panel
  bind:ref
  data-slot="accordion-content"
  class={accordionContentClassName}
  {...restProps}
>
  <div class={cn(accordionContentInnerClassName, className)}>{@render children?.()}</div>
</AccordionPrimitive.Panel>
