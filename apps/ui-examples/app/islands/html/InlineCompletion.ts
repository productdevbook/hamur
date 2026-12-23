import { webIsland } from '../../web-island'
import source from './InlineCompletion.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/inline-completion': () => import('@hamur/ui-web/inline-completion'),
})
