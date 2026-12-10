/** The data attribute of the swipe direction, as upstream's state mapping writes it. */
export const toastRootStateAttributesMapping = {
  swipeDirection: (value: string | undefined) => (value ? { 'data-swipe-direction': value } : null),
}
