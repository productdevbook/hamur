import { webIsland } from '../../web-island'
import source from './OTPField.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/otp-field': () => import('@hamur/ui-web/otp-field'),
  '@hamur/ui-web/separator': () => import('@hamur/ui-web/separator'),
})
