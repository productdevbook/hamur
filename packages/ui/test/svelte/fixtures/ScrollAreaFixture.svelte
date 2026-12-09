<script lang="ts">
  import { ScrollArea, ScrollBar } from '../../../svelte/scroll-area'

  let { class: className, horizontal }: { class?: string; horizontal?: boolean } = $props()
</script>

<ScrollArea class={className}>
  <p>Content</p>{#if horizontal}<ScrollBar orientation="horizontal" class="mt-7" />{/if}
</ScrollArea>
