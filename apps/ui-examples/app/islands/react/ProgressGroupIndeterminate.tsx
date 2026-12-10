import * as React from 'react'
import { ProgressGroup } from '@hamur/ui-react/progress-group'

const folders = ['Photos', 'Documents']

export default function ProgressGroupIndeterminateExample() {
  const [value, setValue] = React.useState<number[] | null>(null)
  return (
    <div className="stack">
      <ProgressGroup.Root className="range" value={value}>
        <div className="range-head">
          <ProgressGroup.Label>Backing up</ProgressGroup.Label>
          <ProgressGroup.Value className="muted" />
        </div>
        <ProgressGroup.Track className="range-track range-group-track">
          {folders.map((folder, index) => (
            <ProgressGroup.Indicator key={folder} className="range-group-fill" index={index} />
          ))}
        </ProgressGroup.Track>
        <div className="range-group-legend">
          {folders.map((folder, index) => (
            <ProgressGroup.Item key={folder} className="range-group-item" index={index}>
              <ProgressGroup.ItemLabel>{folder}</ProgressGroup.ItemLabel>
              <ProgressGroup.ItemValue className="muted" />
            </ProgressGroup.Item>
          ))}
        </div>
      </ProgressGroup.Root>
      <div className="row">
        <button type="button" className="button" onClick={() => setValue([30, 20])}>
          Finish scanning
        </button>
        <button type="button" className="button" onClick={() => setValue(null)}>
          Scan again
        </button>
      </div>
    </div>
  )
}
