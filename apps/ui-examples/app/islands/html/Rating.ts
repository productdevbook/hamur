import { webIsland } from '../../web-island'
import source from './Rating.html?raw'

export default webIsland(source, { '@hamur/ui-web/rating': () => import('@hamur/ui-web/rating') })
