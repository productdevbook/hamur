import { PreviewCard } from '@hamur/ui-react/preview-card'
import { play } from '../play'

export default function PreviewCardExample() {
  return (
    <PreviewCard.Root {...play('Root')}>
      <p className="preview-text">
        The principles of good{' '}
        <PreviewCard.Trigger className="preview-link" href="#typography" {...play('Trigger')}>
          typography
        </PreviewCard.Trigger>{' '}
        hold up on screens too.
      </p>
      <PreviewCard.Portal {...play('Portal')}>
        <PreviewCard.Positioner sideOffset={8} {...play('Positioner')}>
          <PreviewCard.Popup className="popover preview-card" {...play('Popup')}>
            <PreviewCard.Arrow className="arrow" {...play('Arrow')} />
            <p className="popover-title">Typography</p>
            <p className="muted">
              The craft of arranging type so that written words are legible and pleasant to read.
            </p>
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  )
}
