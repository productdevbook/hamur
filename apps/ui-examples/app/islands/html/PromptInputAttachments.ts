import { webIsland } from '../../web-island'
import source from './PromptInputAttachments.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/file-upload': () => import('@hamur/ui-web/file-upload'),
  '@hamur/ui-web/prompt-input': () => import('@hamur/ui-web/prompt-input'),
})
