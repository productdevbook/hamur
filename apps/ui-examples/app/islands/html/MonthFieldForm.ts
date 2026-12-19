import { webIsland } from '../../web-island'
import source from './MonthFieldForm.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/form': () => import('@hamur/ui-web/form'),
  '@hamur/ui-web/month-field': () => import('@hamur/ui-web/month-field'),
})
