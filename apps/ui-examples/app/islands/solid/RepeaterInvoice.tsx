import { createSignal } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { Fieldset } from '@hamur/ui-solid/fieldset'
import { Repeater } from '@hamur/ui-solid/repeater'

interface Line {
  id: string
  item: string
}

let added = 0
const createLine = (): Line => ({ id: `line-${(added += 1)}`, item: '' })

export default function RepeaterInvoiceExample() {
  const [lines, setLines] = createSignal<Line[]>([
    { id: 'design', item: 'Design' },
    { id: 'build', item: 'Build' },
  ])
  return (
    <Repeater.Root
      class="repeater"
      name="lines"
      value={lines()}
      onValueChange={(next) => setLines(next as Line[])}
      createItem={createLine}
      min={1}
      max={5}
    >
      <Repeater.List class="repeater-list" aria-label="Invoice lines">
        {(line: Line, row) => (
          <Repeater.Item class="repeater-item" value={line}>
            <Fieldset.Root class="repeater-columns">
              <Fieldset.Legend class="repeater-legend">Line {row.index + 1}</Fieldset.Legend>
              <Field.Root name={row.name('item')} class="field">
                <Field.Label>Item</Field.Label>
                <Field.Control class="input" defaultValue={line.item} />
              </Field.Root>
              <Field.Root name={row.name('quantity')} class="field">
                <Field.Label>Quantity</Field.Label>
                <Field.Control class="input" type="number" min="1" defaultValue="1" />
              </Field.Root>
              <Field.Root name={row.name('price')} class="field">
                <Field.Label>Price</Field.Label>
                <Field.Control class="input" type="number" min="0" step="0.01" />
              </Field.Root>
            </Fieldset.Root>
            <div class="repeater-actions">
              <Repeater.MoveButton class="button" to="previous">
                Up
              </Repeater.MoveButton>
              <Repeater.MoveButton class="button" to="next">
                Down
              </Repeater.MoveButton>
              <Repeater.Remove class="button">Remove</Repeater.Remove>
            </div>
          </Repeater.Item>
        )}
      </Repeater.List>
      <div class="row">
        <Repeater.Add class="button">Add line</Repeater.Add>
        <Repeater.Undo class="button">Undo remove</Repeater.Undo>
      </div>
      <p class="muted repeater-count">{lines().length} of 5 lines, at least 1</p>
    </Repeater.Root>
  )
}
