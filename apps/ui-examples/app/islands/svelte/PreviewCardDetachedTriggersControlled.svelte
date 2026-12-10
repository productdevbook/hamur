<script lang="ts">
  import { PreviewCard } from '@hamur/ui-svelte/preview-card'
  import type { PreviewCardChangeEventDetails } from '@hamur/ui-svelte/preview-card'

  type Card = 'typography' | 'design' | 'art'

  const demoPreviewCard = PreviewCard.createHandle<Card>()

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

  let open = $state(false)
  let triggerId = $state<string | null>(null)

  function handleOpenChange(isOpen: boolean, eventDetails: PreviewCardChangeEventDetails) {
    open = isOpen
    triggerId = eventDetails.trigger?.id ?? null
  }
</script>

<div>
  <div class="pc-container">
    <p class="preview-text">
      Discover
      <PreviewCard.Trigger
        class="preview-link"
        handle={demoPreviewCard}
        href="https://en.wikipedia.org/wiki/Typography"
        id="trigger-1"
        payload="typography">typography</PreviewCard.Trigger
      >,
      <PreviewCard.Trigger
        class="preview-link"
        handle={demoPreviewCard}
        href="https://en.wikipedia.org/wiki/Industrial_design"
        id="trigger-2"
        payload="design">design</PreviewCard.Trigger
      >, or
      <PreviewCard.Trigger
        class="preview-link"
        handle={demoPreviewCard}
        href="https://en.wikipedia.org/wiki/Art"
        id="trigger-3"
        payload="art">art</PreviewCard.Trigger
      >.
    </p>
    <button
      type="button"
      class="button"
      onclick={() => {
        triggerId = 'trigger-2'
        open = true
      }}
    >
      Open programmatically
    </button>
  </div>

  <PreviewCard.Root handle={demoPreviewCard} {open} onOpenChange={handleOpenChange} {triggerId}>
    {#snippet children({ payload })}
      <PreviewCard.Portal>
        <PreviewCard.Positioner sideOffset={8} class="pc-positioner">
          <PreviewCard.Popup class="pc-popup">
            <PreviewCard.Arrow class="arrow" />
            {#if payload}
              {@const card = cardContents[payload as keyof typeof cardContents]}
              <div class="pc-content">
                <img
                  width={card.width}
                  height={card.height}
                  class="pc-image"
                  src={card.src}
                  alt={card.alt}
                />
                <p class="pc-summary">{card.before}<strong>{card.term}</strong>{card.after}</p>
              </div>
            {/if}
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    {/snippet}
  </PreviewCard.Root>
</div>
