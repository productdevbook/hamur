import { webIsland } from '../../web-island'
import source from './Scheduler.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/scheduler': () => import('@hamur/ui-web/scheduler'),
  '@hamur/ui-web/toggle': () => import('@hamur/ui-web/toggle'),
  '@hamur/ui-web/toggle-group': () => import('@hamur/ui-web/toggle-group'),
})
