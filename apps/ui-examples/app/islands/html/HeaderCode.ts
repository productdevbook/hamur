import { webIsland } from '../../web-island'
import source from './HeaderCode.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/header': () => import('@hamur/ui-web/header'),
})
