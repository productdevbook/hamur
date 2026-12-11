<script setup lang="ts">
import { ref } from 'vue'
import { FloatingPanel } from '@hamur/ui-vue/floating-panel'
import type { FloatingPanelPosition, FloatingPanelSize } from '@hamur/ui-vue/floating-panel'
import { play } from './_play'

const MARGIN = 16
const NUDGE = 10

const position = ref<FloatingPanelPosition>({ x: MARGIN, y: MARGIN })
const size = ref<FloatingPanelSize>({ width: 300, height: 240 })

const room = () => {
  const root = document.documentElement
  return { x: root.clientWidth - size.value.width, y: root.clientHeight - size.value.height }
}
const corner = (right: boolean, bottom: boolean) => {
  const max = room()
  position.value = { x: right ? max.x - MARGIN : MARGIN, y: bottom ? max.y - MARGIN : MARGIN }
}
const nudge = (dx: number, dy: number) => {
  const max = room()
  position.value = {
    x: Math.min(Math.max(position.value.x + dx, 0), max.x),
    y: Math.min(Math.max(position.value.y + dy, 0), max.y),
  }
}
</script>

<template>
  <FloatingPanel.Root v-model:position="position" v-model:size="size" v-bind="play('Root')">
    <FloatingPanel.Trigger class="button" v-bind="play('Trigger')"
      >Open panel</FloatingPanel.Trigger
    >
    <FloatingPanel.Portal v-bind="play('Portal')">
      <FloatingPanel.Popup class="floating-panel" v-bind="play('Popup')">
        <FloatingPanel.DragHandle class="floating-panel-bar" v-bind="play('DragHandle')">
          <FloatingPanel.Title class="floating-panel-title" v-bind="play('Title')">
            Position
          </FloatingPanel.Title>
          <FloatingPanel.Close
            class="floating-panel-button"
            aria-label="Close position"
            v-bind="play('Close')"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </FloatingPanel.Close>
        </FloatingPanel.DragHandle>
        <FloatingPanel.Body class="floating-panel-body" v-bind="play('Body')">
          <output class="floating-panel-readout">
            {{ Math.round(position.x) }}, {{ Math.round(position.y) }}
          </output>
          <div class="floating-panel-grid" role="group" aria-label="Corners">
            <button type="button" class="button" @click="corner(false, false)">Top left</button>
            <button type="button" class="button" @click="corner(true, false)">Top right</button>
            <button type="button" class="button" @click="corner(false, true)">Bottom left</button>
            <button type="button" class="button" @click="corner(true, true)">Bottom right</button>
          </div>
          <div class="floating-panel-nudge" role="group" aria-label="Nudge by 10 pixels">
            <button type="button" class="button" @click="nudge(-NUDGE, 0)">Left</button>
            <button type="button" class="button" @click="nudge(0, -NUDGE)">Up</button>
            <button type="button" class="button" @click="nudge(0, NUDGE)">Down</button>
            <button type="button" class="button" @click="nudge(NUDGE, 0)">Right</button>
          </div>
        </FloatingPanel.Body>
        <FloatingPanel.ResizeHandle
          class="floating-panel-resize"
          position="bottom-right"
          v-bind="play('ResizeHandle')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 13 13 21M21 19l-2 2" />
          </svg>
        </FloatingPanel.ResizeHandle>
      </FloatingPanel.Popup>
    </FloatingPanel.Portal>
  </FloatingPanel.Root>
</template>
