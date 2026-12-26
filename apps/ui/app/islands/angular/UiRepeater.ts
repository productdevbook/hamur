import { Component } from '@angular/core'
import {
  Repeater,
  RepeaterAdd,
  RepeaterHandle,
  RepeaterItem,
  RepeaterList,
  RepeaterMoveButton,
  RepeaterRemove,
  RepeaterUndo,
} from '@hamur/ui/angular/repeater/repeater'

@Component({
  selector: 'ui-repeater-demo',
  imports: [
    Repeater,
    RepeaterAdd,
    RepeaterHandle,
    RepeaterItem,
    RepeaterList,
    RepeaterMoveButton,
    RepeaterRemove,
    RepeaterUndo,
  ],
  template: `
    <div uiRepeater class="max-w-80" [defaultValue]="stops" [createItem]="addStop">
      <ul uiRepeaterList #list="uiRepeaterList" aria-label="Stops">
        @for (row of list.rows(); track row.key) {
          <li uiRepeaterItem [value]="row.item">
            <button uiRepeaterHandle>⠿</button>
            <input
              aria-label="Stop"
              class="h-8 min-w-0 flex-1 rounded-sm border px-2 focus-visible:ring-2 focus-visible:ring-ring"
              [value]="row.item.place"
            />
            <button uiRepeaterMoveButton to="previous">↑</button>
            <button uiRepeaterMoveButton to="next">↓</button>
            <button uiRepeaterRemove>×</button>
          </li>
        }
      </ul>
      <button uiRepeaterAdd>Add stop</button>
      <button uiRepeaterUndo>Undo</button>
    </div>
  `,
})
export default class Example {
  readonly stops = [
    { id: 'a', place: 'Berlin' },
    { id: 'b', place: 'Prague' },
  ]
  readonly addStop = () => ({ id: crypto.randomUUID(), place: '' })
}
