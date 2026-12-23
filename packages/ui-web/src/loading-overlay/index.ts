import { loadingOverlayPrimitive, loadingOverlayTags } from '@hamur/ui-dom/loading-overlay'
import { SERVER } from '@hamur/ui-dom/server-base'
import { addStatus } from '../internals/commit'
import { changeEvents } from '../internals/events'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'

const parts: Elements<typeof loadingOverlayPrimitive, typeof loadingOverlayTags> = defineParts(
  loadingOverlayPrimitive,
  loadingOverlayTags,
  {
    parts: {
      root: {
        // A server-rendered blocked region arrives with `data-visible`.
        options: (host) => ({
          ...changeEvents(host, ['blocked']),
          hydrating: SERVER || host.hasAttribute('data-visible'),
        }),
        bind: (_, __, { host }) =>
          addStatus(host, `${ELEMENT_PREFIX}-loading-overlay-status`, 'append'),
      },
    },
  },
)

/**
 * Blocks a region while it is busy: `<hamur-loading-overlay>` around a
 * `<hamur-loading-overlay-content>` and a `<hamur-loading-overlay-overlay>`. Its status region is
 * its last child.
 */
export const LoadingOverlay = {
  Root: parts.Root,
  Content: parts.Content,
  Overlay: parts.Overlay,
}
