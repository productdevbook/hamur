import type { ErrorPageProps, ErrorStore } from "hamur/app"

export function watchErrors(store: ErrorStore, render: (error: ErrorPageProps | undefined) => void) {
  render(store.get())
  return store.subscribe(() => render(store.get()))
}
