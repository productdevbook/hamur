import { webIsland } from '../../web-island'
import source from './ToggleAction.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/toggle': () => import('@hamur/ui-web/toggle'),
})
