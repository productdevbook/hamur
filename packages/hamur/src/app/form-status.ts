import { createFormOwner, type FunctionForm } from "./action-runner.ts"

/** What `useFormStatus()` returns inside a `Form`. */
export interface FormStatus {
  pending: boolean
  data: FormData | null
  action: string | null
}

export interface FormStatusStore extends FunctionForm {
  /** The same object until the status changed, so it can be a store snapshot. */
  get(): FormStatus
  subscribe(listener: () => void): () => void
  /** The `FormData` of a submission that was accepted (`call` of `enhance`); held until the last running post settles. */
  submitted(formData: FormData): void
}

export const IDLE_FORM_STATUS: FormStatus = { pending: false, data: null, action: null }

/** The running post of one `Form action={fn}`, which it reports with `track`. */
export function createFormStatus(): FormStatusStore {
  let mine: FormData | undefined
  let last = IDLE_FORM_STATUS
  let posting = 0
  let postingTo: string | null = null
  const listeners = new Set<() => void>()
  const notify = () => {
    for (const listener of [...listeners]) listener()
  }
  return {
    owner: createFormOwner(),
    get() {
      const next = posting > 0 ? { pending: true, data: mine ?? null, action: postingTo } : IDLE_FORM_STATUS
      if (next.pending === last.pending && next.data === last.data && next.action === last.action) return last
      return (last = next)
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    submitted(formData) {
      mine = formData
    },
    track(done, action) {
      posting++
      postingTo = action
      notify()
      void done
        .then(
          () => undefined,
          () => undefined,
        )
        .then(() => {
          if (--posting === 0) {
            mine = undefined
            last = IDLE_FORM_STATUS
          }
          notify()
        })
    },
  }
}
