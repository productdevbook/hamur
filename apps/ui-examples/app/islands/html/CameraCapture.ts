import { webIsland } from '../../web-island'
import source from './CameraCapture.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/camera-capture': () => import('@hamur/ui-web/camera-capture'),
  '@hamur/ui-web/file-upload': () => import('@hamur/ui-web/file-upload'),
})
