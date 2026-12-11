import { webIsland } from '../../web-island'
import source from './Carousel.html?raw'

export default await webIsland(source, { '@hamur/ui-web/carousel': () => import('@hamur/ui-web/carousel') })
