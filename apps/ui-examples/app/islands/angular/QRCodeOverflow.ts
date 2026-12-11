import { Component, signal } from '@angular/core'
import { QrCode } from '@hamur/ui-angular/qr-code'

const short = 'https://example.com/r/42'
const long = `${short}#${'x'.repeat(2975)}`

@Component({
  selector: 'qr-code-overflow-example',
  imports: [QrCode],
  template: `
    <div class="stack">
      <div hamurQrCodeRoot class="qr-code" [value]="value()">
        <svg hamurQrCodeFrame class="qr-code-frame"><path hamurQrCodePattern /></svg>
        <p class="muted qr-code-note">Too long for a QR code</p>
        <button hamurQrCodeDownloadTrigger class="button">Download PNG</button>
      </div>
      <button type="button" class="button" (click)="toggle()">
        {{ value() === short ? 'Use a long text' : 'Use a short text' }}
      </button>
      <p class="muted qr-code-log">{{ value().length }} characters</p>
    </div>
  `,
})
export default class Example {
  readonly short = short
  readonly value = signal(short)

  toggle() {
    this.value.set(this.value() === short ? long : short)
  }
}
