import { webIsland } from '../../web-island'
import source from './Citation.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/citation': () => import('@hamur/ui-web/citation'),
})
