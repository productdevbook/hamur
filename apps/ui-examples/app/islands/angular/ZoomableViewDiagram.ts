import { Component } from '@angular/core'
import { ZoomableView } from '@hamur/ui-angular/zoomable-view'

@Component({
  selector: 'zoomable-view-diagram-example',
  imports: [ZoomableView],
  template: `
    <div hamurZoomableViewRoot class="zoomable-view" wheelZoom="always">
      <h3 id="zoomable-view-heading" class="zoomable-view-heading">Order flow</h3>
      <div
        hamurZoomableViewViewport
        class="zoomable-view-viewport"
        aria-labelledby="zoomable-view-heading"
      >
        <div hamurZoomableViewContent class="zoomable-view-content">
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
            <text x="55" y="44" text-anchor="middle" font-size="13" fill="currentColor">
              Orders
            </text>
            <rect x="120" y="20" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
            <text x="165" y="44" text-anchor="middle" font-size="13" fill="currentColor">
              Payments
            </text>
            <rect x="230" y="20" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
            <text x="275" y="44" text-anchor="middle" font-size="13" fill="currentColor">
              Stock
            </text>
            <rect x="120" y="110" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
            <text x="165" y="134" text-anchor="middle" font-size="13" fill="currentColor">
              Shipping
            </text>
            <rect x="10" y="110" width="90" height="40" rx="6" fill="none" stroke="currentColor" />
            <text x="55" y="134" text-anchor="middle" font-size="13" fill="currentColor">
              Invoices
            </text>
          </svg>
        </div>
      </div>
      <div class="zoomable-view-controls">
        <button hamurZoomableViewZoomOut class="button zoomable-view-button">−</button>
        <button hamurZoomableViewZoomIn class="button zoomable-view-button">+</button>
        <button hamurZoomableViewReset class="button zoomable-view-button">Fit</button>
        <button hamurZoomableViewPan class="button zoomable-view-button" direction="up">↑</button>
        <button hamurZoomableViewPan class="button zoomable-view-button" direction="down">↓</button>
        <button hamurZoomableViewPan class="button zoomable-view-button" direction="left">←</button>
        <button hamurZoomableViewPan class="button zoomable-view-button" direction="right">
          →
        </button>
      </div>
    </div>
  `,
})
export default class Example {}
