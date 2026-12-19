import { webIsland } from '../../web-island'
import source from './ProgressUpload.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/progress': () => import('@hamur/ui-web/progress'),
})
