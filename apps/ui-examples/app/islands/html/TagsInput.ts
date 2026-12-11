import { webIsland } from '../../web-island'
import source from './TagsInput.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/tags-input': () => import('@hamur/ui-web/tags-input'),
})
