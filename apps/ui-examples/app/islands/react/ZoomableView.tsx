import { ZoomableView } from '@hamur/ui-react/zoomable-view'
import { play } from './_play'

const plan = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='1200' height='800' viewBox='0 0 120 80'><rect width='120' height='80' fill='#f4efe4'/><path d='M0 58 30 50 62 62 92 46 120 52V66L92 60 62 74 30 62 0 70Z' fill='#9cc6e8'/><path d='M0 30H120M44 0V80M86 0V50' stroke='#c9bfa8' stroke-width='3' fill='none'/><g fill='#d9a066'><rect x='6' y='6' width='14' height='10'/><rect x='24' y='10' width='12' height='14'/><rect x='52' y='8' width='22' height='12'/><rect x='94' y='8' width='18' height='16'/><rect x='10' y='36' width='22' height='9'/><rect x='56' y='38' width='18' height='12'/></g><g fill='#7ba36f'><circle cx='38' cy='40' r='4'/><circle cx='80' cy='14' r='3'/><circle cx='102' cy='38' r='5'/></g><circle cx='65' cy='30' r='2' fill='#c2453b'/></svg>`,
)}`

export default function ZoomableViewExample() {
  return (
    <ZoomableView.Root className="zoomable-view" {...play('Root')}>
      <ZoomableView.Viewport className="zoomable-view-viewport" {...play('Viewport')}>
        <ZoomableView.Content
          className="zoomable-view-content zoomable-view-image"
          render={
            <img
              src={plan}
              alt="A town map: two roads cross north of a river, with a red mark at the crossing"
            />
          }
          {...play('Content')}
        />
      </ZoomableView.Viewport>
      <div className="zoomable-view-controls">
        <ZoomableView.ZoomOut className="button zoomable-view-button" {...play('ZoomOut')}>
          −
        </ZoomableView.ZoomOut>
        <ZoomableView.Value className="zoomable-view-value" {...play('Value')} />
        <ZoomableView.ZoomIn className="button zoomable-view-button" {...play('ZoomIn')}>
          +
        </ZoomableView.ZoomIn>
        <ZoomableView.Reset className="button zoomable-view-button" {...play('Reset')}>
          Fit
        </ZoomableView.Reset>
        <ZoomableView.Pan className="button zoomable-view-button" direction="up" {...play('Pan')}>
          ↑
        </ZoomableView.Pan>
        <ZoomableView.Pan className="button zoomable-view-button" direction="down" {...play('Pan')}>
          ↓
        </ZoomableView.Pan>
        <ZoomableView.Pan className="button zoomable-view-button" direction="left" {...play('Pan')}>
          ←
        </ZoomableView.Pan>
        <ZoomableView.Pan
          className="button zoomable-view-button"
          direction="right"
          {...play('Pan')}
        >
          →
        </ZoomableView.Pan>
      </div>
    </ZoomableView.Root>
  )
}
