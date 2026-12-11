import { webIsland } from '../../web-island'
import source from './PasswordInput.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/password-input': () => import('@hamur/ui-web/password-input'),
})
