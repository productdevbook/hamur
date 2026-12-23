import { webIsland } from '../../web-island'
import source from './SaveBarLeave.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/alert-dialog': () => import('@hamur/ui-web/alert-dialog'),
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/form': () => import('@hamur/ui-web/form'),
  '@hamur/ui-web/input': () => import('@hamur/ui-web/input'),
  '@hamur/ui-web/save-bar': () => import('@hamur/ui-web/save-bar'),
})
