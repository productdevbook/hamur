<script setup lang="ts">
import { PreviewCard } from '@hamur/ui-vue/preview-card'
import { play } from './_play'
</script>

<template>
  <PreviewCard.Root v-bind="play('Root')">
    <p class="preview-text">
      The principles of good
      <PreviewCard.Trigger class="preview-link" href="#typography" v-bind="play('Trigger')"
        >typography</PreviewCard.Trigger
      >
      hold up on screens too.
    </p>
    <PreviewCard.Portal v-bind="play('Portal')">
      <PreviewCard.Positioner :side-offset="8" v-bind="play('Positioner')">
        <PreviewCard.Popup class="popover preview-card" v-bind="play('Popup')">
          <PreviewCard.Arrow class="arrow" v-bind="play('Arrow')" />
          <p class="popover-title">Typography</p>
          <p class="muted">
            The craft of arranging type so that written words are legible and pleasant to read.
          </p>
        </PreviewCard.Popup>
      </PreviewCard.Positioner>
    </PreviewCard.Portal>
  </PreviewCard.Root>
</template>
