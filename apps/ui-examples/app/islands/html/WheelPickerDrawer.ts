import { webIsland } from '../../web-island'
import source from './WheelPickerDrawer.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/drawer': () => import('@hamur/ui-web/drawer'),
  '@hamur/ui-web/wheel-picker': () => import('@hamur/ui-web/wheel-picker'),
})
