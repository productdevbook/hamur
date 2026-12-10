<script setup lang="ts">
import { PreviewCard } from '@hamur/ui-vue/preview-card'

const demoPreviewCard = PreviewCard.createHandle()
const article = 'https://en.wikipedia.org/wiki/Typography'
const photo = 'https://images.unsplash.com/photo-1619615391095-dfa29e1672ef?q=80&w=448&h=300'
</script>

<template>
  <div>
    <p class="preview-text">
      The principles of good
      <PreviewCard.Trigger
        class="preview-link"
        :handle="demoPreviewCard"
        :href="article"
        >typography</PreviewCard.Trigger
      >
      remain in the digital age.
    </p>

    <PreviewCard.Root :handle="demoPreviewCard">
      <PreviewCard.Portal>
        <PreviewCard.Positioner :side-offset="8">
          <PreviewCard.Popup class="pc-popup">
            <PreviewCard.Arrow class="arrow" />
            <div class="pc-content">
              <img
                width="224"
                height="150"
                class="pc-image"
                :src="photo"
                alt="Station Hofplein signage in Rotterdam, Netherlands"
              />
              <p class="pc-summary">
                <strong>Typography</strong> is the art and science of arranging type to make written
                language clear, visually appealing, and effective in communication.
              </p>
            </div>
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  </div>
</template>
