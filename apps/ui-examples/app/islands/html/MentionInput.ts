import { webIsland } from '../../web-island'
import source from './MentionInput.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/mention-input': () => import('@hamur/ui-web/mention-input'),
})
