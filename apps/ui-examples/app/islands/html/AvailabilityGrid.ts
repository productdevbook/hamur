import { webIsland } from '../../web-island'
import source from './AvailabilityGrid.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/availability-grid': () => import('@hamur/ui-web/availability-grid'),
})
