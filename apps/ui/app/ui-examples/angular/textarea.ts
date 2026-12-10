import { Component } from '@angular/core'
import { Textarea } from '@/components/ui/textarea/textarea'

@Component({
  selector: 'ui-textarea-demo',
  imports: [Textarea],
  template: `<textarea uiTextarea class="w-80" placeholder="Type your message here."></textarea>`,
})
export class Example {}
