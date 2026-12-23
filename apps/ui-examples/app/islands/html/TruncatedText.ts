import { webIsland } from '../../web-island'
import source from './TruncatedText.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/tooltip': () => import('@hamur/ui-web/tooltip'),
  '@hamur/ui-web/truncated-text': () => import('@hamur/ui-web/truncated-text'),
})
