import { Component } from '@angular/core'
import {
  TokenField,
  TokenFieldCollection,
  TokenFieldEmpty,
  TokenFieldInput,
  TokenFieldItem,
  TokenFieldList,
  TokenFieldPopup,
  TokenFieldPortal,
  TokenFieldPositioner,
} from '@hamur/ui/angular/token-field/token-field'

@Component({
  selector: 'ui-token-field-demo',
  imports: [
    TokenField,
    TokenFieldCollection,
    TokenFieldEmpty,
    TokenFieldInput,
    TokenFieldItem,
    TokenFieldList,
    TokenFieldPopup,
    TokenFieldPortal,
    TokenFieldPositioner,
  ],
  template: `
    <ng-container
      uiTokenField
      [items]="people"
      trigger="&#64;"
      [itemToToken]="toToken"
      placeholder="Type &#64; to mention someone"
    >
      <div uiTokenFieldInput class="w-72 max-w-full" aria-label="Message"></div>
      <ng-template uiTokenFieldPortal>
        <div uiTokenFieldPositioner>
          <div uiTokenFieldPopup>
            <div uiTokenFieldEmpty>No matches</div>
            <div uiTokenFieldList aria-label="Teammates">
              <ng-template uiTokenFieldCollection let-person>
                <div uiTokenFieldItem [value]="person">{{ person }}</div>
              </ng-template>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly people = ['Ada', 'Ben', 'Chloé', 'Daria']
  readonly toToken = (person: string) => ({ text: '@' + person, value: person })
}
