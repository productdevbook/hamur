/** The site's links and its framework state, for the shell (`DocsLayout`) and its pages. */
import { useCallback, useEffect, useState, type MouseEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { track } from '../../../ui-showcase/src/api'
import { frameworkById, frameworks } from '../../../ui-showcase/src/site'
import { hasWebExample, webFramework, type DocsFramework } from '../lib/web'

const IN_APP =
  /^\/(?:$|privacy$|brand$|apply$|components$|compare$|blog$|ui$|(?:docs|compare|blog|ui)\/)/

/**
 * A link of the site (`/`, `/components`, `/docs/…`, `/compare/…`, `/blog/…`, `/apply`,
 * `/privacy`, `/brand`, and `/ui/…` where the section is built) navigates in the app, not with a reload.
 */
export function useInAppLinks(after?: () => void) {
  const navigate = useNavigate()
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
 * The framework of a route that is not a docs page: the URL's `framework`, React without one.
 * The prerendered HTML knows no query string, so the first render (hydration) uses React.
 */
export function useFrameworkParam() {
  const [params, setParams] = useSearchParams()
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])
  const fw = (hydrated && frameworkById(params.get('framework') ?? '')) || frameworks[0]
  const set = useCallback(
    (id: string) => {
      const p = new URLSearchParams(params)
      p.set('framework', id)
      setParams(p, { replace: true, preventScrollReset: true })
      track('framework_switch', { framework: id })
    },
    [params, setParams],
  )
  return [fw, set] as const
}

/**
 * The framework of a component's page: `useFrameworkParam()`'s, or Web when the address names it
 * and the component has a web example (decision 192). Anywhere else Web is not a choice.
 */
export function useDocsFramework(file: string | null) {
  const [fw, set] = useFrameworkParam()
  const [params] = useSearchParams()
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])
  const web = hydrated && params.get('framework') === 'web' && hasWebExample(file)
  return [(web ? webFramework : fw) as DocsFramework, set] as const
}
