<script lang="ts">
  import {
    ResizableHandle,
    ResizablePanel,
    ResizablePanelGroup,
  } from '../../../svelte/resizable'

  let {
    orientation,
    withHandle = false,
  }: { orientation?: 'vertical'; withHandle?: boolean } = $props()
</script>

<ResizablePanelGroup {orientation} defaultValue={{ nav: 30, main: 70 }} class="mt-7">
  <ResizablePanel value="nav" aria-label="Navigation" class="mt-8" />
  <ResizableHandle {withHandle} class="mt-9" />
  <ResizablePanel value="main" aria-label="Main" />
</ResizablePanelGroup>
