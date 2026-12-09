import { Separator } from '@hamur/ui-solid/separator'
import { play } from '../play'

export default function SeparatorExample() {
  return (
    <div class="stack">
      <div>
        <strong>Base UI</strong>
        <p class="muted">An unstyled component library.</p>
      </div>
      <Separator class="separator" {...play('Separator')} />
      <div class="row separated">
        <span>Docs</span>
        <Separator class="separator" orientation="vertical" {...play('Separator')} />
        <span>Components</span>
        <Separator class="separator" orientation="vertical" {...play('Separator')} />
        <span>Releases</span>
      </div>
    </div>
  )
}
