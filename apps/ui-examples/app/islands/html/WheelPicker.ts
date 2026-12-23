import { webIsland } from '../../web-island'
import source from './WheelPicker.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/wheel-picker': () => import('@hamur/ui-web/wheel-picker'),
})
