import { getClipboardTriggerText } from '@hamur/ui-dom/clipboard'
import {
  getTimerSegmentLabelText,
  getTimerSegmentText,
  getTimerSeparatorText,
  getTimerValueText,
  timerPrimitive,
  timerTags,
} from '@hamur/ui-dom/timer'
import type { TimerApi } from '@hamur/ui-dom/timer'
import { addStatus, afterCommit } from '../internals/commit'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'
import { fallbackText } from '../internals/text'

const ROOT = `${ELEMENT_PREFIX}-timer`

type UnitHost = HTMLElement & { unit?: string; action?: string }

/** A `unit` or `action` (a value prop, which no attribute holds) written as an attribute too. */
const fromAttribute = (key: 'unit' | 'action') => (host: HTMLElement) => ({
  [key]: (host as UnitHost)[key] ?? host.getAttribute(key) ?? undefined,
})
const unitOf = (host: HTMLElement) => fromAttribute('unit')(host).unit as never

const parts = defineParts(timerPrimitive, timerTags, {
  parts: {
    // The status region is the Root's last child; the controller syncs after every change.
    root: {
      bind(_, instance, { host }) {
        const stops = [
          addStatus(host, `${ROOT}-status`, 'append'),
          afterCommit(host, instance, () => (instance.api as TimerApi).sync(), ['value']),
        ]
        return () => {
          for (const stop of stops) stop()
        }
      },
    },
    // The hidden long form, then the drawn text: the author's content (the Segments), else the formatted time.
    value: {
      bind(element, instance) {
        const doc = element.ownerDocument
        const [first, second] = element.children
        // The two texts a server template already holds are kept, with the drawn one's content.
        const adopted =
          first?.localName === `${ROOT}-value-spoken` && second?.localName === `${ROOT}-value-drawn`
        const spoken = adopted ? first : doc.createElement(`${ROOT}-value-spoken`)
        const drawn = adopted ? second : doc.createElement(`${ROOT}-value-drawn`)
        const own = adopted ? [] : [...element.childNodes]
        if (!adopted) {
          drawn.append(...own)
          element.append(spoken, drawn)
        }
        const authored = adopted ? drawn.childElementCount > 0 : own.length > 0
        const stop = instance.watch((tracker) => {
          const { state, options } = instance.view(tracker)
          const shown = getTimerValueText(state as never, options as never)
          if (spoken.textContent !== shown.spoken) spoken.textContent = shown.spoken
          if (!authored && drawn.textContent !== shown.formatted)
            drawn.textContent = shown.formatted
        })
        return () => {
          stop()
          if (adopted) return
          spoken.remove()
          drawn.remove()
          element.append(...own)
        }
      },
    },
    segment: {
      rebind: true,
      options: fromAttribute('unit'),
      ...fallbackText(
        ({ state, options }, host) => getTimerSegmentText(state, options, unitOf(host)) ?? null,
      ),
    },
    segmentLabel: {
      rebind: true,
      options: fromAttribute('unit'),
      ...fallbackText(
        ({ state, options }, host) =>
          getTimerSegmentLabelText(
            state,
            options,
            unitOf(host),
            (host as { unitDisplay?: never }).unitDisplay,
          ) ?? null,
      ),
    },
    separator: fallbackText(({ state, options }) => getTimerSeparatorText(state, options) ?? null),
    // A Trigger with a visible name takes no generated `aria-label`: its text, read again as it changes.
    trigger: {
      options: (host) => ({
        ...fromAttribute('action')(host),
        text: host.firstElementChild ? getClipboardTriggerText(host.firstElementChild) : undefined,
      }),
      bind(element, _, { refresh }) {
        const observer = new MutationObserver(refresh)
        observer.observe(element, {
          childList: true,
          subtree: true,
          characterData: true,
          attributeFilter: ['aria-hidden'],
        })
        return () => observer.disconnect()
      },
    },
  },
})

/** A countdown or a stopwatch with its controls: `<hamur-timer>` and its parts. */
export const Timer: Pick<
  Elements<typeof timerPrimitive, typeof timerTags>,
  'Root' | 'Label' | 'Value' | 'Segment' | 'SegmentLabel' | 'Separator' | 'Trigger'
> = {
  Root: parts.Root,
  Label: parts.Label,
  Value: parts.Value,
  Segment: parts.Segment,
  SegmentLabel: parts.SegmentLabel,
  Separator: parts.Separator,
  Trigger: parts.Trigger,
}
