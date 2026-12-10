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
 * The framework of a route: the URL's `framework` (Web included), React without one.
 * The prerendered HTML knows no query string, so the first render (hydration) uses React.
 */
export function useFrameworkParam(): readonly [DocsFramework, (id: string) => void] {
  const [params, setParams] = useSearchParams()
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])
  const id = hydrated ? (params.get('framework') ?? '') : ''
  const fw: DocsFramework =
    (id === webFramework.id ? webFramework : frameworkById(id)) || frameworks[0]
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
 * The framework of a component's page: `useFrameworkParam()`'s, except that Web falls back to
 * React when the component has no web example.
 */
export function useDocsFramework(file: string | null) {
  const [fw, set] = useFrameworkParam()
  return [fw.id === webFramework.id && !hasWebExample(file) ? frameworks[0] : fw, set] as const
}
