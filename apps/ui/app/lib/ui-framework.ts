/**
 * The `/ui` section's framework (10 · Docs: "A framework switcher, remembered for the whole
 * site"): the header's framework menu, kept in `localStorage` (`ui-framework`) so every `/ui` page
 * and a reload open in it. A `?framework=` in the address (the Docs section's state, which its
 * links and the sidebar's switch carry over) wins, is remembered and is then taken out of the
 * address, so a /ui page never shows a stale one. The prerendered HTML knows neither, so the first
 * render (hydration) uses React, as `useFrameworkParam` does.
 */
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { track } from '../../../ui-showcase/src/api'
import { frameworkById, frameworks } from '../../../ui-showcase/src/site'

const KEY = 'ui-framework'

function stored() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

function store(id: string) {
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // The choice still applies on this page.
  }
}

export function useUiFramework() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [chosen, setChosen] = useState<string | null>(null)
  const fromUrl = params.get('framework')
  useEffect(() => {
    if (fromUrl && frameworkById(fromUrl)) store(fromUrl)
    setChosen(stored())
    if (fromUrl !== null) {
      const next = new URLSearchParams(window.location.search)
      next.delete('framework')
      const search = next.size > 0 ? `?${next}` : ''
      void navigate(
        { pathname: window.location.pathname, search, hash: window.location.hash },
        { replace: true, preventScrollReset: true },
      )
    }
  }, [fromUrl, navigate])
  const fw = (chosen && frameworkById(chosen)) || frameworks[0]
  const set = useCallback(
    (id: string) => {
      store(id)
      setChosen(id)
      if (params.has('framework')) {
        const next = new URLSearchParams(params)
        next.delete('framework')
        setParams(next, { replace: true, preventScrollReset: true })
      }
      track('framework_switch', { framework: id })
    },
    [params, setParams],
  )
  return [fw, set] as const
}
