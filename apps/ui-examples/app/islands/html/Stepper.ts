import { webIsland } from '../../web-island'
import source from './Stepper.html?raw'

export default webIsland(source, { '@hamur/ui-web/stepper': () => import('@hamur/ui-web/stepper') })
