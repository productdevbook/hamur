<script lang="ts">
  import { FloatingPanel } from '../../../src/floating-panel'
</script>

<FloatingPanel.Root defaultOpen defaultPosition={{ x: 40, y: 80 }} defaultSize={{ width: 240, height: 180 }}>
  <FloatingPanel.Trigger>Open inspector</FloatingPanel.Trigger>
  <FloatingPanel.Portal>
    <FloatingPanel.Popup>
      <FloatingPanel.DragHandle>
        <FloatingPanel.Title>Inspector</FloatingPanel.Title>
        <FloatingPanel.Minimize><span aria-hidden="true">_</span></FloatingPanel.Minimize>
        <FloatingPanel.Maximize><span aria-hidden="true">□</span></FloatingPanel.Maximize>
        <FloatingPanel.Close aria-label="Close inspector">×</FloatingPanel.Close>
      </FloatingPanel.DragHandle>
      <FloatingPanel.Body>
        <FloatingPanel.Description>Arrow keys move the panel.</FloatingPanel.Description>
      </FloatingPanel.Body>
      <FloatingPanel.ResizeHandle position="bottom-right" />
    </FloatingPanel.Popup>
  </FloatingPanel.Portal>
</FloatingPanel.Root>
