/** The site: a small client-side router over five pages. */
import './style.css'
import './examples.css'
import type { Page } from './layout'

export interface PageModule {
  /** Renders the page into `root` and returns its cleanup. */
  render(root: HTMLElement): (() => void) | Promise<() => void>
  /** Called instead of a full render when only the query of the same page changed. */
  update?(): void
}

const routes: Record<string, [Page, () => Promise<PageModule>]> = {
  '/': ['home', () => import('./pages/home')],
  '/docs': ['docs', () => import('./pages/docs')],
  '/compare': ['compare', () => import('./pages/compare')],
  '/names': ['names', () => import('./pages/names')],
  '/apply': ['apply', () => import('./pages/apply')],
  '/privacy': ['privacy', () => import('./pages/privacy')],
}

const root = document.querySelector<HTMLElement>('#app')!
let current: { path: string; page: PageModule; cleanup: () => void } | null = null
let navigation = 0

const normalize = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path)

async function show() {
  // Links from the old single-page site (`/?framework=vue&component=dialog`) open the docs.
  if (location.pathname === '/' && new URLSearchParams(location.search).has('component')) {
    history.replaceState(null, '', `/docs${location.search}`)
  }
  const path = normalize(location.pathname)
  if (current?.path === path && current.page.update) {
    current.page.update()
    return
  }
  const id = ++navigation
  const route = routes[path]
  const page = route ? await route[1]() : notFound
  if (id !== navigation) return
  current?.cleanup()
  current = null
  root.replaceChildren()
  document.documentElement.dataset.page = route?.[0] ?? 'not-found'
  const cleanup = await page.render(root)
  if (id !== navigation) {
    cleanup()
    return
  }
  current = { path, page, cleanup }
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
  else window.scrollTo(0, 0)
}

const notFound: PageModule = {
  render(target) {
    document.title = 'Not found'
    target.innerHTML = `
      <main class="cols flex min-h-screen flex-col justify-center gap-8 px-4 sm:px-12">
        <p class="label text-dim">(404) Not found</p>
        <h1 class="m-0 text-[clamp(56px,11vw,176px)] leading-[0.86] font-semibold tracking-poster">Nothing <span class="accent">here.</span></h1>
        <a href="/" class="label text-ink">Back home ↗</a>
      </main>`
    return () => {}
  },
}

/** Navigates without a reload; pages call it for links they build themselves. */
export function navigate(href: string, replace = false) {
  if (replace) history.replaceState(null, '', href)
  else history.pushState(null, '', href)
  void show()
}

document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
  if (!link || link.target || link.hasAttribute('download')) return
  const url = new URL(link.href)
  if (url.origin !== location.origin || !(normalize(url.pathname) in routes)) return
  // A link to an anchor on the same page is left to the browser.
  if (url.pathname === location.pathname && url.search === location.search && url.hash) return
  event.preventDefault()
  navigate(url.pathname + url.search + url.hash)
})
addEventListener('popstate', () => void show())

void show()
