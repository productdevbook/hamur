import {
  announcementBannerItemPrimitive,
  announcementBannerItemTags,
  announcementBannerPrimitive,
  announcementBannerTags,
} from '@hamur/ui-dom/announcement-banner'
import { getAnnouncementBannerPrehydrationScript } from '@hamur/ui-dom/announcement-banner-prehydration'
import { Show, merge, untrack } from 'solid-js'
import { useCSPContext } from '../csp-provider'
import { followedBy } from '../internals/children'
import { useIsHydrating } from '../internals/hydration'
import { createParts, useRootInstance } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

const announcementBannerRoot: RootCapability = (_instance, options, props) => {
  const csp = useCSPContext()
  const hydrating = useIsHydrating()
  const source = untrack(() => getAnnouncementBannerPrehydrationScript(options as never))
  if (!source) return { props }
  const script = (
    <Show when={hydrating()}>
      <script nonce={csp().nonce} innerHTML={source} />
    </Show>
  )
  return {
    props: merge(props, {
      get children() {
        return followedBy(props.children, script)
      },
    }),
  }
}

export const announcementBannerParts = createParts(
  announcementBannerPrimitive,
  announcementBannerTags,
  announcementBannerRoot,
)
export const announcementBannerItemParts = createParts(
  announcementBannerItemPrimitive,
  announcementBannerItemTags,
  undefined,
  () => {
    const root = useRootInstance(announcementBannerPrimitive, 'AnnouncementBanner')
    return () => ({ root })
  },
)
