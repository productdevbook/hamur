import { Component } from '@angular/core'
import {
  QrCode,
  QrCodeDownloadTrigger,
  QrCodeFrame,
  QrCodeOverlay,
  QrCodePattern,
} from '@hamur/ui/angular/qr-code/qr-code'

@Component({
  selector: 'ui-qr-code-demo',
  imports: [QrCode, QrCodeDownloadTrigger, QrCodeFrame, QrCodeOverlay, QrCodePattern],
  template: `
    <div uiQrCode value="https://example.com/r/42" errorCorrection="H">
      <svg uiQrCodeFrame><path uiQrCodePattern /></svg>
      <div uiQrCodeOverlay>
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
      </div>
      <button uiQrCodeDownloadTrigger>Download PNG</button>
    </div>
  `,
})
export default class Example {}
