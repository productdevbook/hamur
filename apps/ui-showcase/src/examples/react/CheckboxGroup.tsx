import * as React from 'react'
import { Checkbox } from '@hamur/ui-react/checkbox'
import { CheckboxGroup } from '@hamur/ui-react/checkbox-group'
import { play } from '../play'

const fruits = ['apple', 'banana', 'cherry']

export default function CheckboxGroupExample() {
  const [value, setValue] = React.useState<string[]>(['banana'])
  return (
    <div className="stack">
      <CheckboxGroup
        className="stack"
        allValues={fruits}
        value={value}
        {...play('CheckboxGroup', { onValueChange: setValue })}
      >
        <label className="row">
          <Checkbox.Root className="checkbox" parent>
            <Checkbox.Indicator className="checkbox-indicator"><span className="checkbox-check">✓</span><span className="checkbox-dash">–</span></Checkbox.Indicator>
          </Checkbox.Root>
          All fruit
        </label>
        {fruits.map((fruit) => (
          <label className="row nested" key={fruit}>
            <Checkbox.Root className="checkbox" value={fruit}>
              <Checkbox.Indicator className="checkbox-indicator">✓</Checkbox.Indicator>
            </Checkbox.Root>
            {fruit}
          </label>
        ))}
      </CheckboxGroup>
      <p className="muted">Selected: {value.join(', ') || 'none'}</p>
    </div>
  )
}
