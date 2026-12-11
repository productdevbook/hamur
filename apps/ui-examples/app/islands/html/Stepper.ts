import { webIsland } from '../../web-island'
import source from './Stepper.html?raw'

export default await webIsland(source, { '@hamur/ui-web/stepper': () => import('@hamur/ui-web/stepper') })
