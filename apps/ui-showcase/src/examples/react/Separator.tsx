import { Separator } from '@hamur/ui-react/separator'
import { play } from '../play'

export default function SeparatorExample() {
  return (
    <div className="stack">
      <div>
        <strong>Base UI</strong>
        <p className="muted">An unstyled component library.</p>
      </div>
      <Separator className="separator" {...play('Separator')} />
      <div className="row separated">
        <span>Docs</span>
        <Separator className="separator" orientation="vertical" {...play('Separator')} />
        <span>Components</span>
        <Separator className="separator" orientation="vertical" {...play('Separator')} />
        <span>Releases</span>
      </div>
    </div>
  )
}
