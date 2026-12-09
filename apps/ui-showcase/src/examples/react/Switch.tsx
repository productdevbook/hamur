import { Switch } from '@hamur/ui-react/switch'
import { play } from '../play'

export default function SwitchExample() {
  return (
    <label className="row">
      <Switch.Root className="switch" defaultChecked {...play('Root')}>
        <Switch.Thumb className="thumb" {...play('Thumb')} />
      </Switch.Root>
      Airplane mode
    </label>
  )
}
