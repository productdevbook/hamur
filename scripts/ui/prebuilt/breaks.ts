export interface Break {
  name: string
  adapters: string[]
  source: string
  /** Gets the compiled module, whose quotes are not the source's. */
  change: (code: string) => string
  component: string
  /** The test file that has to fail. */
  file: string
}

/** What `check.ts` breaks; `build.mts` applies the one `UI_PREBUILT_BREAK` names to the bundle only. */
export const BREAKS: Break[] = [
  {
    name: 'an attribute with another name',
    adapters: ['vue', 'svelte', 'solid', 'angular', 'web'],
    source: 'packages/ui-core/src/switch.ts',
    change: (code) => code.replaceAll(/(['"])aria-checked\1/g, '$1aria-broken$1'),
    component: 'switch',
    file: 'tests/ui-upstream/react/src/switch/root/SwitchRoot.test.tsx',
  },
  {
    // Button does not use this module: only what it does when it loads can break the tests.
    name: 'a listener added by a module that loads',
    adapters: ['vue', 'svelte', 'solid', 'angular'],
    source: 'packages/ui-dom/src/swipe-dismiss.ts',
    change: (code) =>
      `${code}\ndocument.addEventListener('click', (event) => event.stopImmediatePropagation(), true)\n`,
    component: 'button',
    file: 'tests/ui/src/button/ButtonAction.test.tsx',
  },
]
