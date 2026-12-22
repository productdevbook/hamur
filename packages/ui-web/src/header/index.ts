import { HEADER_CSS } from '@hamur/ui-core'
import {
  headerPrimitive,
  headerRowPrimitive,
  headerRowTags,
  headerTags,
} from '@hamur/ui-dom/header'
import { changeEvents } from '../internals/events'
import { defineParts } from '../internals/primitive'
import { styleBefore } from '../internals/style'
import { tagRole } from '../internals/text'

const root = defineParts(headerPrimitive, headerTags, {
  parts: {
    root: {
      ...tagRole('banner'),
      options: (host) => changeEvents(host, ['stuck']),
      bind: (element, _instance, { host }) => styleBefore(element, host, HEADER_CSS),
    },
  },
})
// Each Row is an instance of its own.
const row = defineParts(headerRowPrimitive, headerRowTags, {
  parts: { root: { options: (host) => changeEvents(host, ['hidden', 'compact']) } },
})

/** The header of the page: `<hamur-header>` and its `<hamur-header-row>`s. */
export const Header = {
  Root: root.Root,
  Row: row.Root,
}
