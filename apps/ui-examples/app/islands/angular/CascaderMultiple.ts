import { Component, signal } from '@angular/core'
import { Cascader } from '@hamur/ui-angular/cascader'

const labels: Record<string, string> = {
  americas: 'Americas',
  canada: 'Canada',
  mexico: 'Mexico',
  brazil: 'Brazil',
  europe: 'Europe',
  france: 'France',
  germany: 'Germany',
  spain: 'Spain',
  asia: 'Asia',
  japan: 'Japan',
  korea: 'Korea',
}
const children: Record<string, string[]> = {
  americas: ['canada', 'mexico', 'brazil'],
  europe: ['france', 'germany', 'spain'],
  asia: ['japan', 'korea'],
}
const roots = ['americas', 'europe', 'asia']

@Component({
  selector: 'cascader-multiple-example',
  imports: [Cascader],
  template: `
    <div class="stack">
      <!-- With cascade, checking a region checks its countries; "parents" keeps a whole region as one value. -->
      <ng-container
        hamurCascaderRoot
        [items]="roots"
        [getItemChildren]="getItemChildren"
        [itemToStringLabel]="itemToStringLabel"
        multiple
        cascade
        cascadeValue="parents"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        <div class="field">
          <div hamurCascaderLabel class="select-label">Markets</div>
          <button hamurCascaderTrigger class="select">
            <span
              hamurCascaderValue
              class="select-value cascader-value"
              placeholder="Choose markets"
            ></span>
            <span hamurCascaderIcon class="select-icon"></span>
          </button>
        </div>
        <ng-template hamurCascaderPortal>
          <div hamurCascaderPositioner class="select-positioner" [sideOffset]="6">
            <div hamurCascaderPopup class="select-popup cascader-popup">
              <div
                hamurCascaderColumns
                #columns="hamurCascaderColumns"
                class="cascader-columns"
                aria-label="Markets"
              >
                @for (column of columns.columns(); track column.level) {
                  <div hamurCascaderColumn [column]="column" class="cascader-column">
                    @for (item of column.items; track item) {
                      <div hamurCascaderItem [value]="item" class="cascader-item">
                        <span hamurCascaderItemIndicator keepMounted class="tree-check">
                          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                            <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
                            <path class="tree-check-dash" d="M4 8h8" />
                          </svg>
                        </span>
                        <span hamurCascaderItemText class="cascader-item-text"></span>
                        <span hamurCascaderItemIcon class="cascader-item-icon">
                          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                            <path d="M6 4l4 4-4 4" />
                          </svg>
                        </span>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
      <p class="muted">Value: {{ value().length ? value().join(', ') : '(none)' }}</p>
    </div>
  `,
})
export default class Example {
  readonly roots = roots
  readonly getItemChildren = (item: string) => children[item]
  readonly itemToStringLabel = (item: string) => labels[item]
  readonly value = signal<string[]>(['france'])
}
