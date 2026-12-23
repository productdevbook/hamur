import { webIsland } from '../../web-island'
import source from './TruncatedTextPopover.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/popover': () => import('@hamur/ui-web/popover'),
  '@hamur/ui-web/truncated-text': () => import('@hamur/ui-web/truncated-text'),
})
