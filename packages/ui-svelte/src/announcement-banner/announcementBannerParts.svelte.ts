import { useInstance } from '../internals/primitive.svelte'

/** An Item makes its instance with the Root's. */
export function useAnnouncementBannerItem(_uid: string) {
  const root = useInstance('announcement-banner')
  if (!root) {
    throw new Error(
      'Base UI: AnnouncementBannerRootContext is missing. AnnouncementBanner parts must be placed within <AnnouncementBanner.Root>.',
    )
  }
  return () => ({ root })
}
