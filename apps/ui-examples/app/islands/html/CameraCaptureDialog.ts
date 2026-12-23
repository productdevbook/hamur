import { webIsland } from '../../web-island'
import source from './CameraCaptureDialog.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/camera-capture': () => import('@hamur/ui-web/camera-capture'),
  '@hamur/ui-web/dialog': () => import('@hamur/ui-web/dialog'),
})
