import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { TreeSelect } from '@hamur/ui-react/tree-select'
import { play } from '../play'

const labels: Record<string, string> = {
  americas: 'Americas',
  canada: 'Canada',
  mexico: 'Mexico',
  emea: 'EMEA',
  ireland: 'Ireland',
  kenya: 'Kenya',
  apac: 'APAC',
  australia: 'Australia',
  singapore: 'Singapore',
}
const children: Record<string, string[]> = {
  americas: ['canada', 'mexico'],
  emea: ['ireland', 'kenya'],
  apac: ['australia', 'singapore'],
}
const roots = ['americas', 'emea', 'apac']

function renderNodes(values: string[]): React.ReactNode {
  return values.map((value) => (
    <TreeSelect.Item key={value} value={value} className="tree-item" {...play('Item')}>
      <TreeSelect.ItemContent className="tree-row" {...play('ItemContent')}>
        <TreeSelect.ItemToggle keepMounted className="tree-toggle" {...play('ItemToggle')}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M6 4l4 4-4 4" />
          </svg>
        </TreeSelect.ItemToggle>
        <TreeSelect.ItemIndicator keepMounted className="tree-check" {...play('ItemIndicator')}>
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path className="tree-check-mark" d="M3 8.5l3 3 7-7" />
            <path className="tree-check-dash" d="M4 8h8" />
          </svg>
        </TreeSelect.ItemIndicator>
        <TreeSelect.ItemText className="tree-text" {...play('ItemText')}>
          {labels[value]}
        </TreeSelect.ItemText>
      </TreeSelect.ItemContent>
      {children[value] ? (
        <TreeSelect.Group className="tree-group" {...play('Group')}>
          {renderNodes(children[value])}
        </TreeSelect.Group>
      ) : null}
    </TreeSelect.Item>
  ))
}

export default function TreeSelectFormExample() {
  const [submitted, setSubmitted] = React.useState('')
  return (
    <Form
      className="stack"
      onFormSubmit={(_values, details) => {
        const form = details.event.target as HTMLFormElement
        // A multiple tree select submits one entry per value: regions=canada&regions=mexico.
        setSubmitted([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
      }}
    >
      <Field.Root name="regions" className="field">
        <Field.Label className="select-label">Regions</Field.Label>
        <TreeSelect.Root
          multiple
          cascade
          cascadeValue="leaves"
          required
          items={roots}
          getItemChildren={(value: string) => children[value]}
          itemToStringLabel={(value: string) => labels[value]}
          defaultExpanded={roots}
          {...play('Root')}
        >
          <div className="tree-select-row">
            <TreeSelect.Trigger className="select" {...play('Trigger')}>
              <TreeSelect.Value
                className="select-value"
                placeholder="Choose regions"
                {...play('Value')}
              />
              <TreeSelect.Icon className="select-icon" {...play('Icon')} />
            </TreeSelect.Trigger>
            <TreeSelect.Clear
              className="tree-select-clear"
              aria-label="Clear regions"
              {...play('Clear')}
            >
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </TreeSelect.Clear>
          </div>
          <TreeSelect.Portal {...play('Portal')}>
            <TreeSelect.Positioner
              className="select-positioner"
              sideOffset={6}
              {...play('Positioner')}
            >
              <TreeSelect.Popup className="select-popup tree-select-popup" {...play('Popup')}>
                <TreeSelect.Tree
                  className="tree tree-select-tree"
                  aria-label="Regions"
                  {...play('Tree')}
                >
                  {renderNodes(roots)}
                </TreeSelect.Tree>
              </TreeSelect.Popup>
            </TreeSelect.Positioner>
          </TreeSelect.Portal>
        </TreeSelect.Root>
        <Field.Error className="error" />
      </Field.Root>
      <button className="button" type="submit">
        Save
      </button>
      {submitted ? <pre className="output">{submitted}</pre> : null}
    </Form>
  )
}
