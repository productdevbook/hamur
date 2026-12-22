import { webIsland } from '../../web-island'
import source from './HeaderSmall.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/header': () => import('@hamur/ui-web/header'),
})
