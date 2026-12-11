import { webIsland } from '../../web-island'
import source from './RadioGroup.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/checkbox': () => import('@hamur/ui-web/checkbox'),
  '@hamur/ui-web/radio': () => import('@hamur/ui-web/radio'),
  '@hamur/ui-web/radio-group': () => import('@hamur/ui-web/radio-group'),
})
