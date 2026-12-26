import { Component } from '@angular/core'
import {
  TruncatedText,
  TruncatedTextArrow,
  TruncatedTextPopup,
  TruncatedTextPortal,
  TruncatedTextPositioner,
  TruncatedTextText,
} from '@hamur/ui/angular/truncated-text/truncated-text'

@Component({
  selector: 'ui-truncated-text-demo',
  imports: [
    TruncatedText,
    TruncatedTextArrow,
    TruncatedTextPopup,
    TruncatedTextPortal,
    TruncatedTextPositioner,
    TruncatedTextText,
  ],
  template: `
    <ng-container uiTruncatedText>
      <span
        uiTruncatedTextText
        class="w-52"
        text="Quarterly revenue report for the northern region"
      ></span>
      <ng-template uiTruncatedTextPortal>
        <div uiTruncatedTextPositioner [sideOffset]="8">
          <div uiTruncatedTextPopup>
            Quarterly revenue report for the northern region
            <div uiTruncatedTextArrow></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
