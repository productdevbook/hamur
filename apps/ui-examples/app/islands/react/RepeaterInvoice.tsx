import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Fieldset } from '@hamur/ui-react/fieldset'
import { Repeater } from '@hamur/ui-react/repeater'

interface Line {
  id: string
  item: string
}

let added = 0
const createLine = (): Line => ({ id: `line-${(added += 1)}`, item: '' })

export default function RepeaterInvoiceExample() {
  const [lines, setLines] = React.useState<Line[]>([
    { id: 'design', item: 'Design' },
    { id: 'build', item: 'Build' },
  ])
  return (
    <Repeater.Root
      className="repeater"
      name="lines"
      value={lines}
      onValueChange={(next) => setLines(next as Line[])}
      createItem={createLine}
      min={1}
      max={5}
    >
      <Repeater.List className="repeater-list" aria-label="Invoice lines">
        {(line: Line, row) => (
          <Repeater.Item key={row.key} className="repeater-item" value={line}>
            <Fieldset.Root className="repeater-columns">
              <Fieldset.Legend className="repeater-legend">Line {row.index + 1}</Fieldset.Legend>
              <Field.Root name={row.name('item')} className="field">
                <Field.Label>Item</Field.Label>
                <Field.Control className="input" defaultValue={line.item} />
              </Field.Root>
              <Field.Root name={row.name('quantity')} className="field">
                <Field.Label>Quantity</Field.Label>
                <Field.Control className="input" type="number" min="1" defaultValue="1" />
              </Field.Root>
              <Field.Root name={row.name('price')} className="field">
                <Field.Label>Price</Field.Label>
                <Field.Control className="input" type="number" min="0" step="0.01" />
              </Field.Root>
            </Fieldset.Root>
            <div className="repeater-actions">
              <Repeater.MoveButton className="button" to="previous">
                Up
              </Repeater.MoveButton>
              <Repeater.MoveButton className="button" to="next">
                Down
              </Repeater.MoveButton>
              <Repeater.Remove className="button">Remove</Repeater.Remove>
            </div>
          </Repeater.Item>
        )}
      </Repeater.List>
      <div className="row">
        <Repeater.Add className="button">Add line</Repeater.Add>
        <Repeater.Undo className="button">Undo remove</Repeater.Undo>
      </div>
      <p className="muted repeater-count">{lines.length} of 5 lines, at least 1</p>
    </Repeater.Root>
  )
}
