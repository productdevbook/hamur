import { webIsland } from '../../web-island'
import source from './Slider.html?raw'

export default await webIsland(source, { '@hamur/ui-web/slider': () => import('@hamur/ui-web/slider') })
