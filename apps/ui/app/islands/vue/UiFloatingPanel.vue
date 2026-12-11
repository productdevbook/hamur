<script setup lang="ts">
import { h } from 'vue'
import { Button } from '@hamur/ui/vue/button'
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
} from '@hamur/ui/vue/floating-panel'

const outline = h(Button, { variant: 'outline' })
</script>

<template>
  <FloatingPanel :default-size="{ width: 320, height: 240 }">
    <FloatingPanelTrigger :render="outline">Open layers</FloatingPanelTrigger>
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
</template>
