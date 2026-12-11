import { Component } from '@angular/core'
import {
  Cascader,
  CascaderClear,
  CascaderColumn,
  CascaderColumns,
  CascaderItem,
  CascaderItemIcon,
  CascaderItemIndicator,
  CascaderItemText,
  CascaderLabel,
  CascaderPopup,
  CascaderPortal,
  CascaderPositioner,
  CascaderTrigger,
  CascaderValue,
} from '@hamur/ui/angular/cascader/cascader'

const labels: Record<string, string> = {
  asia: 'Asia',
  japan: 'Japan',
  tokyo: 'Tokyo',
  osaka: 'Osaka',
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
}
const children: Record<string, string[]> = {
  asia: ['japan', 'korea'],
  japan: ['tokyo', 'osaka'],
  korea: ['seoul', 'busan'],
  europe: ['france', 'germany'],
  france: ['paris', 'lyon'],
  germany: ['berlin', 'munich'],
}

// shadcn has no Cascader; the content follows the headless Cascader's demo.
@Component({
  selector: 'ui-cascader-demo',
  imports: [
    Cascader,
    CascaderClear,
    CascaderColumn,
    CascaderColumns,
    CascaderItem,
    CascaderItemIcon,
    CascaderItemIndicator,
    CascaderItemText,
    CascaderLabel,
    CascaderPopup,
    CascaderPortal,
    CascaderPositioner,
    CascaderTrigger,
    CascaderValue,
  ],
  template: `
    <ng-container
      uiCascader
      [items]="roots"
      [getItemChildren]="getItemChildren"
      [itemToStringLabel]="itemToStringLabel"
      defaultValue="tokyo"
    >
      <div class="grid gap-2">
        <div uiCascaderLabel>Location</div>
        <div class="flex items-center gap-1">
          <button uiCascaderTrigger class="w-64">
            <span uiCascaderValue placeholder="Choose a city"></span>
          </button>
          <button uiCascaderClear></button>
        </div>
      </div>
      <ng-template uiCascaderPortal>
        <div uiCascaderPositioner>
          <div uiCascaderPopup>
            <div uiCascaderColumns #columns="uiCascaderColumns" aria-label="Places">
              @for (column of columns.columns(); track column.level) {
                <div uiCascaderColumn [column]="column">
                  @for (item of column.items; track item) {
                    <div uiCascaderItem [value]="item">
                      <span uiCascaderItemText></span>
                      <span uiCascaderItemIndicator></span>
                      <span uiCascaderItemIcon></span>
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
  readonly roots = ['asia', 'europe']
  readonly getItemChildren = (value: string) => children[value]
  readonly itemToStringLabel = (value: string) => labels[value]
}
