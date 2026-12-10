import { webIsland } from '../../web-island'
import source from './Virtualizer.html?raw'

export default webIsland(source, { '@hamur/ui-web/virtualizer': () => import('@hamur/ui-web/virtualizer') })
