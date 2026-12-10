import { Component } from '@angular/core'
import {
  Clipboard,
  ClipboardIndicator,
  ClipboardInput,
  ClipboardLabel,
  ClipboardTrigger,
} from '@hamur/ui/angular/clipboard/clipboard'

@Component({
  selector: 'ui-clipboard-demo',
  imports: [Clipboard, ClipboardIndicator, ClipboardInput, ClipboardLabel, ClipboardTrigger],
  template: `
    <div uiClipboard value="https://example.com/r/42" class="max-w-sm">
      <label uiClipboardLabel>Share link</label>
      <input uiClipboardInput />
      <button uiClipboardTrigger><span uiClipboardIndicator></span></button>
    </div>
  `,
})
export default class Example {}
