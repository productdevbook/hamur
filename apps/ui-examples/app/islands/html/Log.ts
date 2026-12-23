import { webIsland } from '../../web-island'
import source from './Log.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/log': () => import('@hamur/ui-web/log'),
})
