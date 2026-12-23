import { atFirstSign } from './first-sign'

type PageWait = typeof import('./page-wait')

let loaded: PageWait | undefined
let loading: Promise<PageWait | undefined> | undefined

export const pageWait = () => loaded
export const pageWaitLoading = () => loading

/** Loads `page-wait.ts` at the reader's first sign, before they can press a link. `router`: the page has the app's. */
export function aheadOfPress(router: boolean) {
  const sign = document.querySelector<HTMLElement>('.wait')
  if (sign) sign.dataset.live = ''
  let clicked: MouseEvent | undefined
  const onClick = (event: MouseEvent) => {
    if (!event.defaultPrevented) clicked = event
  }
  atFirstSign(() => {
    document.body.addEventListener('click', onClick)
    loading = import('./page-wait').then(
      (module) => {
        document.body.removeEventListener('click', onClick)
        module.watch(router, clicked)
        return (loaded = module)
      },
      () => undefined,
    )
  })
}

/** `go()`, or without a connection the sign that says so, whose key does it. */
export function whenOnline(go: () => void) {
  if (navigator.onLine || !loaded) return go()
  loaded.offline(go)
}
