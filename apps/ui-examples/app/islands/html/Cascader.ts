import { webIsland } from '../../web-island'
import source from './Cascader.html?raw'

export default await webIsland(source, { '@hamur/ui-web/cascader': () => import('@hamur/ui-web/cascader') })
