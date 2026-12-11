import * as React from 'react'
import { Button } from '@hamur/ui-react/button'
import { play } from './_play'

export default function ButtonExample() {
  const [count, setCount] = React.useState(0)
  return (
    <div className="stack">
      <div className="row">
        <Button className="button" onClick={() => setCount(count + 1)} {...play('Button')}>
          Save changes
        </Button>
        <Button className="button" disabled {...play('Button')}>
          Disabled
        </Button>
        <Button className="button" disabled focusableWhenDisabled {...play('Button')}>
          Focusable
        </Button>
      </div>
      <p className="muted">Saved {count} times</p>
    </div>
  )
}
