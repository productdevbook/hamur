import { webIsland } from '../../web-island'
import source from './TimePicker.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/listbox': () => import('@hamur/ui-web/listbox'),
  '@hamur/ui-web/popover': () => import('@hamur/ui-web/popover'),
  '@hamur/ui-web/time-field': () => import('@hamur/ui-web/time-field'),
})
