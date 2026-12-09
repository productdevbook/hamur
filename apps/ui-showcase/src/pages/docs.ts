/** Docs: one component in one framework, live, with the file it runs. */
import { track } from '../api'
import examplesCss from '../examples.css?raw'
import { readExample, withoutPlay } from '../example-files'
import { copyText, flash, highlight } from '../highlight'
import { Loader, announcer, crossfade, drawingOf, loadInStages, nextFrame } from '../loading'
import { GITHUB_URL, footer, githubIcon, logo, nav, scopeChip } from '../layout'
import { navigate } from '../main'
import { mounters, type Cleanup } from '../mount'
import {
  COPY_SCOPE,
  components,
  esc,
  fileOf,
  forCopy,
  frameworkById,
  frameworks,
  lockedComponents,
  newComponents,
  pad,
  type ComponentInfo,
  type FrameworkInfo,
} from '../site'

type Tab = 'component' | 'styles'
interface State {
  framework: FrameworkInfo
  component: ComponentInfo
  tab: Tab
}

function readUrl(): Omit<State, 'tab'> {
  const params = new URLSearchParams(location.search)
  return {
    framework: frameworkById(params.get('framework') ?? '') ?? frameworks[0],
    component:
      components.find((c) => c.id === params.get('component')) ??
      components.find((c) => c.id === 'switch')!,
  }
}
const hrefOf = (framework: FrameworkInfo, component: ComponentInfo) =>
  `/docs?${new URLSearchParams({ framework: framework.id, component: component.id })}`

