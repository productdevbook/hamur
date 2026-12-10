<script setup lang="ts">
import { ref } from 'vue'
import { SignaturePad } from '@hamur/ui-vue/signature-pad'
import type { SignaturePadRootActions } from '@hamur/ui-vue/signature-pad'

const actionsRef: { current: SignaturePadRootActions | null } = { current: null }
const svg = ref('')
const png = ref('')
function exportSvg() {
  svg.value = actionsRef.current?.toSVG({ padding: 8 }) || 'The pad is empty.'
}
function exportPng() {
  png.value = actionsRef.current?.toDataURL({ padding: 8 }) ?? ''
}
</script>

<template>
  <div class="stack">
    <SignaturePad.Root class="signature-pad" :actions-ref="actionsRef">
      <SignaturePad.Control class="signature-pad-control" aria-label="Signature">
        <SignaturePad.Guide class="signature-pad-guide">×</SignaturePad.Guide>
        <SignaturePad.Strokes />
      </SignaturePad.Control>
      <SignaturePad.Clear class="button signature-pad-button">Clear</SignaturePad.Clear>
    </SignaturePad.Root>
    <div class="row">
      <button class="button" type="button" @click="exportSvg">Export SVG</button>
      <button class="button" type="button" @click="exportPng">Export PNG</button>
    </div>
    <img v-if="png" class="signature-pad-image" :src="png" alt="The signature as PNG" />
    <pre v-if="svg" class="output signature-pad-svg">{{ svg }}</pre>
  </div>
</template>
