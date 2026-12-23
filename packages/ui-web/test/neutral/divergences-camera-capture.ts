/** The divergences of CameraCapture, by the reasons of `divergences.ts`. A name is a fragment of the full test name. */

/** An absent part keeps its element, `hidden` (`absentPartKeepsElement`): the Video, Preview, ErrorMessage, DeviceSelect and Triggers of another status. */
const absentPartKeepsElement = [
  '<CameraCapture /> > the statuses > shows the parts of each status',
  '<CameraCapture /> > the photo > keeps the track, disabled, during the review and retakes without a new request',
  '<CameraCapture /> > letting the camera go > Stop during the review drops the photo',
  '<CameraCapture /> > errors > NotAllowedError is not-allowed, shown and announced',
  '<CameraCapture /> > errors > SecurityError is not-allowed, shown and announced',
  '<CameraCapture /> > errors > NotFoundError is not-found, shown and announced',
  '<CameraCapture /> > errors > OverconstrainedError is not-found, shown and announced',
  '<CameraCapture /> > errors > NotReadableError is in-use, shown and announced',
  '<CameraCapture /> > errors > AbortError is failed, shown and announced',
  '<CameraCapture /> > errors > tries again from the error',
  '<CameraCapture /> > choosing a camera > lists the cameras after the first start, numbering one the browser does not name',
  '<CameraCapture /> > choosing a camera > has no DeviceSelect with one camera, and follows devicechange',
]

/** A part has no `className` function of its state (`noStateCallback`): its data attributes carry the state. */
const noStateCallback = [
  '<CameraCapture /> > the statuses > hands status, error, mirrored, facing and disabled to className',
]

/** The adapter has no `renderToString` (`serverRendering`): the server markup is the web column of `scripts/ui/ssr-html/ssr-html.ts`. */
const serverRendering = ['<CameraCapture /> > server rendering > ']

export const cameraCaptureDivergences: string[] = [
  ...absentPartKeepsElement,
  ...noStateCallback,
  ...serverRendering,
]
