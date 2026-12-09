<script lang="ts">
  import { CSPProvider } from '../../../src/csp-provider'
  import { ScrollArea } from '../../../src/scroll-area'
</script>

<CSPProvider nonce="abc&quot;123">
  <ScrollArea.Root>
    <ScrollArea.Viewport>
      <ScrollArea.Content>Content</ScrollArea.Content>
    </ScrollArea.Viewport>
  </ScrollArea.Root>
</CSPProvider>
