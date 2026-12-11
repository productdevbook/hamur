<script lang="ts">
  import { ScrollArea } from '@hamur/ui-svelte/scroll-area'

  const cells = Array.from({ length: 100 }, (_, i) => i + 1)
</script>

<ScrollArea.Root class="scroll-area">
  <ScrollArea.Viewport class="scroll-viewport">
    <ScrollArea.Content>
      <ul class="scroll-grid">
        {#each cells as cell (cell)}
          <li>{cell}</li>
        {/each}
      </ul>
    </ScrollArea.Content>
  </ScrollArea.Viewport>
  <ScrollArea.Scrollbar class="scrollbar">
    <ScrollArea.Thumb class="scroll-thumb" />
  </ScrollArea.Scrollbar>
  <ScrollArea.Scrollbar class="scrollbar" orientation="horizontal">
    <ScrollArea.Thumb class="scroll-thumb" />
  </ScrollArea.Scrollbar>
  <ScrollArea.Corner />
</ScrollArea.Root>
