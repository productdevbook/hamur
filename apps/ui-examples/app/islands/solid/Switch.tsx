import { Switch } from '@hamur/ui-solid/switch'
import { play } from './_play'

export default function SwitchExample() {
  return (
    <label class="row">
      <Switch.Root class="switch" defaultChecked {...play('Root')}>
        <Switch.Thumb class="thumb" {...play('Thumb')} />
      </Switch.Root>
      Airplane mode
    </label>
  )
}
