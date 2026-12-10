<script lang="ts">
  import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
  } from '../../../svelte/accordion'

  let { class: className, defaultValue }: { class?: string; defaultValue?: unknown[] } = $props()
</script>

<Accordion {defaultValue}>
  <AccordionItem value="shipping">
    <AccordionTrigger>Shipping</AccordionTrigger>
    <AccordionContent class={className}>Ships in two days.</AccordionContent>
  </AccordionItem>
</Accordion>
