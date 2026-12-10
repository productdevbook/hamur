import { webIsland } from '../../web-island'
import source from './Slider.html?raw'

export default webIsland(source, { '@hamur/ui-web/slider': () => import('@hamur/ui-web/slider') })
