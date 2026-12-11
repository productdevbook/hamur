import { Component } from '@angular/core'
import { Select } from '@hamur/ui-angular/select'

@Component({
  selector: 'select-grouped-example',
  imports: [Select],
  template: `
    <ng-container hamurSelectRoot [items]="groupedProduce">
      <div class="field">
        <div hamurSelectLabel class="select-label">Produce</div>
        <button hamurSelectTrigger class="select">
          <span hamurSelectValue class="select-value" placeholder="Select produce"></span>
          <span hamurSelectIcon class="select-icon"></span>
        </button>
      </div>
      <ng-template hamurSelectPortal>
        <div hamurSelectPositioner class="select-positioner" [sideOffset]="6">
          <div hamurSelectPopup class="select-popup">
            <div hamurSelectScrollUpArrow class="select-scroll-arrow"></div>
            <div hamurSelectList class="select-list">
              @for (group of groupedProduce; track group.value; let last = $last) {
                <div hamurSelectGroup class="select-group">
                  <div hamurSelectGroupLabel class="select-group-label">{{ group.value }}</div>
                  @for (item of group.items; track item.value) {
                    <div hamurSelectItem [value]="item.value" class="select-item">
                      <span hamurSelectItemIndicator class="select-item-indicator">✓</span>
                      <div hamurSelectItemText class="select-item-text">{{ item.label }}</div>
                    </div>
                  }
                </div>
                @if (!last) {
                  <div hamurSelectSeparator class="select-separator"></div>
                }
              }
            </div>
            <div hamurSelectScrollDownArrow class="select-scroll-arrow"></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  groupedProduce = [
    {
      value: 'Fruits',
      items: [
        { value: 'apple', label: 'Apple' },
        { value: 'banana', label: 'Banana' },
        { value: 'mango', label: 'Mango' },
        { value: 'kiwi', label: 'Kiwi' },
        { value: 'grape', label: 'Grape' },
        { value: 'orange', label: 'Orange' },
        { value: 'strawberry', label: 'Strawberry' },
        { value: 'watermelon', label: 'Watermelon' },
      ],
    },
    {
      value: 'Vegetables',
      items: [
        { value: 'broccoli', label: 'Broccoli' },
        { value: 'carrot', label: 'Carrot' },
        { value: 'cauliflower', label: 'Cauliflower' },
        { value: 'cucumber', label: 'Cucumber' },
        { value: 'kale', label: 'Kale' },
        { value: 'pepper', label: 'Bell pepper' },
        { value: 'spinach', label: 'Spinach' },
        { value: 'zucchini', label: 'Zucchini' },
      ],
    },
  ]
}
