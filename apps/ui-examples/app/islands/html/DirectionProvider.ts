import { webIsland } from '../../web-island'
import source from './DirectionProvider.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/direction-provider': () => import('@hamur/ui-web/direction-provider'),
  '@hamur/ui-web/slider': () => import('@hamur/ui-web/slider'),
})
