import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'

export default function SwitchDemo() {
  return (
    <div class="flex items-center gap-2">
      <Switch id="airplane" defaultChecked />
      <Label for="airplane">Airplane mode</Label>
    </div>
  )
}
