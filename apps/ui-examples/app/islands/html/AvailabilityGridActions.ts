import { webIsland } from '../../web-island'
import source from './AvailabilityGridActions.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/availability-grid': () => import('@hamur/ui-web/availability-grid'),
  '@hamur/ui-web/toggle': () => import('@hamur/ui-web/toggle'),
  '@hamur/ui-web/toggle-group': () => import('@hamur/ui-web/toggle-group'),
})
