import { webIsland } from '../../web-island'
import source from './TextareaAutosize.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/textarea-autosize': () => import('@hamur/ui-web/textarea-autosize'),
})
