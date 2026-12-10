<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import {
    FloatingPanel,
    FloatingPanelBody,
    FloatingPanelClose,
    FloatingPanelDescription,
    FloatingPanelDragHandle,
    FloatingPanelMaximize,
    FloatingPanelMinimize,
    FloatingPanelPopup,
    FloatingPanelPortal,
    FloatingPanelResizeHandle,
    FloatingPanelTitle,
    FloatingPanelTrigger,
  } from '#lib/components/ui/floating-panel/index.js'
</script>

<FloatingPanel defaultSize={{ width: 320, height: 240 }}>
  <FloatingPanelTrigger>
    {#snippet render(props)}
      <Button {...props} variant="outline" />
    {/snippet}
    Open layers
  </FloatingPanelTrigger>
  <FloatingPanelPortal>
    <FloatingPanelPopup>
      <FloatingPanelDragHandle>
        <FloatingPanelTitle>Layers</FloatingPanelTitle>
        <FloatingPanelMinimize />
        <FloatingPanelMaximize />
        <FloatingPanelClose />
      </FloatingPanelDragHandle>
      <FloatingPanelBody>
        <FloatingPanelDescription>
          Drag the title bar or use the arrow keys to move the panel.
        </FloatingPanelDescription>
      </FloatingPanelBody>
      <FloatingPanelResizeHandle position="bottom-right" />
    </FloatingPanelPopup>
  </FloatingPanelPortal>
</FloatingPanel>
