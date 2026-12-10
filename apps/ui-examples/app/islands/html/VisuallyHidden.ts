import { webIsland } from '../../web-island'
import source from './VisuallyHidden.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/visually-hidden': () => import('@hamur/ui-web/visually-hidden'),
})
