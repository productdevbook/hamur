import { Component } from '@angular/core'
import { Textarea } from '@hamur/ui/angular/textarea/textarea'

@Component({
  selector: 'ui-textarea-demo',
  imports: [Textarea],
  template: `<textarea uiTextarea class="w-80 max-w-full" placeholder="Type your message here."></textarea>`,
})
export default class Example {}
