import { Component, signal } from '@angular/core'
import {
  FloatingPanel,
  type FloatingPanelPosition,
  type FloatingPanelSize,
} from '@hamur/ui-angular/floating-panel'

const MARGIN = 16

@Component({
  selector: 'floating-panel-move-example',
  imports: [FloatingPanel],
  template: `
    <ng-container
      hamurFloatingPanelRoot
      [position]="position()"
      (positionChange)="position.set($event.position)"
      [size]="size()"
      (sizeChange)="size.set($event.size)"
    >
      <button hamurFloatingPanelTrigger class="button">Open panel</button>
      <ng-template hamurFloatingPanelPortal>
        <div hamurFloatingPanelPopup class="floating-panel">
          <div hamurFloatingPanelDragHandle class="floating-panel-bar">
            <h2 hamurFloatingPanelTitle class="floating-panel-title">Position</h2>
            <button
              hamurFloatingPanelClose
              class="floating-panel-button"
              aria-label="Close position"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div hamurFloatingPanelBody class="floating-panel-body">
            <output class="floating-panel-readout"
              >{{ round(position().x) }}, {{ round(position().y) }}</output
            >
            <div class="floating-panel-grid" role="group" aria-label="Corners">
              <button type="button" class="button" (click)="corner(false, false)">Top left</button>
              <button type="button" class="button" (click)="corner(true, false)">Top right</button>
              <button type="button" class="button" (click)="corner(false, true)">
                Bottom left
              </button>
              <button type="button" class="button" (click)="corner(true, true)">
                Bottom right
              </button>
            </div>
            <div class="floating-panel-nudge" role="group" aria-label="Nudge by 10 pixels">
              <button type="button" class="button" (click)="nudge(-10, 0)">Left</button>
              <button type="button" class="button" (click)="nudge(0, -10)">Up</button>
              <button type="button" class="button" (click)="nudge(0, 10)">Down</button>
              <button type="button" class="button" (click)="nudge(10, 0)">Right</button>
            </div>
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
  readonly position = signal<FloatingPanelPosition>({ x: MARGIN, y: MARGIN })
  readonly size = signal<FloatingPanelSize>({ width: 300, height: 240 })
  readonly round = Math.round

  private room() {
    const root = document.documentElement
    return { x: root.clientWidth - this.size().width, y: root.clientHeight - this.size().height }
  }

  corner(right: boolean, bottom: boolean) {
    const max = this.room()
    this.position.set({ x: right ? max.x - MARGIN : MARGIN, y: bottom ? max.y - MARGIN : MARGIN })
  }

  nudge(dx: number, dy: number) {
    const max = this.room()
    const { x, y } = this.position()
    this.position.set({
      x: Math.min(Math.max(x + dx, 0), max.x),
      y: Math.min(Math.max(y + dy, 0), max.y),
    })
  }
}
