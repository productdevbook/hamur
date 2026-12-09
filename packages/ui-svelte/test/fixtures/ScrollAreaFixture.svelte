<script lang="ts">
  import { CSPProvider } from '../../src/csp-provider'
  import { ScrollArea } from '../../src/scroll-area'

  let {
    keepMounted = true,
    corner = true,
    nonce,
    disableStyleElements = false,
    ...props
  }: {
    keepMounted?: boolean
    corner?: boolean
    nonce?: string
    disableStyleElements?: boolean
    [key: string]: unknown
  } = $props()
</script>

<CSPProvider {nonce} {disableStyleElements}>
  <ScrollArea.Root data-testid="root" style="width: 200px; height: 200px" {...props}>
    <ScrollArea.Viewport data-testid="viewport" style="width: 100%; height: 100%">
      <ScrollArea.Content data-testid="content">
        <div style="width: 1000px; height: 1000px"></div>
      </ScrollArea.Content>
    </ScrollArea.Viewport>
    <ScrollArea.Scrollbar orientation="vertical" data-testid="vertical" {keepMounted}>
      <ScrollArea.Thumb data-testid="thumb-y" />
    </ScrollArea.Scrollbar>
    <ScrollArea.Scrollbar orientation="horizontal" data-testid="horizontal" {keepMounted}>
      <ScrollArea.Thumb data-testid="thumb-x" />
    </ScrollArea.Scrollbar>
    {#if corner}
      <ScrollArea.Corner data-testid="corner" />
    {/if}
  </ScrollArea.Root>
</CSPProvider>
