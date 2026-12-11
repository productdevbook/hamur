import { webIsland } from '../../web-island'
import source from './PreviewCard.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/preview-card': () => import('@hamur/ui-web/preview-card'),
})
