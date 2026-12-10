import * as React from 'react'
import { Checkbox } from '@hamur/ui-react/checkbox'
import { CheckboxGroup } from '@hamur/ui-react/checkbox-group'
import { play } from './_play'

const apples = [
  { value: 'fuji-apple', label: 'Fuji' },
  { value: 'gala-apple', label: 'Gala' },
  { value: 'granny-smith-apple', label: 'Granny Smith' },
]

export default function CheckboxGroupParentExample() {
  const [value, setValue] = React.useState<string[]>([])
  return (
    <CheckboxGroup
      aria-labelledby="apples-caption"
      className="checkbox-tree"
      allValues={apples.map((apple) => apple.value)}
      value={value}
      {...play('CheckboxGroup', { onValueChange: setValue })}
    >
      <label className="row" id="apples-caption">
        <Checkbox.Root className="checkbox" parent>
          <Checkbox.Indicator className="checkbox-indicator">
            <span className="checkbox-check">✓</span>
            <span className="checkbox-dash">–</span>
          </Checkbox.Indicator>
        </Checkbox.Root>
        Apples
      </label>
      {apples.map((apple) => (
        <label className="row nested" key={apple.value}>
          <Checkbox.Root className="checkbox" value={apple.value}>
            <Checkbox.Indicator className="checkbox-indicator">✓</Checkbox.Indicator>
          </Checkbox.Root>
          {apple.label}
        </label>
      ))}
    </CheckboxGroup>
  )
}
