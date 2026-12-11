import { Component } from '@angular/core'
import { QrCode } from '@hamur/ui-angular/qr-code'

@Component({
  selector: 'qr-code-logo-example',
  imports: [QrCode],
  template: `
    <div hamurQrCodeRoot class="qr-code" value="https://example.com/r/42" errorCorrection="H">
      <svg hamurQrCodeFrame class="qr-code-frame"><path hamurQrCodePattern /></svg>
      <div hamurQrCodeOverlay class="qr-code-overlay">
        <svg width="24" height="24" viewBox="0 0 24 24">
          <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
      </div>
    </div>
  `,
})
export default class Example {}
