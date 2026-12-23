import { webIsland } from '../../web-island'
import source from './CameraCaptureScan.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/camera-capture': () => import('@hamur/ui-web/camera-capture'),
})
