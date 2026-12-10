import { webIsland } from '../../web-island'
import source from './Checkbox.html?raw'

export default webIsland(source, { '@hamur/ui-web/checkbox': () => import('@hamur/ui-web/checkbox') })
