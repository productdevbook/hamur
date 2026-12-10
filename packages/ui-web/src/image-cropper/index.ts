import {
  ImageCropperFieldLink,
  getImageCropperInstructionsText,
  getImageCropperValueKey,
  imageCropperPrimitive,
  imageCropperTags,
} from '@hamur/ui-dom/image-cropper'
import { addStatus } from '../internals/commit'
import { changeEvents } from '../internals/events'
import { groupRoot, labelRuns } from '../internals/field'
import { listForm } from '../internals/list-form'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { authoredAttributes, defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'
import { fallbackText } from '../internals/text'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-image-cropper`
const INSTRUCTIONS = `${ROOT}-instructions`

type Input = Parameters<ImageCropperFieldLink['write']>[0]

/** The labelable scope outside a Field has no message ids: the link reads none. */
const withMessages = (input: Input): Input =>
  input.labelable.messageIds
    ? input
    : { ...input, labelable: Object.create(input.labelable, { messageIds: { value: [] } }) }

class Link extends ImageCropperFieldLink {
  override write(input: Input) {
    super.write(withMessages(input))
  }

  override sync(input: Input) {
    super.sync(withMessages(input))
  }
}

const group = groupRoot(Link, { scoped: false, groupField: true })

const parts: Elements<typeof imageCropperPrimitive, typeof imageCropperTags> = defineParts(
  imageCropperPrimitive,
  imageCropperTags,
  {
    form: listForm({ slots: ['hiddenInput'], main: 'hiddenInput' }),
    formAssociated: true,
    parts: {
      // The Root is its Field's control through its link, which follows the crop; the author's
      // `aria-labelledby` names it in place of `labels.root`. The changes are events.
      root: {
        ...group,
        options: (host) => ({
          formatLocale: (host as Props).locale,
          'aria-labelledby': authoredAttributes(host).get('aria-labelledby'),
          ...changeEvents(host, ['value', 'zoom', 'rotation', 'flip']),
        }),
        bind(element, instance, part) {
          const stop = group.bind!(element, instance, part)
          // The link applies the options to the controller and follows the crop, as each commit does.
          const stopCrop = instance.watch((tracker) => {
            const { state, options } = instance.view(tracker)
            void getImageCropperValueKey(state as never, options as never)
            for (const key in options) void (options as Props)[key]
            labelRuns.get(instance)?.()
          })
          return () => {
            stopCrop()
            stop?.()
          }
        },
      },
      // The Area ends with its visually hidden instructions, after the Handles the author adds.
      area: {
        bind(element) {
          const remove = addStatus(element as HTMLElement, INSTRUCTIONS, 'append')
          const last = () => {
            const own = element.querySelector(`:scope > ${INSTRUCTIONS}`)
            if (own && element.lastElementChild !== own) element.append(own)
          }
          const observer = new MutationObserver(last)
          observer.observe(element, { childList: true })
          return () => {
            observer.disconnect()
            remove()
          }
        },
      },
      // Its loading status is a `loadingstatuschange` event.
      image: { options: (host) => changeEvents(host, ['loadingStatus']) },
      instructions: fallbackText(({ state, options }) =>
        getImageCropperInstructionsText(state, options),
      ),
      // A `position` attribute is the Handle's position until the property is set.
      handle: {
        options(host) {
          const position = (host as Props).position ?? host.getAttribute('position') ?? undefined
          return { position }
        },
      },
    },
  },
)

/**
 * A crop of an image: `<hamur-image-cropper>` around its Viewport, which wraps your `<img>`, the
 * Area with its Grid and Handles, and the Status region. Form-associated: the form gets the crop
 * under its `name`.
 */
export const ImageCropper: Pick<
  Elements<typeof imageCropperPrimitive, typeof imageCropperTags>,
  'Root' | 'Viewport' | 'Image' | 'Area' | 'Handle' | 'Grid' | 'Status'
> = {
  Root: parts.Root,
  Viewport: parts.Viewport,
  Image: parts.Image,
  Area: parts.Area,
  Handle: parts.Handle,
  Grid: parts.Grid,
  Status: parts.Status,
}
