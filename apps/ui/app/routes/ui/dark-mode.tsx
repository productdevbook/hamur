/**
 * `/ui/dark-mode` (10 · Docs): the two value sets, the `.dark` class and the `dark:` variant (read
 * from `packages/ui/tokens/base.css` at build time), setting the class before the first paint in
 * the reader's framework's page shell, and a toggle in that framework.
 */
import { useLoaderData } from 'react-router'
import { Code } from '../../components/LivePreview'
import { UiLayout, UiSection } from '../../components/UiLayout'
import { baseTokens } from '../../lib/ui-registry.server'

export async function loader() {
  return { variant: baseTokens().variant }
}

export const meta = () => [
  { title: 'Dark mode · UI · hamur' },
  { name: 'robots', content: 'noindex' },
]

const HEAD_SCRIPT = `<script>
  try {
    const stored = localStorage.getItem('theme')
    const dark = stored ? stored === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
    document.documentElement.classList.toggle('dark', dark)
  } catch {}
</script>`

/** The file whose `<head>` runs before the app, per framework. */
const SHELL: Record<string, string> = {
  react: 'index.html',
  vue: 'index.html',
  solid: 'index.html',
  svelte: 'src/app.html',
  angular: 'src/index.html',
}

const TOGGLE: Record<string, { file: string; lang: string; code: string }> = {
  react: {
    file: 'src/components/theme-toggle.tsx',
    lang: 'tsx',
    code: `import { useState } from 'react'
import { Button } from '@/components/ui/button'

export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  function toggle() {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    setDark(next)
  }
  return (
    <Button variant="outline" aria-pressed={dark} onClick={toggle}>
      Dark mode
    </Button>
  )
}
`,
  },
  vue: {
    file: 'src/components/ThemeToggle.vue',
    lang: 'vue',
    code: `<script setup lang="ts">
import { ref } from 'vue'
import { Button } from '@/components/ui/button'

const dark = ref(document.documentElement.classList.contains('dark'))
function toggle() {
  dark.value = !dark.value
  document.documentElement.classList.toggle('dark', dark.value)
  localStorage.setItem('theme', dark.value ? 'dark' : 'light')
}
</script>

<template>
  <Button variant="outline" :aria-pressed="String(dark)" @click="toggle">Dark mode</Button>
</template>
`,
  },
  svelte: {
    file: 'src/lib/components/theme-toggle.svelte',
    lang: 'svelte',
    code: `<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'

  // The server does not know the reader's choice; read it once the page is in the browser.
  let dark = $state(false)
  $effect(() => {
    dark = document.documentElement.classList.contains('dark')
  })
  function toggle() {
    dark = !dark
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }
</script>

<Button variant="outline" aria-pressed={dark} onclick={toggle}>Dark mode</Button>
`,
  },
  angular: {
    file: 'src/app/theme-toggle.ts',
    lang: 'typescript',
    code: `import { Component, signal } from '@angular/core'
import { Button } from '@/components/ui/button/button'

@Component({
  selector: 'app-theme-toggle',
  imports: [Button],
  template: \`
    <button uiButton variant="outline" [attr.aria-pressed]="dark()" (click)="toggle()">
      Dark mode
    </button>
  \`,
})
export class ThemeToggle {
  readonly dark = signal(document.documentElement.classList.contains('dark'))

  toggle() {
    const next = !this.dark()
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    this.dark.set(next)
  }
}
`,
  },
  solid: {
    file: 'src/components/theme-toggle.tsx',
    lang: 'tsx',
    code: `import { createSignal } from 'solid-js'
import { Button } from '@/components/ui/button'

export function ThemeToggle() {
  const [dark, setDark] = createSignal(document.documentElement.classList.contains('dark'))
  function toggle() {
    const next = !dark()
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    setDark(next)
  }
  return (
    <Button variant="outline" aria-pressed={dark()} onClick={toggle}>
      Dark mode
    </Button>
  )
}
`,
  },
}

