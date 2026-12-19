import { Separator } from '@hamur/ui-react/separator'
import { play } from './_play'

export default function SeparatorLabelledExample() {
  return (
    <div className="stack">
      <button type="button" className="button">
        Sign in with a passkey
      </button>
      <div className="separator-or">
        <Separator className="separator" {...play('Separator')} />
        <span className="muted">or</span>
        <Separator className="separator" {...play('Separator')} />
      </div>
      <button type="button" className="button">
        Send a sign-in link
      </button>
    </div>
  )
}
