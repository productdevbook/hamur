/**
 * The `/ui` section's framework (10 · Docs: "A framework switcher, remembered for the whole
 * site"): the header's framework menu, kept in `localStorage` (`ui-framework`) so every `/ui` page
 * and a reload open in it. A `?framework=` in the address (the Docs section's state, which its
 * links and the sidebar's switch carry over) wins, is remembered and is then taken out of the
 * address, so a /ui page never shows a stale one. The prerendered HTML knows neither, so the first
 * render (hydration) uses React, as `useFrameworkParam` does. A page rendered for each request names
 * the framework of its own address (`?app=` of /ui/installation), which wins over both.
 */
import { useRoute, useRouter } from '@hamur/adapter-react'
import { useCallback, useEffect, useState } from 'react'
import { track } from '../../../ui-showcase/src/api'
import { frameworkById, frameworks } from '../../../ui-showcase/src/shared'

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

const without = (...params: string[]) => {
  const url = new URL(window.location.href)
  for (const param of params) url.searchParams.delete(param)
  return url.pathname + url.search + url.hash
}

export function useUiFramework(named: string | null = null) {
  const route = useRoute()
  const { navigate } = useRouter()
  const [chosen, setChosen] = useState<string | null>(null)
  const param = route.query.framework
  const fromUrl = typeof param === 'string' ? param : null
  useEffect(() => {
    const asked = named ?? fromUrl
    if (asked && frameworkById(asked)) store(asked)
    setChosen(stored())
    if (fromUrl !== null) void navigate(without('framework'), { replace: true, shallow: true, scroll: false })
  }, [named, fromUrl, navigate])
  const id = named ?? chosen
  const fw = (id && frameworkById(id)) || frameworks[0]
  const set = useCallback(
    (id: string) => {
      store(id)
      setChosen(id)
      if (named !== null || fromUrl !== null) void navigate(without('framework', 'app'), { replace: true, shallow: true, scroll: false })
      track('framework_switch', { framework: id })
    },
    [named, fromUrl, navigate],
  )
  return [fw, set] as const
}
