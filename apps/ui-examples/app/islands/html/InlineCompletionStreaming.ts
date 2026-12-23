import { webIsland } from '../../web-island'
import source from './InlineCompletionStreaming.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/inline-completion': () => import('@hamur/ui-web/inline-completion'),
})
