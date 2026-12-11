import { getSplitterFallbackShare, splitterPrimitive, splitterTags } from '@hamur/ui-dom/splitter'
import type { SplitterApi, SplitterFallbackPanel } from '@hamur/ui-dom/splitter'
import { keyOf } from '../internals/composite'
import { isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { attributeOption } from '../internals/own-parts'
import { defineParts } from '../internals/primitive'
import { ELEMENT_PREFIX } from '../internals/prefix'

const ROOT = `${ELEMENT_PREFIX}-splitter`
const PANEL = `${ROOT}-panel`

/** A size as an attribute holds it: a number (percent), else a length with its unit (`240px`). */
const size = (text: string) => (/^-?\d+(?:\.\d+)?$/.test(text) ? Number(text) : text)
const SIZES = ['defaultSize', 'minSize', 'maxSize', 'collapsedSize', 'collapseThreshold'].map(
  (key) => attributeOption(key, key, size),
)
const sizesOf = (panel: HTMLElement) => Object.assign({}, ...SIZES.map((read) => read(panel)))

/** The share of space a Panel without a size takes before the first layout, from the Panels' props. */
function fallbackShare(host: HTMLElement) {
  const panels = [...host.querySelectorAll(PANEL)].filter(
    (panel) => panel.parentElement?.closest(ROOT) === host,
  ) as unknown as SplitterFallbackPanel[]
  const value = (host as { value?: SplitterFallbackPanel['defaultSize'] }).value
  return getSplitterFallbackShare(
    panels.map((panel) => ({
      value: panel.value,
      defaultSize: panel.defaultSize ?? sizesOf(panel as unknown as HTMLElement).defaultSize,
    })),
    undefined,
    value as never,
  )
}

const parts = defineParts(splitterPrimitive, splitterTags, {
  parts: {
    root: {
      options: (host) => ({ fallbackShare: fallbackShare(host) }),
      bind(_, instance, { host }) {
        ;(instance.api as SplitterApi).setRtl(isRtl(host))
      },
    },
    // A Panel's id is the author's, else a generated one, which its Separators' `aria-controls` name.
    panel: {
      options(host) {
        if (!host.id) host.id = keyOf(host)
        return {
          ...authorLabels(host),
          ...sizesOf(host),
          key: host.getAttribute('value') ?? keyOf(host),
        }
      },
    },
    separator: { options: (host) => ({ ...authorLabels(host), key: keyOf(host) }) },
  },
})

/** Panels a user resizes with the separators between them: `<hamur-splitter>` and its parts. */
export const Splitter = {
  Root: parts.Root,
  Panel: parts.Panel,
  Separator: parts.Separator,
}
