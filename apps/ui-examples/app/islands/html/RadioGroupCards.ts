import { webIsland } from '../../web-island'
import source from './RadioGroupCards.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/radio': () => import('@hamur/ui-web/radio'),
  '@hamur/ui-web/radio-group': () => import('@hamur/ui-web/radio-group'),
})
