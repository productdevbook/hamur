import { webIsland } from '../../web-island'
import source from './VisuallyHidden.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/visually-hidden': () => import('@hamur/ui-web/visually-hidden'),
})
