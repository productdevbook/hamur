<script lang="ts">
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
  } from '../../../svelte/floating-panel'
</script>

<FloatingPanel
  defaultOpen
  defaultPosition={{ x: 40, y: 80 }}
  defaultSize={{ width: 360, height: 280 }}
>
  <FloatingPanelTrigger>Inspector</FloatingPanelTrigger>
  <FloatingPanelPortal>
    <FloatingPanelPopup class="mt-7">
      <FloatingPanelDragHandle>
        <FloatingPanelTitle>Inspector</FloatingPanelTitle>
        <FloatingPanelMinimize />
        <FloatingPanelMaximize />
        <FloatingPanelClose />
      </FloatingPanelDragHandle>
      <FloatingPanelBody>
        <FloatingPanelDescription>Arrow keys move the panel.</FloatingPanelDescription>
      </FloatingPanelBody>
      <FloatingPanelResizeHandle position="bottom-right" />
    </FloatingPanelPopup>
  </FloatingPanelPortal>
</FloatingPanel>
