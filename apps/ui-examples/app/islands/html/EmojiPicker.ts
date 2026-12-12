import { webIsland } from '../../web-island'
import source from './EmojiPicker.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/emoji-picker': () => import('@hamur/ui-web/emoji-picker'),
  '@hamur/emoji-data/en': () => import('@hamur/emoji-data/en'),
})
