import { Component } from '@angular/core'
import { Select } from '@hamur/ui-angular/select'

@Component({
  selector: 'select-example',
  imports: [Select],
  template: `
    <ng-container hamurSelectRoot [items]="apples">
      <div class="field">
        <div hamurSelectLabel class="select-label">Apple</div>
        <button hamurSelectTrigger class="select">
          <span hamurSelectValue class="select-value" placeholder="Select apple"></span>
          <span hamurSelectIcon class="select-icon"></span>
        </button>
      </div>
      <ng-template hamurSelectPortal>
        <div hamurSelectPositioner class="select-positioner" [sideOffset]="6">
          <div hamurSelectPopup class="select-popup">
            <div hamurSelectScrollUpArrow class="select-scroll-arrow"></div>
            <div hamurSelectList class="select-list">
              @for (apple of apples; track apple.value) {
                <div hamurSelectItem [value]="apple.value" class="select-item">
                  <span hamurSelectItemIndicator class="select-item-indicator">✓</span>
                  <div hamurSelectItemText class="select-item-text">{{ apple.label }}</div>
                </div>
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
  apples = [
    { label: 'Gala', value: 'gala' },
    { label: 'Fuji', value: 'fuji' },
    { label: 'Honeycrisp', value: 'honeycrisp' },
    { label: 'Granny Smith', value: 'granny-smith' },
    { label: 'Pink Lady', value: 'pink-lady' },
  ]
}
