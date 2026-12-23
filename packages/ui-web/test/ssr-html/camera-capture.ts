import type { Primitive } from '@hamur/ui-core/primitive/index'
import { cameraCapturePrimitive, cameraCaptureTags } from '@hamur/ui-dom/camera-capture'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/camera-capture/index'

const PRIMITIVE = cameraCapturePrimitive as unknown as Primitive

/** The tree of `cameraCaptureTree` while `idle`: the StartTrigger and the status. */
function cameraCapture(): WebBuilder {
  const names = nameOf(PRIMITIVE.name)
  return {
    tags: cameraCaptureTags,
    nameOf: names,
    authored: optionNames(PRIMITIVE),
    properties: (props) => ({ [names('root')]: authoredOf(PRIMITIVE, props).properties }),
    markup(props) {
      const instance = serverInstance(PRIMITIVE, props)
      const at = partOf(instance, names, cameraCaptureTags)
      const html = element(
        names('root'),
        cameraCaptureTags.root,
        attributesOf(instance, 'root'),
        at('startTrigger', { text: 'Start camera' }, 'Start camera') + at('status', {}),
        authoredOf(PRIMITIVE, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const cameraCaptureBuilders = (): Record<string, WebBuilder> => ({
  'camera-capture': cameraCapture(),
})
