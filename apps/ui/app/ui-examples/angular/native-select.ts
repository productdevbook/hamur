import { Component } from '@angular/core'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select/native-select'

@Component({
  selector: 'ui-native-select-demo',
  imports: [NativeSelect, NativeSelectOption],
  // aria-label stays on the wrapper; `id` reaches the select, so a <label for> names it.
  template: `
    <div uiNativeSelect aria-label="Status">
      <option uiNativeSelectOption value="">Select status</option>
      <option uiNativeSelectOption value="todo">Todo</option>
      <option uiNativeSelectOption value="in-progress">In Progress</option>
      <option uiNativeSelectOption value="done">Done</option>
      <option uiNativeSelectOption value="cancelled">Cancelled</option>
    </div>
  `,
})
export class Example {}
