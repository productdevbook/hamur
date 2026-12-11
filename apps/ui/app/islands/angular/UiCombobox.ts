import { Component } from '@angular/core'
import { ComboboxPortal } from '@hamur/ui-angular/combobox'
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@hamur/ui/angular/combobox/combobox'

const frameworks = ['Next.js', 'SvelteKit', 'Nuxt.js', 'Remix', 'Astro']

@Component({
  selector: 'ui-combobox-demo',
  imports: [
    Combobox,
    ComboboxCollection,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
    ComboboxPortal,
  ],
  template: `
    <ng-container uiCombobox [items]="frameworks">
      <div uiComboboxInput placeholder="Select a framework" aria-label="Framework"></div>
      <ng-template hamurComboboxPortal>
        <div uiComboboxContent>
          <div uiComboboxEmpty>No items found.</div>
          <div uiComboboxList>
            <ng-template uiComboboxCollection let-item>
              <div uiComboboxItem [value]="item">{{ item }}</div>
            </ng-template>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly frameworks = frameworks
}
