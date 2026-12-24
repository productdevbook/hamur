import { onTestFinished } from 'vitest'

/**
 * One exit animation, of the elements that match `selector`, that runs until `finish`. It turns
 * animations on for the test.
 */
export function holdAnimation(selector: string) {
  let finish!: () => void
  const finished = new Promise<void>((resolve) => {
    finish = resolve
  })
  const prototype = HTMLElement.prototype as { getAnimations?: () => unknown[] }
  const flags = globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }
  const own = Object.getOwnPropertyDescriptor(prototype, 'getAnimations')
  const disabled = flags.BASE_UI_ANIMATIONS_DISABLED
  flags.BASE_UI_ANIMATIONS_DISABLED = false
  prototype.getAnimations = function getAnimations(this: HTMLElement) {
    return this.matches(selector) ? [{ finished }] : []
  }
  onTestFinished(() => {
    flags.BASE_UI_ANIMATIONS_DISABLED = disabled
    if (own) Object.defineProperty(prototype, 'getAnimations', own)
    else delete prototype.getAnimations
  })
  return finish
}
