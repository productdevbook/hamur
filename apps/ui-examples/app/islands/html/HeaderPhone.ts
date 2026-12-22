import { webIsland } from '../../web-island'
import source from './HeaderPhone.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/drawer': () => import('@hamur/ui-web/drawer'),
  '@hamur/ui-web/header': () => import('@hamur/ui-web/header'),
})
