const SIGNS = ['pointerover', 'touchstart', 'focusin', 'keydown']

let signed = false

/** Runs `run` at the reader's first sign on the page, or now when it has been. The function it returns takes that back. */
export function atFirstSign(run: () => void): () => void {
  if (signed) {
    run()
    return () => {}
  }
  const stop = () => {
    for (const type of SIGNS) window.removeEventListener(type, sign)
  }
  const sign = () => {
    signed = true
    stop()
    run()
  }
  for (const type of SIGNS) window.addEventListener(type, sign, { passive: true })
  return stop
}
