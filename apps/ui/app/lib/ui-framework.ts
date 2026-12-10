/**
 * The `/ui` section's framework (10 · Docs: "A framework switcher, remembered for the whole
 * site"): the header's framework menu, kept in `localStorage` (`ui-framework`) so every `/ui` page
 * and a reload open in it. A `?framework=` in the address (the Docs section's state, which its
 * links and the sidebar's switch carry over) wins, is remembered and is then taken out of the
 * address, so a /ui page never shows a stale one. The prerendered HTML knows neither, so the first
 * render (hydration) uses React, as `useFrameworkParam` does.
 */
import { useRoute, useRouter } from '@hamur/adapter-react'
import { useCallback, useEffect, useState } from 'react'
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

const withoutFramework = () => {
  const url = new URL(window.location.href)
  url.searchParams.delete('framework')
  return url.pathname + url.search + url.hash
}

export function useUiFramework() {
  const route = useRoute()
  const { navigate } = useRouter()
  const [chosen, setChosen] = useState<string | null>(null)
  const param = route.query.framework
  const fromUrl = typeof param === 'string' ? param : null
  useEffect(() => {
    if (fromUrl && frameworkById(fromUrl)) store(fromUrl)
    setChosen(stored())
    if (fromUrl !== null) void navigate(withoutFramework(), { replace: true, shallow: true, scroll: false })
  }, [fromUrl, navigate])
  const fw = (chosen && frameworkById(chosen)) || frameworks[0]
  const set = useCallback(
    (id: string) => {
      store(id)
      setChosen(id)
      if (fromUrl !== null) void navigate(withoutFramework(), { replace: true, shallow: true, scroll: false })
      track('framework_switch', { framework: id })
    },
    [fromUrl, navigate],
  )
  return [fw, set] as const
}
