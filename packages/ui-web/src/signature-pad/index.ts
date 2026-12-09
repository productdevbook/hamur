import {
  SignaturePadFieldLink,
  getSignaturePadControlText,
  getSignaturePadPaths,
  getSignaturePadValue,
  signaturePadPrimitive,
  signaturePadTags,
} from '@hamur/ui-dom/signature-pad'
import type { SignaturePadOptions, SignaturePadView } from '@hamur/ui-dom/signature-pad'
import { addStatus } from '../internals/commit'
import { changeEvents } from '../internals/events'
import { groupRoot, labelRuns } from '../internals/field'
import { listForm } from '../internals/list-form'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'
import { fallbackText, keepAuthored } from '../internals/text'

export {
  getSignatureBounds,
  getSignatureStrokePath,
  isSignatureEmpty,
  signatureToSVG,
} from '@hamur/ui-core'
export { signatureToBlob, signatureToDataURL } from '@hamur/ui-dom'

const ROOT = `${ELEMENT_PREFIX}-signature-pad`
const STATE_TEXT = `${ROOT}-state-text`
const SVG = 'http://www.w3.org/2000/svg'

const group = groupRoot(SignaturePadFieldLink, { scoped: false, groupField: true })

const parts: Elements<typeof signaturePadPrimitive, typeof signaturePadTags> = defineParts(
  signaturePadPrimitive,
  signaturePadTags,
  {
    form: listForm({ slots: ['hiddenInput'], main: 'hiddenInput' }),
    formAssociated: true,
    parts: {
      // The Root is its Field's control through its link; the status region follows it. The
      // strokes are `valuechange` events.
      root: {
        ...group,
        options: (host) => changeEvents(host, ['value']),
        bind(element, instance, part) {
          const stop = group.bind!(element, instance, part)
          const unstatus = addStatus(part.host, `${ROOT}-status`, 'after')
          // The link follows the strokes, which are not the state's `value`.
          const stopStrokes = instance.watch((tracker) => {
            const { state, options } = instance.view(tracker)
            void getSignaturePadValue(state as never, options as never)
            labelRuns.get(instance)?.()
          })
          return () => {
            stopStrokes()
            unstatus()
            stop?.()
          }
        },
      },
      // The Control ends with the state text it is described by.
      control: {
        bind(element) {
          if (element.querySelector(`:scope > ${STATE_TEXT}`)) return undefined
          const text = element.ownerDocument.createElement(STATE_TEXT)
          element.append(text)
          return () => text.remove()
        },
      },
      stateText: fallbackText(({ state, options }) => getSignaturePadControlText(state, options)),
      // The Strokes' `<svg>` draws one filled path per stroke, and the one being drawn.
      strokes: {
        bind(element, instance) {
          const paths = [...element.querySelectorAll<SVGPathElement>(':scope > path')]
          const stop = instance.watch((tracker) => {
            const { state, options } = instance.view(tracker) as {
              state: SignaturePadView & { revision: number }
              options: SignaturePadOptions
            }
            void [state.revision, getSignaturePadValue(state, options)]
            void [options.minStrokeWidth, options.maxStrokeWidth]
            const { paths: drawn, drawing } = getSignaturePadPaths(instance)
            const all = drawing == null ? drawn : [...drawn, drawing]
            while (paths.length > all.length) paths.pop()!.remove()
            all.forEach((d, index) => {
              let path = paths[index]
              if (!path) {
                path = element.ownerDocument.createElementNS(SVG, 'path')
                path.setAttribute('fill', 'currentColor')
                element.append(path)
                paths.push(path)
              }
              path.setAttribute('d', d)
              path.toggleAttribute('data-drawing', drawing != null && index === drawn.length)
            })
          })
          return () => {
            stop()
            for (const path of paths) path.remove()
          }
        },
      },
      status: { rootOf: (host) => host.previousElementSibling },
      // An `aria-label` the author wrote on a button replaces its label text.
      clear: keepAuthored({}, 'aria-label'),
      undo: keepAuthored({}, 'aria-label'),
      redo: keepAuthored({}, 'aria-label'),
    },
  },
)

/**
 * A field for a handwritten signature: `<hamur-signature-pad>` around its Control, whose Strokes
 * wrap your `<svg>`, and the Clear, Undo and Redo buttons. Form-associated: the form gets the
 * strokes under its `name`, in the `format` it names.
 */
export const SignaturePad = {
  Root: parts.Root,
  Control: parts.Control,
  Strokes: parts.Strokes,
  Guide: parts.Guide,
  Clear: parts.Clear,
  Undo: parts.Undo,
  Redo: parts.Redo,
}
