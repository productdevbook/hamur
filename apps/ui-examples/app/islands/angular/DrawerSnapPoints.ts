import { Component } from '@angular/core'
import { Drawer } from '@hamur/ui-angular/drawer'

const TOP_MARGIN_REM = 1
const VISIBLE_SNAP_POINTS_REM = [30]

function toViewportSnapPoint(heightRem: number) {
  return `${heightRem + TOP_MARGIN_REM}rem`
}

@Component({
  selector: 'drawer-snap-points-example',
  imports: [Drawer],
  template: `
    <ng-container hamurDrawerRoot [snapPoints]="snapPoints">
      <button hamurDrawerTrigger class="button">Open snap drawer</button>
      <ng-template hamurDrawerPortal>
        <div hamurDrawerBackdrop class="backdrop drawer-backdrop"></div>
        <div hamurDrawerViewport class="snap-viewport">
          <div hamurDrawerPopup class="snap-sheet" [style.--top-margin]="topMargin">
            <div class="snap-drag">
              <div class="sheet-handle"></div>
              <h2 hamurDrawerTitle class="sheet-title">Snap points</h2>
            </div>
            <div hamurDrawerContent class="snap-scroll">
              <div class="sheet-content">
                <p hamurDrawerDescription class="sheet-description">
                  Drag the sheet to snap between a compact peek and a near full-height view.
                </p>
                <div class="snap-cards" aria-hidden="true">
                  @for (card of cards; track $index) {
                    <div class="snap-card"></div>
                  }
                </div>
                <div class="sheet-actions end">
                  <button hamurDrawerClose class="button">Close</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly snapPoints = [...VISIBLE_SNAP_POINTS_REM.map(toViewportSnapPoint), 1]
  readonly topMargin = `${TOP_MARGIN_REM}rem`
  readonly cards = Array.from({ length: 20 })
}
