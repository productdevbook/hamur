import { infiniteScrollPrimitive, infiniteScrollTags } from '@hamur/ui-dom/infinite-scroll'
import type { InfiniteScrollApi } from '@hamur/ui-dom/infinite-scroll'
import { addStatus, afterCommit } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { tagRole } from '../internals/text'

const ROOT = `${ELEMENT_PREFIX}-infinite-scroll`
const SENTINEL = `${ROOT}-sentinel`

const keyed: PartHooks = { options: (host) => ({ key: keyOf(host) }) }

/** A part of a Sentinel: its own key and the side of the Sentinel around it. */
const sided: PartHooks = {
  options(host) {
    const sentinel = host.parentElement?.closest(SENTINEL)
    const side = sentinel ? (sentinel.getAttribute('side') ?? 'end') : undefined
    return { key: keyOf(host), ...(side && { side }) }
  },
  bind(_, __, { host, refresh }) {
    const sentinel = host.parentElement?.closest(SENTINEL)
    if (!sentinel) return undefined
    const observer = new MutationObserver(refresh)
    observer.observe(sentinel, { attributes: true, attributeFilter: ['side'] })
    return () => observer.disconnect()
  },
}

const parts: Elements<typeof infiniteScrollPrimitive, typeof infiniteScrollTags> = defineParts(
  infiniteScrollPrimitive,
  infiniteScrollTags,
  {
    parts: {
      // The status region at the Root's end, which the five render; the controller runs after each commit.
      root: {
        bind(_, instance, { host }) {
          const removeStatus = addStatus(host, `${ROOT}-status`, 'append')
          const afterRender = () => (instance.api as unknown as InfiniteScrollApi).afterRender()
          const stop = afterCommit(host, instance, afterRender)
          queueMicrotask(() => {
            if (!instance.destroyed && host.isConnected) afterRender()
          })
          return () => {
            stop()
            removeStatus()
          }
        },
      },
      article: { ...keyed, ...tagRole('article') },
      sentinel: keyed,
      trigger: sided,
      loading: sided,
      error: sided,
      end: sided,
    },
  },
)

/**
 * Loads more content as the reader nears either end of a feed: `<hamur-infinite-scroll>` around a
 * `<hamur-infinite-scroll-feed>` of `<hamur-infinite-scroll-article>`s and a Sentinel per side,
 * with its Trigger, Loading, Error and End. Its status region is its last child.
 */
export const InfiniteScroll = {
  Root: parts.Root,
  Feed: parts.Feed,
  Article: parts.Article,
  Sentinel: parts.Sentinel,
  Trigger: parts.Trigger,
  Loading: parts.Loading,
  Error: parts.Error,
  End: parts.End,
}
