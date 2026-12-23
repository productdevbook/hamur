import { webIsland } from '../../web-island'
import source from './StoriesDialog.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/dialog': () => import('@hamur/ui-web/dialog'),
  '@hamur/ui-web/stories': () => import('@hamur/ui-web/stories'),
})
