/** What every page shares; `site.ts` adds the component list, which is too large for a page to load. */
import type { Framework } from './mount'

/** The examples import from the real packages and the site shows them as written; Copy writes `COPY_SCOPE`. */
export const SCOPE_NAME = 'hamur'
export const SCOPE = `@${SCOPE_NAME}`
export const COPY_SCOPE = '@your-scope'
export const forCopy = (code: string) => code.replaceAll(`${SCOPE}/`, `${COPY_SCOPE}/`)

export interface FrameworkInfo {
  id: Framework
  label: string
  color: string
  ext: string
  lang: string
}
export const frameworks: FrameworkInfo[] = [
  { id: 'react', label: 'React', color: '#149ECA', ext: 'tsx', lang: 'tsx' },
  { id: 'vue', label: 'Vue', color: '#42B883', ext: 'vue', lang: 'vue' },
  { id: 'svelte', label: 'Svelte', color: '#FF3E00', ext: 'svelte', lang: 'svelte' },
  { id: 'angular', label: 'Angular', color: '#FF4D6A', ext: 'ts', lang: 'typescript' },
  { id: 'solid', label: 'Solid', color: '#518AC8', ext: 'tsx', lang: 'tsx' },
]
export const frameworkById = (id: string) => frameworks.find((f) => f.id === id)

/** The ten most recently added components: the sidebar and the search mark them `new`. */
export const newComponents = new Set([
  'citation',
  'alphabet-index',
  'wheel-picker',
  'save-bar',
  'search-highlight',
  'availability-grid',
  'voice-recorder',
  'repeater',
  'inline-completion',
  'reasoning-disclosure',
])

/** `0` -> `01` */
export const pad = (index: number) => String(index + 1).padStart(2, '0')

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}
/** Escapes text for HTML. Every dynamic value that goes into a template passes through it. */
export const esc = (value: unknown) => String(value).replace(/[&<>"']/g, (c) => ESCAPES[c])

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const NAME = /^[a-z0-9][a-z0-9-]{1,23}$/
export const GITHUB = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i
