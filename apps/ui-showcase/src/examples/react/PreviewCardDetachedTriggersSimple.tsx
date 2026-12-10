import { PreviewCard } from '@hamur/ui-react/preview-card'

const demoPreviewCard = PreviewCard.createHandle()

export default function PreviewCardDetachedTriggersSimpleExample() {
  return (
    <div>
      <p className="preview-text">
        The principles of good{' '}
        <PreviewCard.Trigger
          className="preview-link"
          handle={demoPreviewCard}
          href="https://en.wikipedia.org/wiki/Typography"
        >
          typography
        </PreviewCard.Trigger>{' '}
        remain in the digital age.
      </p>

      <PreviewCard.Root handle={demoPreviewCard}>
        <PreviewCard.Portal>
          <PreviewCard.Positioner sideOffset={8}>
            <PreviewCard.Popup className="pc-popup">
              <PreviewCard.Arrow className="arrow" />
              <div className="pc-content">
                <img
                  width="224"
                  height="150"
                  className="pc-image"
                  src="https://images.unsplash.com/photo-1619615391095-dfa29e1672ef?q=80&w=448&h=300"
                  alt="Station Hofplein signage in Rotterdam, Netherlands"
                />
                <p className="pc-summary">
                  <strong>Typography</strong> is the art and science of arranging type to make
                  written language clear, visually appealing, and effective in communication.
                </p>
              </div>
            </PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    </div>
  )
}
