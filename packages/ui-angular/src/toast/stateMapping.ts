import { transitionStatusMapping } from '../internals/transitionStatusMapping'

export const toastRootStateAttributesMapping = {
  ...transitionStatusMapping,
  swipeDirection(value: string | undefined) {
    return value ? { 'data-swipe-direction': value } : null
  },
}
