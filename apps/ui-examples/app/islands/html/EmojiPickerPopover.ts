import { webIsland } from '../../web-island'
import source from './EmojiPickerPopover.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/emoji-picker': () => import('@hamur/ui-web/emoji-picker'),
  '@hamur/ui-web/popover': () => import('@hamur/ui-web/popover'),
  '@hamur/emoji-data/en': () => import('@hamur/emoji-data/en'),
})
