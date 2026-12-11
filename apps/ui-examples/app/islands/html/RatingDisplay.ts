import { webIsland } from '../../web-island'
import source from './RatingDisplay.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/rating-display': () => import('@hamur/ui-web/rating-display'),
})
