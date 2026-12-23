import { webIsland } from '../../web-island'
import source from './PaymentCardAutoAdvance.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/field': () => import('@hamur/ui-web/field'),
  '@hamur/ui-web/payment-card': () => import('@hamur/ui-web/payment-card'),
})
