import { Switch } from '@hamur/ui/solid/switch'
import { Label } from '@hamur/ui/solid/label'

export default function SwitchDemo() {
  return (
    <div class="flex items-center gap-2">
      <Switch id="airplane" defaultChecked />
      <Label for="airplane">Airplane mode</Label>
    </div>
  )
}
