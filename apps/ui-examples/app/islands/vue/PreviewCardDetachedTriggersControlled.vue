<script setup lang="ts">
import { ref } from 'vue'
import { PreviewCard } from '@hamur/ui-vue/preview-card'
import type { PreviewCardChangeEventDetails } from '@hamur/ui-vue/preview-card'

type Card = 'typography' | 'design' | 'art'

const demoPreviewCard = PreviewCard.createHandle<Card>()

const articles = {
  typography: 'https://en.wikipedia.org/wiki/Typography',
  design: 'https://en.wikipedia.org/wiki/Industrial_design',
  art: 'https://en.wikipedia.org/wiki/Art',
}

const cardContents = {
  typography: {
    width: 224,
    height: 150,
    src: 'https://images.unsplash.com/photo-1619615391095-dfa29e1672ef?q=80&w=448&h=300',
    alt: 'Station Hofplein signage in Rotterdam, Netherlands',
    before: '',
    term: 'Typography',
    after: ' is the art and science of arranging type.',
  },
  design: {
    width: 241,
    height: 240,
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Braun_ABW30_%28schwarz%29.jpg/250px-Braun_ABW30_%28schwarz%29.jpg',
    alt: 'Braun ABW30',
    before: 'A ',
    term: 'design',
    after: ' is the concept or proposal for an object, process, or system.',
  },
  art: {
    width: 206,
    height: 240,
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/MonaLisa_sfumato.jpeg/250px-MonaLisa_sfumato.jpeg',
    alt: 'Mona Lisa',
    before: '',
    term: 'Art',
    after:
      ' is a diverse range of cultural activity centered around works utilizing creative or imaginative talents, which are expected to evoke a worthwhile experience, generally through an expression of emotional power, conceptual ideas, technical proficiency, or beauty.',
  },
}

const open = ref(false)
const triggerId = ref<string | null>(null)

function handleOpenChange(isOpen: boolean, eventDetails: PreviewCardChangeEventDetails) {
  open.value = isOpen
  triggerId.value = eventDetails.trigger?.id ?? null
}

function openProgrammatically() {
  triggerId.value = 'trigger-2'
  open.value = true
}
</script>

<template>
  <div>
    <div class="pc-container">
      <p class="preview-text">
        Discover
        <PreviewCard.Trigger
          id="trigger-1"
          class="preview-link"
          :handle="demoPreviewCard"
          :href="articles.typography"
          payload="typography"
          >typography</PreviewCard.Trigger
        >,
        <PreviewCard.Trigger
          id="trigger-2"
          class="preview-link"
          :handle="demoPreviewCard"
          :href="articles.design"
          payload="design"
          >design</PreviewCard.Trigger
        >, or
        <PreviewCard.Trigger
          id="trigger-3"
          class="preview-link"
          :handle="demoPreviewCard"
          :href="articles.art"
          payload="art"
          >art</PreviewCard.Trigger
        >.
      </p>
      <button type="button" class="button" @click="openProgrammatically">
        Open programmatically
      </button>
    </div>

    <PreviewCard.Root
      v-slot="{ payload }"
      :handle="demoPreviewCard"
      :open="open"
      :trigger-id="triggerId"
      @open-change="handleOpenChange"
    >
      <PreviewCard.Portal>
        <PreviewCard.Positioner :side-offset="8" class="pc-positioner">
          <PreviewCard.Popup class="pc-popup">
            <PreviewCard.Arrow class="arrow" />
            <div v-if="payload" class="pc-content">
              <img
                :width="cardContents[payload].width"
                :height="cardContents[payload].height"
                class="pc-image"
                :src="cardContents[payload].src"
                :alt="cardContents[payload].alt"
              />
              <p class="pc-summary">
                {{ cardContents[payload].before }}<strong>{{ cardContents[payload].term }}</strong
                >{{ cardContents[payload].after }}
              </p>
            </div>
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  </div>
</template>
