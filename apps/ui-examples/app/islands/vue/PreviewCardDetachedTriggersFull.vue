<script setup lang="ts">
import { PreviewCard } from '@hamur/ui-vue/preview-card'

type Card = 'typography' | 'design' | 'art'

const demoPreviewCard = PreviewCard.createHandle<Card>()

const articles = {
  typography: 'https://en.wikipedia.org/wiki/Typography',
  design: 'https://en.wikipedia.org/wiki/Design',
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
    width: 250,
    height: 249,
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Braun_ABW30_%28schwarz%29.jpg/250px-Braun_ABW30_%28schwarz%29.jpg',
    alt: 'Braun ABW30',
    before: 'A ',
    term: 'design',
    after: ' is the concept or proposal for an object, process, or system.',
  },
  art: {
    width: 250,
    height: 290,
    src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/MonaLisa_sfumato.jpeg/250px-MonaLisa_sfumato.jpeg',
    alt: 'Mona Lisa',
    before: '',
    term: 'Art',
    after:
      ' is a diverse range of cultural activity centered around works utilizing creative or imaginative talents, which are expected to evoke a worthwhile experience, generally through an expression of emotional power, conceptual ideas, technical proficiency, or beauty.',
  },
}
</script>

<template>
  <div>
    <p class="preview-text">
      Discover
      <PreviewCard.Trigger
        class="preview-link"
        :handle="demoPreviewCard"
        :href="articles.typography"
        payload="typography"
        >typography</PreviewCard.Trigger
      >,
      <PreviewCard.Trigger
        class="preview-link"
        :handle="demoPreviewCard"
        :href="articles.design"
        payload="design"
        >design</PreviewCard.Trigger
      >, or
      <PreviewCard.Trigger
        class="preview-link"
        :handle="demoPreviewCard"
        :href="articles.art"
        payload="art"
        >art</PreviewCard.Trigger
      >.
    </p>

    <PreviewCard.Root v-slot="{ payload }" :handle="demoPreviewCard">
      <PreviewCard.Portal>
        <PreviewCard.Positioner :side-offset="8" class="pc-positioner animated">
          <PreviewCard.Popup class="pc-popup animated">
            <PreviewCard.Arrow class="arrow" />
            <PreviewCard.Viewport class="pc-viewport">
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
            </PreviewCard.Viewport>
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  </div>
</template>
