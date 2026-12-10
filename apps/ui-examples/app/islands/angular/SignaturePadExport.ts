import { Component, signal } from '@angular/core'
import { SignaturePad } from '@hamur/ui-angular/signature-pad'
import type { SignaturePadRootActions } from '@hamur/ui-angular/signature-pad'

@Component({
  selector: 'signature-pad-export-example',
  imports: [SignaturePad],
  template: `
    <div class="stack">
      <div hamurSignaturePadRoot class="signature-pad" [actionsRef]="actions">
        <div hamurSignaturePadControl class="signature-pad-control" aria-label="Signature">
          <div hamurSignaturePadGuide class="signature-pad-guide">×</div>
          <svg hamurSignaturePadStrokes></svg>
        </div>
        <button hamurSignaturePadClear class="button signature-pad-button">Clear</button>
      </div>
      <div class="row">
        <button class="button" type="button" (click)="exportSvg()">Export SVG</button>
        <button class="button" type="button" (click)="exportPng()">Export PNG</button>
      </div>
      @if (png()) {
        <img class="signature-pad-image" [src]="png()" alt="The signature as PNG" />
      }
      @if (svg()) {
        <pre class="output signature-pad-svg">{{ svg() }}</pre>
      }
    </div>
  `,
})
export default class Example {
  actions: { current: SignaturePadRootActions | null } = { current: null }
  svg = signal('')
  png = signal('')

  exportSvg() {
    this.svg.set(this.actions.current?.toSVG({ padding: 8 }) || 'The pad is empty.')
  }

  exportPng() {
    this.png.set(this.actions.current?.toDataURL({ padding: 8 }) ?? '')
  }
}
