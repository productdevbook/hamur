import { webIsland } from '../../web-island'
import source from './TokenFieldTokenize.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/token-field': () => import('@hamur/ui-web/token-field'),
})
