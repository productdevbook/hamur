import { Component } from '@angular/core'
import { FloatingPanel } from '@hamur/ui-angular/floating-panel'

@Component({
  selector: 'floating-panel-example',
  imports: [FloatingPanel],
  template: `
    <ng-container hamurFloatingPanelRoot [defaultSize]="{ width: 320, height: 260 }">
      <button hamurFloatingPanelTrigger class="button">Open layers</button>
      <ng-template hamurFloatingPanelPortal>
        <div hamurFloatingPanelPopup class="floating-panel">
          <div hamurFloatingPanelDragHandle class="floating-panel-bar">
            <h2 hamurFloatingPanelTitle class="floating-panel-title">Layers</h2>
            <button hamurFloatingPanelMinimize class="floating-panel-button">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14" />
              </svg>
            </button>
            <button hamurFloatingPanelMaximize class="floating-panel-button">
              <svg class="floating-panel-icon-maximize" viewBox="0 0 24 24" aria-hidden="true">
                <rect width="16" height="16" x="4" y="4" />
              </svg>
              <svg class="floating-panel-icon-restore" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 8V4h12v12h-4M4 8h12v12H4z" />
              </svg>
            </button>
            <button hamurFloatingPanelClose class="floating-panel-button" aria-label="Close layers">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div hamurFloatingPanelBody class="floating-panel-body">
            <p hamurFloatingPanelDescription class="muted">
              Drag the title bar to move the panel. Focused, the arrow keys move it and Alt with the
              arrow keys resizes it.
            </p>
            <ul class="floating-panel-list">
              @for (layer of layers; track layer) {
                <li>{{ layer }}</li>
              }
            </ul>
          </div>
          <div hamurFloatingPanelResizeHandle class="floating-panel-resize" position="bottom-right">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 13 13 21M21 19l-2 2" />
            </svg>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly layers = ['Header', 'Hero image', 'Headline', 'Body copy', 'Sign-up form', 'Footer']
}
