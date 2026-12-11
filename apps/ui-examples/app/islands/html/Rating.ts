import { webIsland } from '../../web-island'
import source from './Rating.html?raw'

export default await webIsland(source, { '@hamur/ui-web/rating': () => import('@hamur/ui-web/rating') })
