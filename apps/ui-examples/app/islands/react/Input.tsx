import * as React from 'react'
import { Input } from '@hamur/ui-react/input'
import { play } from './_play'

export default function InputExample() {
  const [value, setValue] = React.useState('')
  return (
    <div className="stack">
      <Input
        className="input"
        aria-label="Name"
        placeholder="Your name"
        {...play('Input', { onValueChange: (next: string) => setValue(next) })}
      />
      <Input
        className="input"
        aria-label="Disabled"
        placeholder="Disabled"
        disabled
        {...play('Input')}
      />
      <p className="muted">You typed: {value}</p>
    </div>
  )
}
