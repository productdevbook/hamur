import { Component } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'

@Component({
  selector: 'listbox-grouped-example',
  imports: [Listbox],
  template: `
    <div class="field">
      <div id="listbox-produce-label" class="listbox-label">Produce</div>
      <div hamurListboxRoot class="listbox" aria-labelledby="listbox-produce-label">
        @for (group of produce; track group.value; let last = $last) {
          <div hamurListboxGroup class="listbox-group">
            <div hamurListboxGroupLabel class="listbox-group-label">{{ group.value }}</div>
            @for (item of group.items; track item.value) {
              <div hamurListboxItem [value]="item.value" class="listbox-item">
                <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
                <div hamurListboxItemText class="listbox-item-text">{{ item.label }}</div>
              </div>
            }
          </div>
          @if (!last) {
            <div hamurListboxSeparator class="listbox-separator"></div>
          }
        }
      </div>
    </div>
  `,
})
export default class Example {
  produce = [
    {
      value: 'Fruits',
      items: [
        { value: 'apple', label: 'Apple' },
        { value: 'banana', label: 'Banana' },
        { value: 'orange', label: 'Orange' },
      ],
    },
    {
      value: 'Vegetables',
      items: [
        { value: 'broccoli', label: 'Broccoli' },
        { value: 'carrot', label: 'Carrot' },
        { value: 'spinach', label: 'Spinach' },
      ],
    },
  ]
}
