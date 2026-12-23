import { webIsland } from '../../web-island'
import source from './StoriesControlled.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/stories': () => import('@hamur/ui-web/stories'),
})
