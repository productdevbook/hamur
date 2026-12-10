import { webIsland } from '../../web-island'
import source from './Radio.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/radio': () => import('@hamur/ui-web/radio'),
  '@hamur/ui-web/radio-group': () => import('@hamur/ui-web/radio-group'),
})
