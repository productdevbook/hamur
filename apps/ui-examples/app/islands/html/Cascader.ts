import { webIsland } from '../../web-island'
import source from './Cascader.html?raw'

export default webIsland(source, { '@hamur/ui-web/cascader': () => import('@hamur/ui-web/cascader') })
