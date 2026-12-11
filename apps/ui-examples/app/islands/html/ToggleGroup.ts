import { webIsland } from '../../web-island'
import source from './ToggleGroup.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/toggle': () => import('@hamur/ui-web/toggle'),
  '@hamur/ui-web/toggle-group': () => import('@hamur/ui-web/toggle-group'),
})
