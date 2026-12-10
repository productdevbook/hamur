<script lang="ts">
  import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
  } from '../../../svelte/collapsible'

  let { class: className, defaultOpen }: { class?: string; defaultOpen?: boolean } = $props()
</script>

<Collapsible {defaultOpen} class={className}>
  <CollapsibleTrigger class={className}>Toggle</CollapsibleTrigger>
  <CollapsibleContent class={className}>Details</CollapsibleContent>
</Collapsible>
