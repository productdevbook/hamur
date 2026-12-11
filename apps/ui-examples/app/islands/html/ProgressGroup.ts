import { webIsland } from '../../web-island'
import source from './ProgressGroup.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/progress-group': () => import('@hamur/ui-web/progress-group'),
})
