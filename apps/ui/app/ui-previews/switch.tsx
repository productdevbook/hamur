import { Switch } from '@hamur/ui/react/switch'
import { Label } from '@hamur/ui/react/label'

export default function SwitchDemo() {
  return (
    <div className="flex items-center gap-2">
      <Switch id="airplane" defaultChecked />
      <Label htmlFor="airplane">Airplane mode</Label>
    </div>
  )
}
