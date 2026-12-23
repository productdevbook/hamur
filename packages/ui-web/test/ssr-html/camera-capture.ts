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

const TRIGGERS = [
  ['startTrigger', 'Start camera'],
  ['captureTrigger', 'Take photo'],
  ['retakeTrigger', 'Retake'],
  ['confirmTrigger', 'Use photo'],
  ['stopTrigger', 'Stop'],
] as const

/** The tree of `cameraCaptureTree` while `idle`: the StartTrigger, or every trigger with `keepMounted`, and the status. */
function cameraCapture(): WebBuilder {
  const names = nameOf(PRIMITIVE.name)
  return {
    tags: cameraCaptureTags,
    nameOf: names,
    authored: [...optionNames(PRIMITIVE), 'keep-mounted'],
    properties: (props) => ({ [names('root')]: authoredOf(PRIMITIVE, props).properties }),
    markup({ keepMounted, ...props }) {
      const instance = serverInstance(PRIMITIVE, props)
      const at = partOf(instance, names, cameraCaptureTags)
      const html = element(
        names('root'),
        cameraCaptureTags.root,
        attributesOf(instance, 'root'),
        TRIGGERS.slice(0, keepMounted ? undefined : 1)
          .map(([slot, text]) => at(slot, { keepMounted, text }, text))
          .join('') + at('status', {}),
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
