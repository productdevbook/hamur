import { webIsland } from '../../web-island'
import source from './AvatarGroup.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/avatar': () => import('@hamur/ui-web/avatar'),
})
