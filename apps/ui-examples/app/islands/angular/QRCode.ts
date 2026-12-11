import { Component } from '@angular/core'
import { QrCode } from '@hamur/ui-angular/qr-code'

@Component({
  selector: 'qr-code-example',
  imports: [QrCode],
  template: `
    <div hamurQrCodeRoot class="qr-code" value="https://example.com/r/42">
      <svg hamurQrCodeFrame class="qr-code-frame"><path hamurQrCodePattern /></svg>
    </div>
  `,
})
export default class Example {}
