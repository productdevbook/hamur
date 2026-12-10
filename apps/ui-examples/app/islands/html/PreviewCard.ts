import { webIsland } from '../../web-island'
import source from './PreviewCard.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/preview-card': () => import('@hamur/ui-web/preview-card'),
})