const monoButton = 'font-mono text-[11px] tracking-mono uppercase'
const searchIcon = (size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>`

/** The component list, in the sidebar and in the phone drawer. */
const componentList = (prefix: string) => `
  <nav aria-label="Available components" class="flex flex-col">
    <p class="label m-0 mb-2.5 flex justify-between text-dim"><span>(A) Open</span><span>${components.length}</span></p>
    <ul class="m-0 list-none p-0" data-list="${prefix}">
      ${components
        .map(
          (c, i) =>
            `<li data-name="${esc(c.label.toLowerCase())}"><a href="/docs?component=${c.id}" data-component="${c.id}" class="-mx-2.5 flex h-8 items-center gap-2.5 px-2.5 text-sm text-soft no-underline hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:font-medium aria-[current=page]:text-ground"><code class="text-[10px] opacity-70">${pad(i)}</code>${esc(c.label)}${newComponents.has(c.id) ? '<code class="ml-auto border border-current px-1 text-[9px] leading-[14px] tracking-[0.08em] uppercase">new</code>' : ''}</a></li>`,
        )
        .join('')}
    </ul>
  </nav>
  <div class="flex flex-col">
    <p class="label m-0 mb-2.5 flex justify-between text-dim"><span>(B) Coming</span><span>${lockedComponents.length}</span></p>
    <ul class="m-0 list-none p-0" aria-label="Coming soon">
      ${lockedComponents
        .map(
          (label) =>
            `<li data-name="${esc(label.toLowerCase())}" class="flex h-[30px] items-center justify-between text-sm text-soon">${esc(label)}<code class="text-[9px] tracking-[0.08em] uppercase">soon</code></li>`,
        )
        .join('')}
    </ul>
  </div>
  <p data-empty="${prefix}" hidden class="m-0 text-sm text-dim">No component matches.</p>`

let active: { update(): void } | null = null
export function update() {
  active?.update()
}

export function render(root: HTMLElement) {
  const state: State = { ...readUrl(), tab: 'component' }

  root.innerHTML = `
  <div class="flex min-h-screen flex-col bg-ground text-ink">
    <header class="sticky top-0 z-20 border-b border-line bg-ground/92 backdrop-blur-sm">
      <div class="hidden flex-wrap items-center gap-5 px-[clamp(16px,3vw,32px)] py-3.5 font-mono text-xs tracking-mono uppercase lg:flex">
        ${logo()}
        <div role="group" aria-label="Framework" class="flex border border-line" data-frameworks></div>
        <span class="flex-1"></span>
        <label class="flex h-[34px] items-center gap-2 border border-line px-2.5 tracking-normal text-dim normal-case focus-within:border-ink">
          <span class="sr-only">Search components</span>
          ${searchIcon(14)}
          <input type="search" data-search="side" placeholder="Search" autocomplete="off" class="w-[140px] border-0 bg-transparent text-[13px] text-ink outline-none focus-visible:outline-none">
          <kbd class="border border-edge-soft px-1.5 text-[11px] text-dim">/</kbd>
        </label>
        ${nav('docs')}
      </div>
      <div class="flex h-14 items-center gap-2.5 pl-4 font-mono text-xs tracking-mono uppercase lg:hidden">
        ${logo()}
        <span class="flex-1"></span>
        <button type="button" data-open-drawer="search" aria-label="Search components" class="grid size-14 place-items-center border-0 border-l border-line bg-transparent text-ink">${searchIcon(18)}</button>
        <button type="button" data-open-drawer="list" aria-label="Open component list" aria-haspopup="dialog" class="grid size-14 place-items-center border-0 border-l border-line bg-transparent text-ink"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16"></path></svg></button>
      </div>
      <div role="group" aria-label="Framework" class="grid grid-cols-4 border-t border-line lg:hidden" data-frameworks-phone></div>
    </header>

    <div class="flex flex-1">
      <aside aria-label="Components" class="hidden w-[260px] flex-none flex-col gap-7 border-r border-line px-6 py-7 lg:flex">
        ${componentList('side')}
      </aside>

      <main class="flex min-w-0 flex-1 flex-col">
        <div class="flex flex-wrap items-end justify-between gap-6 border-b border-line px-4 pt-6 pb-5 sm:px-[clamp(16px,3vw,40px)] sm:pt-[clamp(32px,4vw,56px)] sm:pb-7">
          <div class="flex min-w-0 flex-col gap-3.5">
            <p class="label m-0 text-dim" data-group></p>
            <h1 class="m-0 text-[clamp(56px,7vw,112px)] leading-[0.86] font-semibold tracking-poster break-words" data-title></h1>
            <p class="m-0 max-w-[560px] text-[15px] leading-normal text-dim sm:text-[17px]" data-blurb></p>
          </div>
          <div class="hidden flex-col gap-2 sm:flex">
            <a href="/compare" data-compare-link class="flex items-center gap-3 border border-line px-3.5 py-3 font-mono text-xs tracking-mono uppercase no-underline hover:border-ink">
              <span aria-hidden="true" class="flex gap-[3px]">${frameworks.map((f) => `<span class="size-[7px] rounded-full" style="background:${f.color}"></span>`).join('')}</span>
              Compare all four ↗
            </a>
            <a href="${GITHUB_URL}" rel="noreferrer" class="flex items-center gap-3 border border-line px-3.5 py-3 font-mono text-xs tracking-mono uppercase no-underline hover:border-ink">
              ${githubIcon}
              Star on GitHub ↗
            </a>
          </div>
        </div>

        <section aria-label="Live preview and source" class="flex flex-wrap border-b border-line">
          <div data-preview class="dots relative h-[320px] min-w-0 sm:h-auto sm:min-h-[420px] flex-[1_1_420px] overflow-hidden border-b border-line lg:border-r xl:border-b-0">
            <div data-stage class="absolute inset-0"></div>
            <div data-overlay class="loader-overlay" aria-hidden="true"></div>
            <p data-live-label class="label absolute top-3 left-4 z-[4] m-0 flex items-center gap-2 text-[10px] text-dim sm:top-4 sm:text-[11px]"></p>
            <button type="button" data-reset aria-label="Reset preview" class="absolute top-2.5 right-2.5 z-[4] grid size-9 place-items-center border border-edge-soft bg-ground/60 text-soft hover:text-ink"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5"></path></svg></button>
            <p data-announce role="status" class="sr-only"></p>
          </div>
          <div class="flex min-w-0 flex-[1_1_420px] flex-col bg-ground">
            <div class="flex items-center justify-between border-b border-line">
              <div role="tablist" aria-label="Source file" class="flex min-w-0 flex-1 overflow-x-auto" data-tabs>
                <button type="button" role="tab" id="tab-component" aria-controls="source-panel" data-tab="component" class="h-11 border-0 border-r border-b border-r-line border-b-transparent bg-transparent px-4 font-mono text-xs whitespace-nowrap text-dim aria-selected:text-ink"></button>
                <button type="button" role="tab" id="tab-styles" aria-controls="source-panel" data-tab="styles" class="h-11 border-0 border-r border-b border-r-line border-b-transparent bg-transparent px-4 font-mono text-xs whitespace-nowrap text-dim aria-selected:text-ink">examples.css</button>
                <button type="button" role="tab" aria-selected="false" disabled title="Tailwind CSS examples are coming soon" class="h-11 cursor-default border-0 bg-transparent px-4 font-mono text-xs whitespace-nowrap text-soon">tailwind · soon</button>
              </div>
              <div class="flex flex-none">
                <button type="button" data-link class="hidden h-11 sm:block border-0 border-l border-line bg-transparent px-3.5 text-dim hover:text-ink ${monoButton}">Link</button>
                <button type="button" data-copy class="h-11 border-0 border-l border-line bg-transparent px-3.5 text-ink ${monoButton}">Copy</button>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2.5 border-b border-line px-4 py-2.5 text-xs text-dim sm:px-6">
              ${scopeChip()}
              <span>The name is not final. Copy uses <code class="text-body">${COPY_SCOPE}</code>.</span>
              <a href="/names" class="ml-auto font-mono text-[11px] tracking-mono text-ink uppercase">Name it ↗</a>
            </div>
            <div id="source-panel" role="tabpanel" tabindex="0" aria-labelledby="tab-component" data-source class="source min-h-[200px] flex-1 overflow-hidden text-body"></div>
          </div>
        </section>

        <div class="grid grid-cols-1 border-b border-line md:grid-cols-3">
          <div class="flex flex-col gap-3.5 border-b border-line px-4 py-6 sm:px-[clamp(16px,3vw,40px)] md:border-r md:border-b-0">
            <p class="label m-0 text-dim">(01) Parts</p>
            <p class="m-0 font-mono text-[13px] leading-[1.9] text-body" data-parts></p>
          </div>
          <div class="flex flex-col gap-3.5 border-b border-line px-4 py-6 sm:px-[clamp(16px,3vw,40px)] md:border-r md:border-b-0">
            <p class="label m-0 text-dim">(02) Keyboard</p>
            <dl class="m-0 flex flex-col gap-2.5 text-sm text-body" data-keys></dl>
          </div>
          <div class="flex flex-col gap-3.5 px-4 py-6 sm:px-[clamp(16px,3vw,40px)]">
            <p class="label m-0 text-dim">(03) Same in</p>
            <ul class="m-0 flex list-none flex-col gap-1.5 p-0" data-same></ul>
          </div>
        </div>

        <a href="/apply" class="flex flex-wrap items-baseline justify-between gap-4 border-b border-line px-4 py-10 no-underline sm:px-[clamp(16px,3vw,40px)]">
          <span class="flex flex-col gap-2.5">
            <span class="label text-dim">(04) Early access · no sign-in</span>
            <span class="text-[clamp(56px,7vw,112px)] leading-[0.85] font-semibold tracking-[-0.06em]">Apply<span class="accent">.</span></span>
          </span>
          <span aria-hidden="true" class="text-[clamp(32px,4vw,64px)] font-light">↗</span>
        </a>

        <div class="px-4 pb-5 sm:px-[clamp(16px,3vw,40px)]">${footer('Early preview · name not final', 'border-t-0 pt-5')}</div>
      </main>
    </div>

    <nav aria-label="Components" class="sticky bottom-0 z-10 flex border-t border-line bg-ground lg:hidden">
      <a data-prev class="grid size-16 flex-none place-items-center border-r border-line text-xl no-underline"><span aria-hidden="true">←</span></a>
      <a href="/apply" class="flex h-16 flex-1 items-center justify-between bg-ink px-[18px] text-base font-semibold text-ground no-underline">Apply<span aria-hidden="true" class="text-xl font-light">↗</span></a>
      <a data-next class="grid size-16 flex-none place-items-center border-l border-line text-xl no-underline"><span aria-hidden="true">→</span></a>
    </nav>

    <dialog data-drawer aria-label="Components" class="m-0 ml-auto h-dvh max-h-none w-[min(360px,100vw)] max-w-none border-0 border-l border-line bg-ground p-0 text-ink backdrop:bg-black/60">
      <div class="flex h-full flex-col">
        <div class="flex h-14 flex-none items-center justify-between border-b border-line pl-4 font-mono text-xs tracking-mono uppercase">
          <span>Components</span>
          <button type="button" data-close-drawer aria-label="Close" class="grid size-14 place-items-center border-0 border-l border-line bg-transparent text-ink"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
        </div>
        <div class="flex flex-col gap-7 overflow-y-auto px-4 py-6">
          ${nav('docs', 'font-mono text-xs tracking-mono uppercase')}
          <label class="flex h-11 items-center gap-2 border border-line px-3 text-dim focus-within:border-ink">
            <span class="sr-only">Search components</span>
            ${searchIcon(14)}
            <input type="search" data-search="drawer" placeholder="Search" autocomplete="off" class="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-ink outline-none focus-visible:outline-none">
          </label>
          ${componentList('drawer')}
        </div>
      </div>
    </dialog>
  </div>`

  const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
    root.querySelector<T>(selector)!
  const stage = q('[data-stage]')
  const source = q('[data-source]')
  const drawer = q<HTMLDialogElement>('[data-drawer]')
  const copyButton = q<HTMLButtonElement>('[data-copy]')
  const overlay = q('[data-overlay]')
  const say = announcer(q('[data-announce]'))
  /** The example on the stage and its cleanup; a newer mount replaces it when it is ready. */
  let live: { host: HTMLElement; cleanup: Cleanup } | null = null
  let previewId = 0
  let loading: Loader | null = null
  let sourceId = 0
  let shownFramework: FrameworkInfo | null = null
  let currentSource = ''

  const frameworkButtons = (target: HTMLElement, phone: boolean) => {
    target.innerHTML = frameworks
      .map(
        (f, i) =>
          `<button type="button" data-framework="${f.id}" aria-pressed="false" class="flex items-center justify-center gap-2 border-0 ${i < 3 ? 'border-r border-line' : ''} bg-transparent text-dim aria-pressed:bg-ink aria-pressed:text-ground ${phone ? 'h-11' : 'h-[34px] px-3.5'} ${monoButton} ${phone ? '' : 'text-xs'}">${phone ? '' : `<span aria-hidden="true" class="size-[7px] rounded-full" style="background:${f.color}"></span>`}${f.label}</button>`,
      )
      .join('')
  }
  frameworkButtons(q('[data-frameworks]'), false)
  frameworkButtons(q('[data-frameworks-phone]'), true)
  root.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-framework]')
    if (!button) return
    track('framework_switch', {
      framework: button.dataset.framework!,
      component: state.component.id,
    })
    navigate(hrefOf(frameworkById(button.dataset.framework!)!, state.component))
  })

  function unmountAll() {
    live?.cleanup()
    live = null
    stage.replaceChildren()
  }

  /**
   * Mounts the current example in a new host on top of the old one, with the loading state, and
   * swaps it in when it is ready. A newer call makes an older one give up at its next step.
   */
  async function mountPreview() {
    const id = ++previewId
    const { framework, component } = state
    const sweep = shownFramework !== null && shownFramework !== framework
    shownFramework = framework
    const previous = live?.host ?? null
    const host = document.createElement('div')
    host.className = 'host stage-host'
    host.style.opacity = '0'
    host.inert = true
    stage.append(host)
    loading?.abandon()
    const loader = new Loader({
      overlay,
      framework,
      index: frameworks.indexOf(framework),
      total: frameworks.length,
      drawing: drawingOf(component.id),
      sweep,
      previous,
      label: q('[data-live-label]'),
    })
    loading = loader
    say(`Loading ${component.label} for ${framework.label}`)
    let cleanup: Cleanup | undefined
    const stale = () => id !== previewId
    try {
      const Component = await loadInStages(framework, fileOf(component), loader)
      if (stale()) return host.remove()
      cleanup = await mounters[framework.id](host, Component)
      await nextFrame()
      if (stale()) return (cleanup(), host.remove())
      loader.tick('mounted')
      await loader.ready()
      if (stale()) return (cleanup(), host.remove())
      const old = live
      live = { host, cleanup }
      void loader.dismiss()
      await crossfade(host, previous, old?.cleanup)
      say('Ready')
    } catch (error) {
      console.error(error)
      cleanup?.()
      if (stale()) return host.remove()
      loader.cancel()
      live?.cleanup()
      live = null
      stage.innerHTML = `
        <div role="alert" class="stage-host flex flex-col items-center gap-3 text-center">
          <p class="m-0">This example did not render in ${framework.label}.</p>
          <p class="m-0 text-sm text-dim">The code is still available next to it.</p>
          <button type="button" data-retry class="h-10 border border-edge bg-transparent px-4 text-sm text-ink">Reload preview</button>
        </div>`
      stage.querySelector('[data-retry]')!.addEventListener('click', () => {
        stage.replaceChildren()
        void mountPreview()
      })
      say(`${component.label} did not render in ${framework.label}`)
    }
  }

  async function showSource() {
    const id = ++sourceId
    const { framework, component, tab } = state
    const raw =
      tab === 'component'
        ? withoutPlay(await readExample(framework, fileOf(component)))
        : examplesCss
    if (id !== sourceId) return
    currentSource = raw
    const html = await highlight(raw, tab === 'component' ? framework.lang : 'css')
    if (id !== sourceId) return
    source.innerHTML = html
  }

  function drawChrome() {
    const { framework, component, tab } = state
    const index = components.indexOf(component)
    document.title = `${component.label} for ${framework.label}: headless component docs`
    document.documentElement.style.setProperty('--fw', framework.color)
    q('[data-group]').textContent = `(${pad(index)} / ${components.length}) ${component.group}`
    q('[data-title]').innerHTML = `${esc(component.label)}<span class="accent">.</span>`
    q<HTMLAnchorElement>('[data-compare-link]').href = `/compare?component=${component.id}`
    q('[data-blurb]').innerHTML =
      `<span class="text-ink">${esc(component.blurb)}</span> ${esc(component.more)}`
    q('[data-parts]').textContent = component.parts.join(' · ')
    q('[data-keys]').innerHTML = component.keys
      .map(
        ([key, text]) =>
          `<div class="flex items-center gap-3"><dt><kbd class="inline-block min-w-9 border border-edge px-1.5 py-0.5 text-center text-[11px]">${esc(key)}</kbd></dt><dd class="m-0">${esc(text)}</dd></div>`,
      )
      .join('')
    q('[data-same]').innerHTML = frameworks
      .map(
        (f) =>
          `<li><a href="${hrefOf(f, component)}" class="flex items-center gap-2.5 text-sm text-body no-underline hover:text-ink" ${f === framework ? 'aria-current="page"' : ''}><span aria-hidden="true" class="h-0.5 w-[18px]" style="background:${f.color}"></span>${f.label}${f === framework ? '<span class="sr-only"> (shown)</span>' : ''}</a></li>`,
      )
      .join('')
    for (const button of root.querySelectorAll<HTMLElement>('[data-framework]')) {
      button.setAttribute('aria-pressed', String(button.dataset.framework === framework.id))
    }
    for (const link of root.querySelectorAll<HTMLAnchorElement>('[data-component]')) {
      const target = components.find((c) => c.id === link.dataset.component)!
      link.href = hrefOf(framework, target)
      if (target === component) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    }
    const tabs = root.querySelectorAll<HTMLElement>('[data-tab]')
    tabs[0].textContent = `${fileOf(component)}.${framework.ext}`
    for (const button of tabs) {
      const on = button.dataset.tab === tab
      button.setAttribute('aria-selected', String(on))
      button.tabIndex = on ? 0 : -1
      button.style.borderBottomColor = on ? framework.color : 'transparent'
    }
    source.setAttribute('aria-labelledby', `tab-${tab}`)
    const prev = components[(index - 1 + components.length) % components.length]
    const next = components[(index + 1) % components.length]
    const prevLink = q<HTMLAnchorElement>('[data-prev]')
    const nextLink = q<HTMLAnchorElement>('[data-next]')
    prevLink.href = hrefOf(framework, prev)
    prevLink.setAttribute('aria-label', `Previous component, ${prev.label}`)
    nextLink.href = hrefOf(framework, next)
    nextLink.setAttribute('aria-label', `Next component, ${next.label}`)
  }

  // The old example stays on the stage until the new one is ready (see mountPreview).
  async function draw() {
    drawChrome()
    await Promise.all([mountPreview(), showSource()])
  }

  // Tabs: click, and the arrow keys between the two enabled tabs.
  const tabList = q('[data-tabs]')
  tabList.addEventListener('click', (event) => {
    const tab = (event.target as Element).closest<HTMLElement>('[data-tab]')?.dataset.tab as
      | Tab
      | undefined
    if (!tab || tab === state.tab) return
    state.tab = tab
    drawChrome()
    void showSource()
  })
  tabList.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    const next: Tab = state.tab === 'component' ? 'styles' : 'component'
    root.querySelector<HTMLElement>(`[data-tab=${next}]`)!.click()
    root.querySelector<HTMLElement>(`[data-tab=${next}]`)!.focus()
  })

  copyButton.addEventListener('click', async () => {
    const ok = await copyText(forCopy(currentSource), source)
    flash(copyButton, ok ? 'Copied' : 'Press Ctrl+C')
    if (ok) track('code_copy', { framework: state.framework.id, component: state.component.id })
  })
  const linkButton = q<HTMLButtonElement>('[data-link]')
  linkButton.addEventListener('click', async () => {
    const ok = await copyText(`${location.origin}${hrefOf(state.framework, state.component)}`)
    flash(linkButton, ok ? 'Copied' : 'Blocked')
  })
  q('[data-reset]').addEventListener('click', () => void mountPreview())

  // Search filters both lists; `/` focuses it, Enter opens the first match.
  for (const input of root.querySelectorAll<HTMLInputElement>('[data-search]')) {
    const prefix = input.dataset.search!
    const scope = prefix === 'side' ? 'aside' : 'dialog'
    const items = () => [...root.querySelectorAll<HTMLElement>(`${scope} [data-name]`)]
    input.addEventListener('input', () => {
      const term = input.value.trim().toLowerCase()
      for (const item of items()) item.hidden = Boolean(term) && !item.dataset.name!.includes(term)
      root.querySelector<HTMLElement>(`[data-empty=${prefix}]`)!.hidden = items().some(
        (item) => !item.hidden,
      )
    })
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return
      const first = root.querySelector<HTMLAnchorElement>(
        `${scope} li:not([hidden]) [data-component]`,
      )
      if (first) {
        event.preventDefault()
        first.click()
      }
    })
  }
  const onSlash = (event: KeyboardEvent) => {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
    const target = event.target as HTMLElement
    if (
      target.closest(
        'input, textarea, [contenteditable], select, .host, [role=dialog], [role=menu]',
      )
    )
      return
    event.preventDefault()
    if (matchMedia('(min-width: 1024px)').matches) q<HTMLInputElement>('[data-search=side]').focus()
    else openDrawer(true)
  }
  document.addEventListener('keydown', onSlash)

  // The phone drawer: a native modal dialog with the main nav, search and the list.
  function openDrawer(search: boolean) {
    drawer.showModal()
    const input = q<HTMLInputElement>('[data-search=drawer]')
    if (search) input.focus()
    else root.querySelector<HTMLElement>('dialog [aria-current=page]')?.focus()
  }
  for (const button of root.querySelectorAll<HTMLElement>('[data-open-drawer]')) {
    button.addEventListener('click', () => openDrawer(button.dataset.openDrawer === 'search'))
  }
  q('[data-close-drawer]').addEventListener('click', () => drawer.close())
  drawer.addEventListener('click', (event) => {
    if (event.target === drawer) drawer.close()
    else if ((event.target as Element).closest('a[href]')) drawer.close()
  })

  active = {
    update() {
      const next = readUrl()
      const changed = next.framework !== state.framework || next.component !== state.component
      if (!changed) return
      if (next.component !== state.component) state.tab = 'component'
      Object.assign(state, next)
      void draw()
    },
  }
  void draw()

  return () => {
    active = null
    previewId++
    sourceId++
    loading?.abandon()
    unmountAll()
    document.removeEventListener('keydown', onSlash)
    document.documentElement.style.removeProperty('--fw')
  }
}