const FOLLOW = `const query = matchMedia('(prefers-color-scheme: dark)')
query.addEventListener('change', (event) => {
  // Only while the reader has not picked a mode themselves.
  if (!localStorage.getItem('theme')) {
    document.documentElement.classList.toggle('dark', event.matches)
  }
})`

function FileBox({ name, code, lang }: { name: string; code: string; lang: string }) {
  return (
    <div className="u-box ui-file">
      <div className="u-row cp-codehead">
        <span className="cp-filetab" data-current="">
          {name}
        </span>
      </div>
      <Code code={code} lang={lang} />
    </div>
  )
}

export default function UiDarkMode() {
  const { variant } = useLoaderData<typeof loader>()
  return (
    <UiLayout
      section="Getting started"
      title="Dark mode"
      lead="Each token has a light and a dark value. One class on the root element picks the dark ones, for every component at once."
      toc={[
        { id: 'modes', label: 'Light and dark' },
        { id: 'variant', label: 'The dark: variant' },
        { id: 'first-paint', label: 'Before the first paint' },
        { id: 'toggle', label: 'A toggle' },
        { id: 'system', label: 'Following the system' },
      ]}
    >
      {(fw) => {
        const toggle = TOGGLE[fw.id] ?? TOGGLE.react
        return (
          <>
            <UiSection id="modes" title="Light and dark">
              <p className="u-p">
                The theme writes every token twice. The values on <code>:root</code> are the light
                mode and always apply. The values on <code>.dark</code> are the dark mode: once{' '}
                <code>&lt;html class=&quot;dark&quot;&gt;</code> is set, they win:{' '}
                <code>.dark</code> weighs the same as <code>:root</code> and comes after it. Nothing
                in a component changes: a Dialog paints <code>bg-popover</code> in both modes, and{' '}
                <code>--popover</code> is what moves.
              </p>
              <p className="u-p">
                A token without a dark value keeps its light one. The table on{' '}
                <a href="/ui/theming">Theming</a> shows both columns.
              </p>
            </UiSection>
            <UiSection id="variant" title="The dark: variant">
              <p className="u-p">
                Tailwind CSS&apos;s own <code>dark:</code> variant follows the operating
                system&apos;s setting. The theme redefines it to follow the same class as the
                tokens, so the reader&apos;s choice decides both. This line comes from{' '}
                <code>packages/ui/tokens/base.css</code>:
              </p>
              <div className="u-box" data-ui-variant="">
                <Code code={variant} lang="css" />
              </div>
              <p className="u-p u-mt">
                <code>&amp;:is(.dark *)</code> matches any element inside the dark root, so{' '}
                <code>dark:shadow-none</code> in your own markup turns on with the tokens.
              </p>
            </UiSection>
            <UiSection id="first-paint" title="Before the first paint">
              <p className="u-p">
                Set the class before the page draws, or a reader who chose dark sees one light
                frame. A small script at the top of <code>&lt;head&gt;</code> in{' '}
                <code data-ui-shell={fw.id}>{SHELL[fw.id] ?? 'index.html'}</code> runs before
                anything else: it uses the stored choice, else the system&apos;s.
              </p>
              <FileBox name={SHELL[fw.id] ?? 'index.html'} code={HEAD_SCRIPT} lang="vue" />
            </UiSection>
            <UiSection id="toggle" title="A toggle">
              <p className="u-p">
                A button that flips the class and stores the choice under the same key the script
                reads, written with the registry&apos;s Button for {fw.label}:
              </p>
              <FileBox name={toggle.file} code={toggle.code} lang={toggle.lang} />
            </UiSection>
            <UiSection id="system" title="Following the system">
              <p className="u-p">
                The script reads the system&apos;s setting once. To follow it while the page is
                open, listen for its change, and leave the class alone once the reader picked a
                mode:
              </p>
              <div className="u-box">
                <Code code={FOLLOW} lang="typescript" />
              </div>
              <p className="u-note">The previews on this site follow its own theme toggle.</p>
            </UiSection>
          </>
        )
      }}
    </UiLayout>
  )
}
