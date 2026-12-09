/** Header and footer every page uses. */
import { SCOPE_NAME, esc } from './site'

export type Page = 'home' | 'docs' | 'compare' | 'names' | 'apply' | 'privacy'

const navItems: [Page, string, string][] = [
  ['docs', '/docs', 'Docs'],
  ['compare', '/compare', 'Compare'],
  ['names', '/names', 'Name it'],
]

export const GITHUB_URL = 'https://github.com/productdevbook/hamur'
export const DISCORD_URL = 'https://discord.hamur.dev'
export const githubIcon = `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>`

export const logo = () =>
  `<a href="/" class="flex items-center gap-2.5 no-underline"><span aria-hidden="true" class="size-2.5 bg-ink"></span>Components</a>`

/** The main navigation: Docs, Compare, Name it, Apply. */
export const nav = (current: Page, extra = '') => `
  <nav aria-label="Main" class="flex flex-wrap items-center gap-x-6 gap-y-2 ${extra}">
    ${navItems
      .map(([page, href, label]) =>
        page === current
          ? `<a href="${href}" aria-current="page" class="border-b border-ink pb-0.5 no-underline">${label}</a>`
          : `<a href="${href}" class="text-dim no-underline hover:text-ink">${label}</a>`,
      )
      .join('')}
    <a href="${GITHUB_URL}" class="flex items-center gap-1.5 text-dim no-underline hover:text-ink" rel="noreferrer" aria-label="GitHub repository">${githubIcon}GitHub</a>
    <a href="/apply" ${current === 'apply' ? 'aria-current="page"' : ''} class="border border-ink px-3 py-2 no-underline ${current === 'apply' ? 'bg-ink text-ground' : 'hover:bg-ink hover:text-ground'}">Apply ↗</a>
  </nav>`

/** The header of every page except the home hero and the docs, which add their own controls. */
export const header = (current: Page) => `
  <header class="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line px-4 py-3.5 font-mono text-xs tracking-mono uppercase sm:px-[clamp(16px,3vw,32px)]">
    ${logo()}
    <span class="flex-1"></span>
    ${nav(current)}
  </header>`

/** The placeholder package name, drawn as a dashed box. */
export const scopeChip = (extra = '') =>
  `<code title="The name is not final" class="border border-dashed border-faint px-1.5 py-px text-ink ${extra}">${SCOPE_NAME}</code>`

export const footer = (note = 'Early preview, still research', extra = '') => `
  <footer class="flex flex-wrap justify-between gap-3 border-t border-line pt-6 font-mono text-[11px] tracking-mono text-dim uppercase ${extra}">
    <span>${esc(note)}</span>
    <div class="flex flex-wrap gap-x-5 gap-y-2">
      <a href="https://base-ui.com" class="hover:text-ink" rel="noreferrer">Based on Base UI</a>
      <a href="${GITHUB_URL}" class="hover:text-ink" rel="noreferrer">GitHub</a>
      <a href="/privacy" class="hover:text-ink">Privacy</a>
      <a href="/privacy#terms" class="hover:text-ink">Terms</a>
      <a href="https://github.com/productdevbook" class="hover:text-ink" rel="noreferrer">Built by productdevbook</a>
    </div>
  </footer>`
