import { webIsland } from '../../web-island'
import source from './AlertDialog.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/alert-dialog': () => import('@hamur/ui-web/alert-dialog'),
})
