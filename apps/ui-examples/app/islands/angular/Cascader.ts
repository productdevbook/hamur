import { Component } from '@angular/core'
import { Cascader } from '@hamur/ui-angular/cascader'

const labels: Record<string, string> = {
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
  kyoto: 'Kyoto',
  korea: 'Korea',
  seoul: 'Seoul',
  busan: 'Busan',
  europe: 'Europe',
  france: 'France',
  paris: 'Paris',
  lyon: 'Lyon',
  germany: 'Germany',
  berlin: 'Berlin',
  munich: 'Munich',
  americas: 'Americas',
  canada: 'Canada',
  toronto: 'Toronto',
  vancouver: 'Vancouver',
  brazil: 'Brazil',
  'sao-paulo': 'São Paulo',
  rio: 'Rio de Janeiro',
}
const children: Record<string, string[]> = {
  asia: ['japan', 'korea'],
  japan: ['tokyo', 'osaka', 'kyoto'],
  korea: ['seoul', 'busan'],
  europe: ['france', 'germany'],
  france: ['paris', 'lyon'],
  germany: ['berlin', 'munich'],
  americas: ['canada', 'brazil'],
  canada: ['toronto', 'vancouver'],
  brazil: ['sao-paulo', 'rio'],
}
const roots = ['asia', 'europe', 'americas']

@Component({
  selector: 'cascader-example',
  imports: [Cascader],
  template: `
    <ng-container
      hamurCascaderRoot
      [items]="roots"
      [getItemChildren]="getItemChildren"
      [itemToStringLabel]="itemToStringLabel"
    >
      <div class="field">
        <div hamurCascaderLabel class="select-label">Location</div>
        <div class="cascader-control">
          <button hamurCascaderTrigger class="select">
            <span
              hamurCascaderValue
              class="select-value cascader-value"
              placeholder="Choose a city"
            ></span>
            <span hamurCascaderIcon class="select-icon"></span>
          </button>
          <button hamurCascaderClear class="cascader-clear" aria-label="Clear">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
      </div>
      <ng-template hamurCascaderPortal>
        <div hamurCascaderPositioner class="select-positioner" [sideOffset]="6">
          <div hamurCascaderPopup class="select-popup cascader-popup">
            <div
              hamurCascaderColumns
              #columns="hamurCascaderColumns"
              class="cascader-columns"
              aria-label="Places"
            >
              @for (column of columns.columns(); track column.level) {
                <div hamurCascaderColumn [column]="column" class="cascader-column">
                  @for (item of column.items; track item) {
                    <div hamurCascaderItem [value]="item" class="cascader-item">
                      <span hamurCascaderItemText class="cascader-item-text"></span>
                      <span hamurCascaderItemIndicator class="cascader-item-indicator">
                        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                          <path d="M3 8.5l3 3 7-7" />
                        </svg>
                      </span>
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
  `,
})
export default class Example {
  readonly roots = roots
  readonly getItemChildren = (value: string) => children[value]
  readonly itemToStringLabel = (value: string) => labels[value]
}
