/** Where a popup is on its open path (01 · Popup layer). `pending` waits for an async action. */
export type OpenStatus = 'closed' | 'pending' | 'opening' | 'open' | 'closing'

export interface OpenDetails {
  readonly reason: string
  readonly event?: Event | undefined
  readonly trigger?: Element | undefined
}

/** The work the open path orders; the popup layer does it (DOM work, `popup.ts`). */
export interface OpenPathHost {
  /** Runs the change (`onOpenChange`, which may cancel); false when canceled. */
  accept(open: boolean, details: OpenDetails): boolean
  /** The open state after the change, the controlled value winning. */
  isOpen(): boolean
  /** Into `opening` from `closed` or `pending`: mount, the layer, the modal side effects. */
  show(): void
  /** Back into `opening` from `closing`: the layer and `inert` again. */
  resume(): void
  /** Into `closing`: `inert` off, the layer popped, the document listeners removed. */
  release(): void
  /** Into `closed` from `closing`: focus returned, the scroll lock released, unmounted. */
  hide(): void
  /** Writes the status the parts render (`data-starting-style`, `data-ending-style`). */
  status(status: OpenStatus): void
  /** Waits for the popup's animations; returns the cancel. */
  wait(done: () => void): () => void
}

/** The one path every open and close runs through. */
export interface OpenPath {
  readonly status: OpenStatus
  /** A user's or the api's request: the change first, then the steps. */
  request(open: boolean, details: OpenDetails, action?: () => Promise<unknown>): void
  /** A controlled `open`: the steps without the change. */
  sync(open: boolean): void
  destroy(): void
}

/** The open path as steps: the order is the code's order. */
export function createOpenSteps(host: OpenPathHost): OpenPath {
  let status: OpenStatus = 'closed'
  let cancelWait = () => {}
  let action = 0

  const enter = (next: OpenStatus) => {
    status = next
    host.status(next)
  }
  const opened = () => enter('open')
  const closed = () => {
    host.hide()
    enter('closed')
  }

  const sync = (open: boolean) => {
    if (open && (status === 'closed' || status === 'closing')) {
      cancelWait()
      if (status === 'closed') {
        host.show()
      } else {
        host.resume()
      }
      enter('opening')
      cancelWait = host.wait(opened)
    } else if (!open && (status === 'opening' || status === 'open')) {
      cancelWait()
      host.release()
      enter('closing')
      cancelWait = host.wait(closed)
    } else if (!open && status === 'pending') {
      action += 1
      enter('closed')
    }
  }

  const request = (open: boolean, details: OpenDetails, run?: () => Promise<unknown>) => {
    if (open && run && status === 'closed') {
      const token = (action += 1)
      enter('pending')
      run().then(
        () => {
          if (token !== action) {
            return
          }
          action += 1
          if (host.accept(true, details) && host.isOpen()) {
            status = 'closed'
            sync(true)
          } else {
            enter('closed')
          }
        },
        () => {
          if (token === action) {
            action += 1
            enter('closed')
          }
        },
      )
      return
    }
    if (status === 'pending') {
      if (!open) {
        sync(false)
      }
      return
    }
    if (open !== host.isOpen() && !host.accept(open, details)) {
      return
    }
    sync(host.isOpen())
  }

  return {
    get status() {
      return status
    },
    request,
    sync: (open) => {
      if (status !== 'pending') {
        sync(open)
      }
    },
    destroy() {
      action += 1
      cancelWait()
    },
  }
}
