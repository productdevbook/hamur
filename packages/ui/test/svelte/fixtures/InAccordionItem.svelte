<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Accordion, AccordionItem } from '../../../svelte/accordion'

  let { children }: { children?: Snippet } = $props()
</script>

<Accordion>
  <AccordionItem value="a">{@render children?.()}</AccordionItem>
</Accordion>
