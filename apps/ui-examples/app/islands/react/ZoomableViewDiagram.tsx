import { ZoomableView } from '@hamur/ui-react/zoomable-view'
import { play } from './_play'

export default function ZoomableViewDiagramExample() {
  return (
    <ZoomableView.Root className="zoomable-view" wheelZoom="always" {...play('Root')}>
      <h3 id="zoomable-view-heading" className="zoomable-view-heading">
        Order flow
      </h3>
      <ZoomableView.Viewport
        className="zoomable-view-viewport"
        aria-labelledby="zoomable-view-heading"
        {...play('Viewport')}
      >
        <ZoomableView.Content className="zoomable-view-content" {...play('Content')}>
          <svg
            viewBox="0 0 330 170"
            role="img"
            aria-label="Orders go to Payments and Stock; Payments go to Invoices and Shipping"
          >
            <path
              d="M100 40H120M210 40H230M165 60V110M120 60 70 110"
              fill="none"
              stroke="currentColor"
            />
            <rect x="10" y="20" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
            <text x="55" y="44" textAnchor="middle" fontSize="13" fill="currentColor">
              Orders
            </text>
            <rect x="120" y="20" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
            <text x="165" y="44" textAnchor="middle" fontSize="13" fill="currentColor">
              Payments
            </text>
            <rect x="230" y="20" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
            <text x="275" y="44" textAnchor="middle" fontSize="13" fill="currentColor">
              Stock
            </text>
            <rect x="120" y="110" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
            <text x="165" y="134" textAnchor="middle" fontSize="13" fill="currentColor">
              Shipping
            </text>
            <rect x="10" y="110" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
            <text x="55" y="134" textAnchor="middle" fontSize="13" fill="currentColor">
              Invoices
            </text>
          </svg>
        </ZoomableView.Content>
      </ZoomableView.Viewport>
      <div className="zoomable-view-controls">
        <ZoomableView.ZoomOut className="button zoomable-view-button" {...play('ZoomOut')}>
          −
        </ZoomableView.ZoomOut>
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
