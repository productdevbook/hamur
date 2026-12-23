import { webIsland } from '../../web-island'
import ball from '../../assets/animated-image-ball.gif'
import ballStill from '../../assets/animated-image-ball-still.gif'
import source from './AnimatedImageStill.html?raw'

export default await webIsland(
  source,
  { '@hamur/ui-web/animated-image': () => import('@hamur/ui-web/animated-image') },
  {
    '../../assets/animated-image-ball.gif': ball,
    '../../assets/animated-image-ball-still.gif': ballStill,
  },
)
