/** The site's links and its framework state, for the shell and its pages. */
import { useHydrated, useRoute, useRouter } from '@hamur/adapter-react'
import { useCallback, type MouseEvent } from 'react'
import { track } from '../../../ui-showcase/src/api'
import { frameworkById, frameworks } from '../../../ui-showcase/src/shared'
import { PREFIXED } from '../home/lang'
import { pageWait } from '../lib/page-wait-ahead'
import { hasWebExample, webFramework, type DocsFramework } from '../lib/web'

const IN_APP = new RegExp(
  `^/(?:$|(?:${PREFIXED.join('|')})(?:$|/)|mcp$|privacy$|brand$|apply$|components$|changelog$|benchmarks$|(?:docs|handbook|integrations|compare|blog|ui)(?:$|/))(?!.*\\.\\w+$)`,
)

/**
 * A link of the site (`/`, its languages, `/components`, `/docs/…`, `/compare/…`, `/blog/…`, `/handbook/…`,
 * `/changelog`, `/benchmarks`, `/apply`, `/mcp`,
 * `/privacy`, `/brand`, and `/ui/…` where the section is built) navigates in the app, not with a reload.
 */
export function useInAppLinks(after?: () => void) {
  const { navigate } = useRouter()
  return (e: MouseEvent) => {
    const a = (e.target as Element).closest('a[href]') as HTMLAnchorElement | null
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
    if (a.target && a.target !== '_self') return
    const url = new URL(a.href)
    if (url.origin !== window.location.origin) return
    if (!IN_APP.test(url.pathname)) return
    if (url.pathname === window.location.pathname && url.search === window.location.search) return
    e.preventDefault()
    after?.()
    void navigate(url.pathname + url.search + url.hash)
  }
}

/**
 * The framework of a route: the URL's `framework` (Web included), React without one.
 * The prerendered HTML knows no query string, so the first render (hydration) uses React.
 */
export function useFrameworkParam(): readonly [DocsFramework, (id: string) => void] {
  const route = useRoute()
  const { navigate } = useRouter()
  const hydrated = useHydrated()
  const param = route.query.framework
  const id = hydrated && typeof param === 'string' ? param : ''
  const fw: DocsFramework =
    (id === webFramework.id ? webFramework : frameworkById(id)) || frameworks[0]
  const set = useCallback(
    (id: string) => {
      const url = new URL(window.location.href)
      url.searchParams.set('framework', id)
      pageWait()?.begin()
      void navigate(url.pathname + url.search + url.hash, {
        replace: true,
        shallow: true,
        scroll: false,
      }).finally(() => pageWait()?.end())
      track('framework_switch', { framework: id })
    },
    [navigate],
  )
  return [fw, set] as const
}

/**
 * The framework of a component's page: `useFrameworkParam()`'s, except that Web falls back to
 * React when the component has no web example.
 */
export function useDocsFramework(file: string | null) {
  const [fw, set] = useFrameworkParam()
  return [fw.id === webFramework.id && !hasWebExample(file) ? frameworks[0] : fw, set] as const
}
