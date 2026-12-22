import * as React from 'react'
import { vi } from 'vitest'
import * as ColorModeModule from '@base-ui/react/color-mode'
import { Menu } from '@base-ui/react/menu'
import { SegmentGroup } from '@base-ui/react/segment-group'
import { Toggle } from '@base-ui/react/toggle'
import { act, screen } from '@mui/internal-test-utils'

/**
 * Shared by the Color Mode suite. Color Mode is state, not a component: each adapter binds a
 * `createColorMode` store with `useColorMode`. The adapters' shims export `ColorModeHost`, which
 * calls their binding as a component of that framework does and renders `view` with plain values;
 * React's binding is called here.
 */
const adapter = ColorModeModule as any

export const { createColorMode } = adapter
export const hasServerRender: boolean = adapter.hasServerRender ?? true

function ReactHost({ colorMode, serverPreference, view }: any) {
  return view(adapter.useColorMode(colorMode, { serverPreference }))
}
const ColorModeHost: any = adapter.ColorModeHost ?? ReactHost

export const KEY = 'color-mode-neutral'
export const PREFERENCES = ['light', 'system', 'dark'] as const
const LABELS = { light: 'Light', system: 'System', dark: 'Dark' }

const stores: any[] = []

/** A store on its own key, with the number of listeners it has at the moment. */
export function createStore(options: Record<string, unknown> = {}) {
  const colorMode = createColorMode({ storageKey: KEY, ...options })
  stores.push(colorMode)
  let listeners = 0
  return {
    colorMode: {
      ...colorMode,
      subscribe(listener: (state: any) => void) {
        listeners += 1
        const unsubscribe = colorMode.subscribe(listener)
        return () => {
          listeners -= 1
          unsubscribe()
        }
      },
    },
    listeners: () => listeners,
  }
}

export function resetColorMode() {
  for (const colorMode of stores.splice(0)) colorMode.destroy()
  localStorage.removeItem(KEY)
  const root = document.documentElement
  root.removeAttribute('data-color-mode')
  root.removeAttribute('data-color-mode-preference')
  root.classList.remove('dark')
  root.style.colorScheme = ''
}

/** Stands in for the operating system's scheme; the returned function changes it. */
export function stubSystem(initial: 'light' | 'dark') {
  const list = Object.assign(new EventTarget(), { matches: initial === 'dark' })
  const original = window.matchMedia
  vi.stubGlobal('matchMedia', (query: string) => {
    if (query === '(prefers-color-scheme: dark)') return list
    return original
      ? original.call(window, query)
      : Object.assign(new EventTarget(), { matches: false, media: query })
  })
  return async (next: 'light' | 'dark') => {
    await act(async () => {
      list.matches = next === 'dark'
      list.dispatchEvent(new Event('change'))
    })
  }
}

export async function fromOtherTab(newValue: string | null) {
  await act(async () => {
    window.dispatchEvent(
      new StorageEvent('storage', { key: KEY, newValue, storageArea: localStorage }),
    )
  })
}

export const root = () => ({
  mode: document.documentElement.getAttribute('data-color-mode'),
  preference: document.documentElement.getAttribute('data-color-mode-preference'),
  dark: document.documentElement.classList.contains('dark'),
})

export const text = (id = 'reader') => screen.getByTestId(`${id}-state`).textContent

export interface ReaderProps {
  colorMode: any
  serverPreference?: string | null | undefined
  id?: string
  /** Gets the state of every render, in order. */
  log?: string[]
  /** Runs in every render, after its state was read. */
  onRender?: () => void
}

export function Reader({ colorMode, serverPreference, id = 'reader', log, onRender }: ReaderProps) {
  return (
    <ColorModeHost
      colorMode={colorMode}
      serverPreference={serverPreference}
      view={({ preference, mode, systemMode, forced, setPreference }: any) => {
        const state = `${preference} ${mode} ${systemMode} ${forced}`
        log?.push(state)
        onRender?.()
        return (
          <div>
            <output data-testid={`${id}-state`}>{state}</output>
            {PREFERENCES.map((value) => (
              <button
                type="button"
                key={value}
                data-testid={`${id}-${value}`}
                onClick={() => setPreference(value)}
              >
                {value}
              </button>
            ))}
          </div>
        )
      }}
    />
  )
}

export function SettingsRow({ colorMode, serverPreference }: ReaderProps) {
  return (
    <ColorModeHost
      colorMode={colorMode}
      serverPreference={serverPreference}
      view={({ preference, forced, setPreference }: any) => (
        <SegmentGroup.Root
          aria-label="Color mode"
          value={preference}
          disabled={forced}
          onValueChange={(value: any) => setPreference(value)}
        >
          {PREFERENCES.map((value) => (
            <SegmentGroup.Item key={value} value={value}>
              {LABELS[value]}
            </SegmentGroup.Item>
          ))}
        </SegmentGroup.Root>
      )}
    />
  )
}

export function HeaderMenu({ colorMode }: ReaderProps) {
  return (
    <ColorModeHost
      colorMode={colorMode}
      view={({ preference, forced, setPreference }: any) => (
        <Menu.Root disabled={forced}>
          <Menu.Trigger>Color mode</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.RadioGroup
                  value={preference}
                  onValueChange={(value: any) => setPreference(value)}
                >
                  {PREFERENCES.map((value) => (
                    <Menu.RadioItem key={value} value={value} closeOnClick>
                      {LABELS[value]}
                    </Menu.RadioItem>
                  ))}
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )}
    />
  )
}

export function TwoStates({ colorMode }: ReaderProps) {
  return (
    <ColorModeHost
      colorMode={colorMode}
      view={({ mode, forced, setPreference }: any) => (
        <Toggle
          pressed={mode === 'dark'}
          disabled={forced}
          onPressedChange={(pressed: boolean) => setPreference(pressed ? 'dark' : 'light')}
        >
          Dark mode
        </Toggle>
      )}
    />
  )
}
