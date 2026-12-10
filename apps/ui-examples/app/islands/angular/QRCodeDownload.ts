import { Component } from '@angular/core'
import { QrCode } from '@hamur/ui-angular/qr-code'

@Component({
  selector: 'qr-code-download-example',
  imports: [QrCode],
  template: `
    <div hamurQrCodeRoot class="qr-code" value="https://example.com/r/42">
      <svg hamurQrCodeFrame class="qr-code-frame"><path hamurQrCodePattern /></svg>
      <div class="qr-code-actions">
        <button hamurQrCodeDownloadTrigger class="button" fileName="ticket-42">Download PNG</button>
        <button hamurQrCodeDownloadTrigger class="button" fileName="ticket-42" type="image/svg+xml">
          Download SVG
        </button>
      </div>
    </div>
  `,
})
export default class Example {}
