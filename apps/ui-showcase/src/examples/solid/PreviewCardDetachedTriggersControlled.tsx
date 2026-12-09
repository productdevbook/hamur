import { createSignal } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { PreviewCard } from '@hamur/ui-solid/preview-card'
import type { PreviewCardChangeEventDetails } from '@hamur/ui-solid/preview-card'

const demoPreviewCard = PreviewCard.createHandle<() => JSX.Element>()

const cardContents = {
  typography: () => (
    <div class="pc-content">
      <img
        width="224"
        height="150"
        class="pc-image"
        src="https://images.unsplash.com/photo-1619615391095-dfa29e1672ef?q=80&w=448&h=300"
        alt="Station Hofplein signage in Rotterdam, Netherlands"
      />
      <p class="pc-summary">
        <strong>Typography</strong> is the art and science of arranging type.
      </p>
    </div>
  ),
  design: () => (
    <div class="pc-content">
      <img
        width="241"
        height="240"
        class="pc-image"
        src="https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Braun_ABW30_%28schwarz%29.jpg/250px-Braun_ABW30_%28schwarz%29.jpg"
        alt="Braun ABW30"
      />
      <p class="pc-summary">
        A <strong>design</strong> is the concept or proposal for an object, process, or system.
      </p>
    </div>
  ),
  art: () => (
    <div class="pc-content">
      <img
        width="206"
        height="240"
        class="pc-image"
        src="https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/MonaLisa_sfumato.jpeg/250px-MonaLisa_sfumato.jpeg"
        alt="Mona Lisa"
      />
      <p class="pc-summary">
        <strong>Art</strong> is a diverse range of cultural activity centered around works utilizing
        creative or imaginative talents, which are expected to evoke a worthwhile experience,
        generally through an expression of emotional power, conceptual ideas, technical proficiency,
        or beauty.
      </p>
    </div>
  ),
}

export default function PreviewCardDetachedTriggersControlledExample() {
  const [open, setOpen] = createSignal(false)
  const [triggerId, setTriggerId] = createSignal<string | null>(null)

  const handleOpenChange = (isOpen: boolean, eventDetails: PreviewCardChangeEventDetails) => {
    setOpen(isOpen)
    setTriggerId(eventDetails.trigger?.id ?? null)
  }

  return (
    <div>
      <div class="pc-container">
        <p class="preview-text">
          Discover{' '}
          <PreviewCard.Trigger
            class="preview-link"
            handle={demoPreviewCard}
            href="https://en.wikipedia.org/wiki/Typography"
            id="trigger-1"
            payload={cardContents.typography}
          >
            typography
          </PreviewCard.Trigger>
          ,{' '}
          <PreviewCard.Trigger
            class="preview-link"
            handle={demoPreviewCard}
            href="https://en.wikipedia.org/wiki/Industrial_design"
            id="trigger-2"
            payload={cardContents.design}
          >
            design
          </PreviewCard.Trigger>
          , or{' '}
          <PreviewCard.Trigger
            class="preview-link"
            handle={demoPreviewCard}
            href="https://en.wikipedia.org/wiki/Art"
            id="trigger-3"
            payload={cardContents.art}
          >
            art
          </PreviewCard.Trigger>
          .
        </p>
        <button
          type="button"
          class="button"
          onClick={() => {
            setTriggerId('trigger-2')
            setOpen(true)
          }}
        >
          Open programmatically
        </button>
      </div>

      <PreviewCard.Root
        handle={demoPreviewCard}
        open={open()}
        onOpenChange={handleOpenChange}
        triggerId={triggerId()}
      >
        {(arg) => (
          <PreviewCard.Portal>
            <PreviewCard.Positioner sideOffset={8} class="pc-positioner">
              <PreviewCard.Popup class="pc-popup">
                <PreviewCard.Arrow class="arrow" />
                {arg.payload?.()}
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        )}
      </PreviewCard.Root>
    </div>
  )
}
