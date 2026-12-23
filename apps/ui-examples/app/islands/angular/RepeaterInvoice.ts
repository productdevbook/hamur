import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Fieldset } from '@hamur/ui-angular/fieldset'
import { Repeater } from '@hamur/ui-angular/repeater'

interface Line {
  id: string
  item: string
}

@Component({
  selector: 'repeater-invoice-example',
  imports: [Field, Fieldset, Repeater],
  template: `
    <div
      hamurRepeaterRoot
      class="repeater"
      name="lines"
      [value]="lines()"
      [createItem]="createLine"
      [min]="1"
      [max]="5"
      (valueChange)="onValueChange($event.value)"
    >
      <ul hamurRepeaterList #list="hamurRepeaterList" class="repeater-list" aria-label="Invoice lines">
        @for (row of list.rows(); track row.key) {
          <li hamurRepeaterItem class="repeater-item" [value]="row.item">
            <fieldset hamurFieldsetRoot class="repeater-columns">
              <legend hamurFieldsetLegend class="repeater-legend">Line {{ row.index + 1 }}</legend>
              <div hamurFieldRoot [name]="row.name('item')" class="field">
                <label hamurFieldLabel>Item</label>
                <input hamurFieldControl class="input" [defaultValue]="row.item.item" />
              </div>
              <div hamurFieldRoot [name]="row.name('quantity')" class="field">
                <label hamurFieldLabel>Quantity</label>
                <input hamurFieldControl class="input" type="number" min="1" defaultValue="1" />
              </div>
              <div hamurFieldRoot [name]="row.name('price')" class="field">
                <label hamurFieldLabel>Price</label>
                <input hamurFieldControl class="input" type="number" min="0" step="0.01" />
              </div>
            </fieldset>
            <div class="repeater-actions">
              <button hamurRepeaterMoveButton class="button" to="previous">Up</button>
              <button hamurRepeaterMoveButton class="button" to="next">Down</button>
              <button hamurRepeaterRemove class="button">Remove</button>
            </div>
          </li>
        }
      </ul>
      <div class="row">
        <button hamurRepeaterAdd class="button">Add line</button>
        <button hamurRepeaterUndo class="button">Undo remove</button>
      </div>
      <p class="muted repeater-count">{{ lines().length }} of 5 lines, at least 1</p>
    </div>
  `,
})
export default class Example {
  lines = signal<readonly Line[]>([
    { id: 'design', item: 'Design' },
    { id: 'build', item: 'Build' },
  ])
  added = 0
  createLine = (): Line => ({ id: `line-${(this.added += 1)}`, item: '' })

  onValueChange(next: readonly unknown[]) {
    this.lines.set(next as readonly Line[])
  }
}
