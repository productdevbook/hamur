/**
 * The `/ui` pages for the shell's search, where the section is built: loaded in the browser once
 * the shell has hydrated, from the module `ui-vite.ts` makes (`ui-search.server.ts` lists them).
 */
/// <reference path="./ui-virtual.d.ts" />
import { useEffect, useState } from 'react'
import type { UiSearchEntry } from './ui-code'

const NONE: UiSearchEntry[] = []

export function useUiSearch(): UiSearchEntry[] {
  const [entries, setEntries] = useState(NONE)
  useEffect(() => {
    if (typeof __UI_PREVIEW__ === 'undefined' || !__UI_PREVIEW__) return
    let live = true
    void import('virtual:ui/search').then((mod) => live && setEntries(mod.entries))
    return () => {
      live = false
    }
  }, [])
  return entries
}
