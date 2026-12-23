import { Component, signal } from '@angular/core'
import { TokenField } from '@hamur/ui-angular/token-field'

interface Entry {
  label: string
  handle: string
}

@Component({
  selector: 'token-field-example',
  imports: [TokenField],
  template: `
    <ng-container
      hamurTokenFieldRoot
      placeholder="Ask something, &#64; a teammate, or start a line with /"
      multiline
      [trigger]="triggers"
      [items]="trigger() === '/' ? commands : people"
      [itemToToken]="toToken"
      (queryChange)="onQueryChange($event)"
    >
      <div class="field">
        <span class="select-label">Prompt</span>
        <div
          hamurTokenFieldInput
          class="token-field"
          aria-label="Prompt"
        ></div>
      </div>
      <ng-template hamurTokenFieldPortal>
        <div hamurTokenFieldPositioner class="select-positioner" [sideOffset]="6">
          <div hamurTokenFieldPopup class="select-popup token-field-popup">
            <div hamurTokenFieldEmpty class="combobox-empty">No matches.</div>
            <div
              hamurTokenFieldList
              [attr.aria-label]="trigger() === '/' ? 'Commands' : 'Teammates'"
              class="select-list"
            >
              <ng-template hamurTokenFieldCollection let-entry>
                <div hamurTokenFieldItem [value]="entry" class="select-item plain">
                  {{ entry.label }}
                </div>
              </ng-template>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly people: Entry[] = [
    { label: 'Alice Johnson', handle: 'alice' },
    { label: 'Ben Okafor', handle: 'ben' },
    { label: 'Chloé Martin', handle: 'chloe' },
    { label: 'Dmitri Ivanov', handle: 'dmitri' },
    { label: 'Emma Larsen', handle: 'emma' },
  ]
  readonly commands: Entry[] = [
    { label: 'Summarize', handle: 'summarize' },
    { label: 'Translate', handle: 'translate' },
    { label: 'Explain', handle: 'explain' },
  ]
  readonly triggers = ['@', { char: '/', startOfLine: true }]
  readonly trigger = signal('@')

  toToken = (entry: Entry, trigger: string) => ({
    text: `${trigger}${entry.handle}`,
    kind: trigger === '/' ? 'command' : 'person',
    value: entry.handle,
  })

  onQueryChange({ query }: { query: { trigger: string } | null }) {
    if (query) this.trigger.set(query.trigger)
  }
}
