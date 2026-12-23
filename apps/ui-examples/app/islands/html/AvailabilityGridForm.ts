import { webIsland } from '../../web-island'
import source from './AvailabilityGridForm.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/availability-grid': () => import('@hamur/ui-web/availability-grid'),
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/form': () => import('@hamur/ui-web/form'),
})
