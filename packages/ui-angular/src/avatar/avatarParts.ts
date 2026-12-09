import { afterRenderEffect, untracked } from '@angular/core'
import { avatarPrimitive } from '@hamur/ui-dom/avatar'
import type { ImageLoadingStatus } from '@hamur/ui-core/avatar'
import type { AvatarApi } from '@hamur/ui-dom/avatar'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

interface ImageOwner {
  src(): unknown
  srcSet(): unknown
  sizes(): unknown
  crossOrigin(): unknown
  referrerPolicy(): unknown
  keepMounted(): unknown
  loadingStatusChange: { emit(status: never): void }
}

/** Angular's Image capability: the work of the part while it renders nothing, in the browser only. */
export function injectAvatarImage(owner: ImageOwner): PartHooks {
  const root = injectRoot(avatarPrimitive)
  const api = () => instanceOf(root).api as AvatarApi
  afterRenderEffect((onCleanup) => onCleanup(untracked(() => api().mountImage())))
  afterRenderEffect((onCleanup) => {
    owner.src()
    owner.srcSet()
    owner.sizes()
    owner.crossOrigin()
    owner.referrerPolicy()
    owner.keepMounted()
    onCleanup(untracked(() => api().image()))
  })
  return {
    root,
    props: () => ({
      onLoadingStatusChange: (status: never) => owner.loadingStatusChange.emit(status),
    }),
  }
}

/** Angular's Fallback capability. `numberAttribute` gives NaN for an unset `[delay]`, which is no delay. */
export function injectAvatarFallback(owner: { delay(): number }): PartHooks {
  const root = injectRoot(avatarPrimitive)
  afterRenderEffect((onCleanup) => {
    owner.delay()
    onCleanup(untracked(() => (instanceOf(root).api as AvatarApi).fallback()))
  })
  return {
    root,
    props: () => ({ delay: owner.delay() || 0 }),
  }
}

/** `AvatarRoot.setImageLoadingStatus`: writes the status the three parts read. */
export function injectSetStatus(): (status: ImageLoadingStatus) => void {
  const root = injectRoot(avatarPrimitive)
  return (status) => (instanceOf(root).api as AvatarApi).setStatus(status)
}
