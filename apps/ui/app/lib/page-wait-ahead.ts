import { atFirstSign } from './first-sign'

type PageWait = typeof import('./page-wait')

let loaded: PageWait | undefined
let loading: Promise<PageWait | undefined> | undefined

export const pageWait = () => loaded
export const pageWaitLoading = () => loading

/**
 * Loads `page-wait.ts` at the reader's first sign, before they can press a link. `documents`: each page
 * is a document of its own, so a click starts the wait.
 */
export function aheadOfPress(documents: boolean) {
  const sign = document.querySelector<HTMLElement>('.wait')
  if (sign) sign.dataset.live = ''
  let clicked: MouseEvent | undefined
  const onClick = (event: MouseEvent) => (clicked = event)
  atFirstSign(() => {
    window.addEventListener('click', onClick)
    loading = import('./page-wait').then(
      (module) => {
        window.removeEventListener('click', onClick)
        module.watch(documents, clicked)
        return (loaded = module)
      },
      () => undefined,
    )
  })
}
