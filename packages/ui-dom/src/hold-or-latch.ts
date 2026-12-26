import { isComposingKeyEvent, getHoldEndAction } from '@hamur/ui-core'
import type { HoldEndAction, HoldEndCause, HoldInterruptions } from '@hamur/ui-core'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'

export interface HoldOrLatchParams {
  /** Whether a press can be held; without it every click toggles. */
  enabled: boolean
  /** Whether a press starts the capture now; one that does not is left to its click. */
  canStart: boolean
  /** Whether the capture runs, so a release can end it. */
  active: boolean
  interruptions: HoldInterruptions
  onStart(event: Event): void
  /** The pointer moved by `dx`, `dy` since the press. */
  onMove?: ((dx: number, dy: number, event: PointerEvent) => void) | undefined
  onEnd(action: HoldEndAction, cause: HoldEndCause, event: Event | undefined): void
}

interface Hold {
  since: number
  pointerId?: number
  key?: string
  stop: () => void
}

/**
 * The hold of a button that captures sound (`getHoldEndAction`), by a pointer or by Enter and
 * Space: the press starts the capture, and its release, or what interrupts it, ends the hold. A
 * click with no press behind it, as a screen reader sends, always toggles.
 */
export class HoldOrLatchController {
  private hold: Hold | null = null
  /** Whether the click that follows the pointer's press was already acted on. */
  private ownsClick = false
  private stopKeyUp: (() => void) | null = null

  constructor(private readonly getParams: () => HoldOrLatchParams) {}

  isHeld() {
    return this.hold !== null
  }

  pointerDown(event: PointerEvent, button: HTMLElement) {
    this.ownsClick = false
    const params = this.getParams()
    if (!params.enabled || event.button !== 0 || event.defaultPrevented) return
    if (this.hold || !params.canStart) return
    this.ownsClick = true
    const { clientX, clientY, pointerId } = event
    const doc = ownerDocument(button)
    const own = (next: PointerEvent) => next.pointerId === pointerId
    const stops = [
      addEventListener(doc, 'pointermove', (next) => {
        if (own(next))
          this.getParams().onMove?.(next.clientX - clientX, next.clientY - clientY, next)
      }),
      addEventListener(doc, 'pointerup', (next) => own(next) && this.end('release', next), true),
      addEventListener(
        doc,
        'pointercancel',
        (next) => own(next) && this.end('pointercancel', next),
      ),
      addEventListener(
        button,
        'lostpointercapture',
        (next) => own(next) && this.end('lostpointercapture', next),
      ),
    ]
    this.begin(event, button, stops, { pointerId })
    try {
      button.setPointerCapture(pointerId)
    } catch {
      // A synthetic pointer is not active, so there is nothing to capture.
    }
  }

  keyDown(event: KeyboardEvent, button: HTMLElement) {
    const params = this.getParams()
    if (!params.enabled || (event.key !== 'Enter' && event.key !== ' ')) return
    if (event.defaultPrevented || isComposingKeyEvent(event)) return
    // The repeats of a held key would press the button again.
    if (event.repeat || this.hold) {
      event.preventDefault()
      return
    }
    this.releaseKeyUp()
    if (event.ctrlKey || event.metaKey || event.altKey || !params.canStart) return
    event.preventDefault()
    const { key } = event
    const stops = [
      addEventListener(
        ownerDocument(button),
        'keyup',
        (next) => {
          if (next.key !== key) return
          // Without this, Space clicks the button as it comes up.
          next.preventDefault()
          this.releaseKeyUp()
          if (this.hold?.key === key) this.end('release', next)
        },
        true,
      ),
      // A key that comes up in another window sends no `keyup` here.
      addEventListener(ownerWindow(button), 'blur', () => this.releaseKeyUp()),
    ]
    this.stopKeyUp = () => {
      for (const stop of stops) stop()
    }
    this.begin(
      event,
      button,
      [addEventListener(button, 'blur', (next) => this.end('blur', next))],
      { key },
    )
  }

  /** Whether a click toggles: not the one that ends a press which was already acted on. */
  click(event: MouseEvent): boolean {
    const owned = this.ownsClick && event.detail !== 0
    this.ownsClick = false
    return !owned
  }

  /** Ends the hold and does what the rule says for `cause`; whether there was one. */
  end(cause: HoldEndCause, event?: Event): boolean {
    const { hold } = this
    if (!hold) return false
    this.drop()
    const { active, interruptions, onEnd } = this.getParams()
    const heldFor = performance.now() - hold.since
    onEnd(getHoldEndAction({ cause, heldFor, active, interruptions }), cause, event)
    return true
  }

  /** Forgets the hold: its release does nothing. */
  drop() {
    this.hold?.stop()
    this.hold = null
  }

  dispose() {
    this.drop()
    this.releaseKeyUp()
    this.ownsClick = false
  }

  private releaseKeyUp() {
    this.stopKeyUp?.()
    this.stopKeyUp = null
  }

  private begin(
    event: Event,
    button: HTMLElement,
    stops: (() => void)[],
    press: { pointerId?: number; key?: string },
  ) {
    const win = ownerWindow(button)
    stops.push(
      addEventListener(win, 'blur', (next) => this.end('blur', next)),
      // A long press opens the context menu, which takes the pointer away.
      addEventListener(win, 'contextmenu', (next) => next.preventDefault()),
    )
    this.hold = {
      since: performance.now(),
      ...press,
      stop: () => {
        for (const stop of stops) stop()
      },
    }
    this.getParams().onStart(event)
  }
}
