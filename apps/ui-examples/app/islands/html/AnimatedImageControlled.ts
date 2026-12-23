import { webIsland } from '../../web-island'
import ball from '../../assets/animated-image-ball.gif'
import source from './AnimatedImageControlled.html?raw'

export default await webIsland(
  source,
  { '@hamur/ui-web/animated-image': () => import('@hamur/ui-web/animated-image') },
  { '../../assets/animated-image-ball.gif': ball },
)
