import { PreviewCard } from '@hamur/ui-solid/preview-card'
import { play } from '../play'

export default function PreviewCardExample() {
  return (
    <PreviewCard.Root {...play('Root')}>
      <p class="preview-text">
        The principles of good{' '}
        <PreviewCard.Trigger class="preview-link" href="#typography" {...play('Trigger')}>
          typography
        </PreviewCard.Trigger>{' '}
        hold up on screens too.
      </p>
      <PreviewCard.Portal {...play('Portal')}>
        <PreviewCard.Positioner sideOffset={8} {...play('Positioner')}>
          <PreviewCard.Popup class="popover preview-card" {...play('Popup')}>
            <PreviewCard.Arrow class="arrow" {...play('Arrow')} />
            <p class="popover-title">Typography</p>
            <p class="muted">
              The craft of arranging type so that written words are legible and pleasant to read.
            </p>
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  )
}
