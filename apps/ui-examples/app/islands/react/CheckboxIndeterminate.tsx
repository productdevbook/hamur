import * as React from 'react'
import { Checkbox } from '@hamur/ui-react/checkbox'
import { play } from './_play'

const files = ['report.pdf', 'budget.xlsx', 'notes.txt']

export default function CheckboxIndeterminateExample() {
  const [selected, setSelected] = React.useState(['budget.xlsx'])
  const all = selected.length === files.length
  return (
    <div className="stack">
      <div className="checkbox-tree">
        <label className="row">
          <Checkbox.Root
            aria-label="Select all"
            className="checkbox"
            checked={all}
            indeterminate={selected.length > 0 && !all}
            {...play('Root', {
              onCheckedChange: (next: boolean) => setSelected(next ? files : []),
            })}
          >
            <Checkbox.Indicator className="checkbox-indicator" {...play('Indicator')}>
              <span className="checkbox-check">✓</span>
              <span className="checkbox-dash">–</span>
            </Checkbox.Indicator>
          </Checkbox.Root>
          Select all
        </label>
        {files.map((file) => (
          <label className="row nested" key={file}>
            <Checkbox.Root
              aria-label={file}
              className="checkbox"
              checked={selected.includes(file)}
              {...play('Root', {
                onCheckedChange: (next: boolean) =>
                  setSelected((current) =>
                    next ? [...current, file] : current.filter((name) => name !== file),
                  ),
              })}
            >
              <Checkbox.Indicator className="checkbox-indicator" {...play('Indicator')}>
                ✓
              </Checkbox.Indicator>
            </Checkbox.Root>
            {file}
          </label>
        ))}
      </div>
      <p className="muted">
        {selected.length} of {files.length} selected
      </p>
    </div>
  )
}
