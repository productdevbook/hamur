/**
 * Compare: four live Dialogs, one per framework, each controlled by this page. With Sync on, what
 * you do in one tile is done again in the other three (the same press, the same key), so every
 * framework reports its own `openChange` with its own `details.reason`.
 */
import { track } from '../api'
import { readExample } from '../example-files'
import { highlight } from '../highlight'
import { header } from '../layout'
import { Loader, announcer, crossfade, drawingOf, loadInStages, nextFrame } from '../loading'
import { navigate } from '../main'
import {
  controlledMounters,
  mounters,
  type Cleanup,
  type Controlled,
  type Framework,
} from '../mount'
import {
  components,
  esc,
  fileOf,
  frameworks,
  type ComponentInfo,
  type FrameworkInfo,
} from '../site'

interface Row {
  value: boolean
  reason: string
  from: FrameworkInfo
  sync: boolean
  reports: Map<Framework, string>
  at: number
}

const FILE = 'CompareDialog'
const ROW_WINDOW = 1500

/** The component select; changing it loads that component's compare page. */
const picker = (current: string) => `
  <label class="flex h-12 items-center gap-3 border-0 border-r border-line pl-4 font-mono text-xs tracking-mono text-dim uppercase">
    Component
    <select data-component-picker class="h-full cursor-pointer border-0 bg-ground pr-3 font-mono text-xs tracking-mono text-ink uppercase">
      ${components.map((c) => `<option value="${c.id}"${c.id === current ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}
    </select>
  </label>`

function wirePicker(root: HTMLElement) {
  root
    .querySelector<HTMLSelectElement>('[data-component-picker]')!
    .addEventListener('change', (event) => {
      const id = (event.target as HTMLSelectElement).value
      track('compare_component', { component: id })
      navigate(`/compare?component=${id}`)
    })
}

export function render(root: HTMLElement) {
  const id = new URLSearchParams(location.search).get('component')
  const component = components.find((c) => c.id === id)
  if (component && component.id !== 'dialog') return renderOne(root, component)
  return renderDialog(root)
}

/**
 * Any other component: its Docs example mounted four times, one per framework, side by side. There
 * is no sync here; the Dialog page is the one that replays an action in the other three.
 */
function renderOne(root: HTMLElement, component: ComponentInfo) {
  document.title = `Compare: one ${component.label} in four frameworks`
  root.innerHTML = `
  <div class="min-h-screen bg-ground text-ink">
    ${header('compare')}
    <div class="flex flex-wrap items-end justify-between gap-6 border-b border-line px-4 pt-[clamp(40px,5vw,72px)] pb-8 sm:px-[clamp(16px,3vw,40px)]">
      <div class="flex min-w-0 flex-col gap-[18px]">
        <p class="label m-0 text-dim">(04) Proof · ${esc(component.label)}</p>
        <h1 class="m-0 text-[clamp(48px,6.4vw,104px)] leading-[0.88] font-semibold tracking-poster">One ${esc(component.label)}.<br><span class="accent">Four</span> frameworks.</h1>
        <p class="m-0 max-w-[600px] text-[17px] leading-normal text-dim"><span class="text-ink">Each tile runs its own framework</span> on the same core and dom. Try any of them: the keys, focus and state work the same.</p>
      </div>
      <div class="flex flex-wrap border border-line">
        ${picker(component.id)}
        <a href="/docs?component=${component.id}" class="flex h-12 items-center px-4 font-mono text-xs tracking-mono text-dim uppercase no-underline hover:text-ink">Docs ↗</a>
      </div>
    </div>

    <section aria-label="Live previews" class="grid min-w-0 grid-cols-1 md:grid-cols-2">
      ${frameworks
        .map(
          (f, i) => `
        <article data-tile="${f.id}" aria-labelledby="tile-${f.id}" class="min-w-0 border-b border-line md:border-r md:[&:nth-child(2n)]:border-r-0" style="--fw:${f.color}">
          <div class="flex h-12 items-center gap-3 border-b border-line pl-4">
            <code class="text-[11px] text-dim">0${i + 1}</code>
            <span aria-hidden="true" class="h-0.5 w-[18px]" style="background:${f.color}"></span>
            <h2 id="tile-${f.id}" class="m-0 text-base font-medium tracking-[-0.01em]">${f.label}</h2>
            <span class="flex-1"></span>
            <button type="button" data-code-toggle aria-pressed="false" class="label h-12 border-0 border-l border-line bg-transparent px-4 text-soft aria-pressed:bg-ink aria-pressed:text-ground">Code</button>
          </div>
          <div data-stage class="dots relative isolate h-[360px] overflow-hidden">
            <div data-host class="host stage-host absolute inset-0" style="opacity:0" inert></div>
            <div data-overlay aria-hidden="true"></div>
          </div>
          <div data-code hidden class="source h-[360px] overflow-auto text-body"></div>
        </article>`,
        )
        .join('')}
    </section>
    <p data-announce role="status" class="sr-only"></p>
  </div>`
  wirePicker(root)

  const tile = (fw: Framework) => root.querySelector<HTMLElement>(`[data-tile=${fw}]`)!
  const file = fileOf(component)
  const cleanups: Cleanup[] = []
  const loaders: Loader[] = []
  let disposed = false

  const say = announcer(root.querySelector<HTMLElement>('[data-announce]')!)
  say(`Loading ${component.label} for ${frameworks.map((f) => f.label).join(', ')}`)
  void Promise.all(
    frameworks.map(async (f, i) => {
      const host = tile(f.id).querySelector<HTMLElement>('[data-host]')!
      const loader = new Loader({
        overlay: tile(f.id).querySelector<HTMLElement>('[data-overlay]')!,
        framework: f,
        index: i,
        total: frameworks.length,
        drawing: drawingOf(component.id),
        sweep: false,
        compact: true,
      })
      loaders.push(loader)
      try {
        const Component = await loadInStages(f, file, loader)
        if (disposed) return
        const cleanup = await mounters[f.id](host, Component)
        if (disposed) return cleanup()
        cleanups.push(cleanup)
        await nextFrame()
        loader.tick('mounted')
        await loader.ready()
        if (disposed) return
        void loader.dismiss()
        await crossfade(host, null)
      } catch (error) {
        console.error(error)
        loader.cancel()
        host.style.opacity = '1'
        host.inert = false
        host.innerHTML = `<p role="alert" class="m-0 px-6 text-center text-sm">The ${f.label} example did not render.</p>`
      }
    }),
  ).then(() => {
    if (!disposed) say('Ready')
  })

  for (const f of frameworks) {
    const button = tile(f.id).querySelector<HTMLButtonElement>('[data-code-toggle]')!
    const code = tile(f.id).querySelector<HTMLElement>('[data-code]')!
    const stage = tile(f.id).querySelector<HTMLElement>('[data-stage]')!
    button.addEventListener('click', async () => {
      const showCode = button.getAttribute('aria-pressed') !== 'true'
      button.setAttribute('aria-pressed', String(showCode))
      button.textContent = showCode ? 'Preview' : 'Code'
      code.hidden = !showCode
      stage.hidden = showCode
      if (showCode && !code.innerHTML)
        code.innerHTML = await highlight(await readExample(f, file), f.lang)
    })
  }

  return () => {
    disposed = true
    for (const loader of loaders) loader.abandon()
    for (const cleanup of cleanups) cleanup()
  }
}

function renderDialog(root: HTMLElement) {
  document.title = 'Compare: one Dialog in four frameworks'
  root.innerHTML = `
  <div class="min-h-screen bg-ground text-ink">
    ${header('compare')}
    <div class="flex flex-wrap items-end justify-between gap-6 border-b border-line px-4 pt-[clamp(40px,5vw,72px)] pb-8 sm:px-[clamp(16px,3vw,40px)]">
      <div class="flex min-w-0 flex-col gap-[18px]">
        <p class="label m-0 text-dim">(04) Proof · Dialog</p>
        <h1 class="m-0 text-[clamp(48px,6.4vw,104px)] leading-[0.88] font-semibold tracking-poster">Open one.<br><span class="accent">Four</span> follow.</h1>
        <p class="m-0 max-w-[600px] text-[17px] leading-normal text-dim"><span class="text-ink">Each tile runs its own framework.</span> Use any of them and the others do the same thing, fire the same events and render the same DOM.</p>
      </div>
      <div class="flex flex-wrap border border-line">
        ${picker('dialog')}
        <button type="button" role="switch" aria-checked="true" data-sync class="flex h-12 items-center gap-3 border-0 border-r border-line bg-transparent px-4 font-mono text-xs tracking-mono text-ink uppercase">
          <span aria-hidden="true" data-sync-track class="relative block h-5 w-9 rounded-full shadow-[inset_0_0_0_1px_#3a3a3f]"><span data-sync-thumb class="absolute top-[3px] size-3.5 rounded-full transition-[left]"></span></span>
          <span>Sync <span data-sync-word>on</span></span>
        </button>
        <button type="button" data-reset class="h-12 border-0 bg-transparent px-4 font-mono text-xs tracking-mono text-dim uppercase hover:text-ink">Reset</button>
      </div>
    </div>

    <div class="flex flex-wrap">
      <section aria-label="Live previews" class="grid min-w-0 flex-[999_1_640px] grid-cols-1 md:grid-cols-2 md:border-r md:border-line">
        ${frameworks
          .map(
            (f, i) => `
          <article data-tile="${f.id}" aria-labelledby="tile-${f.id}" class="min-w-0 border-b border-line md:border-r md:[&:nth-child(2n)]:border-r-0" style="--fw:${f.color}">
            <div class="flex h-12 items-center gap-3 border-b border-line pl-4">
              <code class="text-[11px] text-dim">0${i + 1}</code>
              <span aria-hidden="true" class="h-0.5 w-[18px]" style="background:${f.color}"></span>
              <h2 id="tile-${f.id}" class="m-0 text-base font-medium tracking-[-0.01em]">${f.label}</h2>
              <span class="flex-1"></span>
              <code data-state class="label text-soon">○ closed</code>
              <button type="button" data-code-toggle aria-pressed="false" class="label h-12 border-0 border-l border-line bg-transparent px-4 text-soft aria-pressed:bg-ink aria-pressed:text-ground">Code</button>
            </div>
            <div data-stage class="dots relative isolate h-[300px] overflow-hidden">
              <div data-host class="host absolute inset-0 grid place-items-center" style="opacity:0" inert></div>
              <div data-portal class="compare-portal"></div>
              <div data-overlay aria-hidden="true"></div>
            </div>
            <div data-code hidden class="source h-[300px] overflow-auto text-body"></div>
          </article>`,
          )
          .join('')}
      </section>

      <aside aria-label="What happened" class="flex min-w-0 flex-[1_1_340px] flex-col md:max-w-[420px]">
        <section aria-labelledby="events-title" class="border-b border-line">
          <div class="flex h-12 items-center justify-between border-b border-line px-5">
            <h2 id="events-title" class="label m-0 font-normal text-dim">(A) Events</h2>
            <div aria-hidden="true" class="flex gap-1">${frameworks.map((f) => `<span class="size-[7px] rounded-full" style="background:${f.color}"></span>`).join('')}</div>
          </div>
          <div role="log" aria-label="Events from each framework" data-log class="flex min-h-[330px] flex-col"></div>
          <p data-announce role="status" class="sr-only"></p>
        </section>
        <section aria-labelledby="popup-title">
          <div class="flex h-12 items-center justify-between border-b border-line px-5">
            <h2 id="popup-title" class="label m-0 font-normal text-dim">(B) Rendered popup</h2>
            <code data-match class="text-[11px] tracking-mono uppercase"></code>
          </div>
          <dl data-attrs class="m-0 px-5 pt-2 pb-5"></dl>
        </section>
      </aside>
    </div>
  </div>`
  wirePicker(root)

  const tile = (fw: Framework) => root.querySelector<HTMLElement>(`[data-tile=${fw}]`)!
  const popupOf = (fw: Framework) =>
    tile(fw).querySelector<HTMLElement>('[data-portal] [role=dialog]')
  const triggerOf = (fw: Framework) => tile(fw).querySelector<HTMLElement>('[data-host] button')

  let sync = true
  let rows: Row[] = []
  let replaying = 0
  const open: Record<Framework, boolean> = {
    react: false,
    vue: false,
    svelte: false,
    angular: false,
    solid: false,
  }
  const controls = new Map<Framework, Controlled>()
  let disposed = false

  // The log.
  const logBox = root.querySelector<HTMLElement>('[data-log]')!
  function drawLog() {
    if (!rows.length) {
      logBox.innerHTML = `<p class="m-auto p-6 text-center text-[22px] leading-tight tracking-[-0.02em] text-soon">Open any dialog.<br><span class="accent text-dim">Every framework reports here.</span></p>`
      return
    }
    logBox.innerHTML = rows
      .map((row) => {
        const reasons = new Set(row.reports.values())
        const same = reasons.size === 1
        const caption = !row.sync
          ? `From ${row.from.label} only, sync is off`
          : row.reports.size === 4 && same
            ? `From ${row.from.label}, the same in all four`
            : row.reports.size === 4
              ? `From ${row.from.label}: ${[...row.reports].map(([fw, reason]) => `${fw} ${reason}`).join(', ')}`
              : `From ${row.from.label}, ${row.reports.size} of 4 reported`
        return `
        <div class="flex flex-col gap-2 border-b border-rule px-5 py-3.5">
          <div class="flex flex-wrap items-center gap-2.5">
            <code class="text-[13px] text-ink">openChange(<span style="color:${row.value ? '#42B883' : '#FF7A70'}">${row.value}</span>)</code>
            <code class="border border-edge-soft px-1.5 py-0.5 text-[11px] text-soft">${esc(row.reason)}</code>
            <span class="flex-1"></span>
            <span role="img" aria-label="Reported by ${row.reports.size} of 4: ${[...row.reports.keys()].join(', ')}" class="flex gap-[3px]">
              ${frameworks
                .map(
                  (f) =>
                    `<span class="box-border size-2 rounded-full" style="border:1.5px solid ${f.color};background:${row.reports.has(f.id) ? f.color : 'transparent'}"></span>`,
                )
                .join('')}
            </span>
          </div>
          <span class="text-xs text-dim">${esc(caption)}</span>
        </div>`
      })
      .join('')
  }

  function record(fw: Framework, value: boolean, reason: string) {
    const now = performance.now()
    const row = rows.find(
      (r) =>
        r.value === value &&
        !r.reports.has(fw) &&
        now - r.at < ROW_WINDOW &&
        (r.sync || r.from.id === fw),
    )
    if (row && (replaying > 0 || reason === row.reason)) row.reports.set(fw, reason)
    else {
      rows = [
        {
          value,
          reason,
          from: frameworks.find((f) => f.id === fw)!,
          sync,
          reports: new Map([[fw, reason]]),
          at: now,
        },
        ...rows,
      ].slice(0, 6)
    }
    drawLog()
  }

  // Does the same thing in another framework: the same button, or the same key.
  function replay(
    target: Framework,
    origin: Framework,
    value: boolean,
    reason: string,
    event?: Event,
  ) {
    if (open[target] === value) return
    if (reason === 'trigger-press') triggerOf(target)?.click()
    else if (reason === 'close-press') {
      const pressed = (event?.target as Element | null)?.closest?.('button')
      const buttons = [...(popupOf(origin)?.querySelectorAll('button') ?? [])]
      const index = Math.max(0, pressed ? buttons.indexOf(pressed as HTMLButtonElement) : 0)
      popupOf(target)?.querySelectorAll('button')[index]?.click()
    } else if (reason === 'escape-key') {
      popupOf(target)?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      )
    }
  }

  function onOpenChange(fw: Framework) {
    return (value: boolean, details: { reason: string; event?: Event }) => {
      open[fw] = value
      controls.get(fw)?.setOpen(value)
      record(fw, value, details.reason)
      if (!sync || replaying > 0) return
      // After the origin has finished its own update (and moved focus), do the same in the others,
      // then put focus back where the origin left it.
      replaying++
      setTimeout(() => {
        if (disposed) return
        const focused = document.activeElement as HTMLElement | null
        for (const f of frameworks)
          if (f.id !== fw) replay(f.id, fw, value, details.reason, details.event)
        setTimeout(() => {
          replaying--
          if (!disposed && focused?.isConnected) focused.focus({ preventScroll: true })
        }, 120)
      }, 60)
    }
  }

  // The rendered popups: attributes read from the real elements.
  const attrsBox = root.querySelector<HTMLElement>('[data-attrs]')!
  const matchBox = root.querySelector<HTMLElement>('[data-match]')!
  const textOf = (id: string | null) =>
    id ? (document.getElementById(id)?.textContent?.trim() ?? 'missing') : null
  function readPopup(fw: Framework) {
    const popup = popupOf(fw)
    if (!popup) return null
    const state = popup.hasAttribute('data-open')
      ? 'data-open'
      : popup.hasAttribute('data-closed')
        ? 'data-closed'
        : 'neither'
    return {
      role: popup.getAttribute('role'),
      'aria-labelledby': textOf(popup.getAttribute('aria-labelledby')),
      'aria-describedby': textOf(popup.getAttribute('aria-describedby')),
      [state]: '""',
      tabindex: popup.getAttribute('tabindex'),
    } as Record<string, string | null>
  }
  function drawPopups() {
    const read = frameworks.map((f) => ({ f, attrs: readPopup(f.id) }))
    for (const { f } of read) {
      const isOpen = popupOf(f.id)?.hasAttribute('data-open') ?? false
      const state = tile(f.id).querySelector<HTMLElement>('[data-state]')!
      state.textContent = isOpen ? '● open' : '○ closed'
      state.className = `label ${isOpen ? 'text-ok' : 'text-soon'}`
    }
    const first = read.find((r) => r.attrs)?.attrs
    if (!first) {
      attrsBox.innerHTML = `<p class="m-0 py-2.5 text-xs text-dim">Loading the four popups…</p>`
      matchBox.textContent = ''
      return
    }
    const signature = (attrs: Record<string, string | null> | null) => JSON.stringify(attrs)
    const allSame = read.every((r) => signature(r.attrs) === signature(first))
    const openCount = read.filter((r) => r.attrs && 'data-open' in r.attrs).length
    matchBox.textContent = allSame
      ? '✓ Identical 4 / 4'
      : `${read.filter((r) => signature(r.attrs) === signature(first)).length} / 4 match · ${openCount} open`
    matchBox.style.color = allSame ? '#42B883' : '#FFB547'
    attrsBox.innerHTML = Object.keys(first)
      .map((name) => {
        const values = read.map((r) => r.attrs?.[name] ?? null)
        const same = values.every((v) => v === values[0])
        const shown =
          name.startsWith('aria-') && values[0]
            ? `→ “${values[0]}”`
            : values[0] === null
              ? 'absent'
              : `"${values[0].replace(/^"|"$/g, '')}"`
        return `<div class="flex justify-between gap-3 border-b border-rule py-2.5 text-xs"><dt class="whitespace-nowrap"><code class="text-ink">${esc(name)}</code></dt><dd class="m-0 text-right"><code class="${same ? 'text-dim' : 'text-warn'}">${esc(same ? shown : values.map((v, i) => `${frameworks[i].label}: ${v ?? 'absent'}`).join(' · '))}</code></dd></div>`
      })
      .join('')
  }
  let scheduled = 0
  const observer = new MutationObserver(() => {
    cancelAnimationFrame(scheduled)
    scheduled = requestAnimationFrame(drawPopups)
  })
  for (const f of frameworks) {
    observer.observe(tile(f.id).querySelector('[data-portal]')!, {
      subtree: true,
      childList: true,
      attributes: true,
    })
  }

  // Mount the four, each with its own loading state that ticks as its own stages finish.
  const say = announcer(root.querySelector<HTMLElement>('[data-announce]')!)
  say(`Loading Dialog for ${frameworks.map((f) => f.label).join(', ')}`)
  const loaders: Loader[] = []
  void Promise.all(
    frameworks.map(async (f, i) => {
      const host = tile(f.id).querySelector<HTMLElement>('[data-host]')!
      const container = tile(f.id).querySelector<HTMLElement>('[data-portal]')!
      const loader = new Loader({
        overlay: tile(f.id).querySelector<HTMLElement>('[data-overlay]')!,
        framework: f,
        index: i,
        total: frameworks.length,
        drawing: 'dialog',
        sweep: false,
        compact: true,
      })
      loaders.push(loader)
      try {
        const Component = await loadInStages(f, FILE, loader)
        if (disposed) return
        const control = await controlledMounters[f.id](
          host,
          Component,
          { open: false, container },
          onOpenChange(f.id),
        )
        if (disposed) return control.cleanup()
        controls.set(f.id, control)
        await nextFrame()
        loader.tick('mounted')
        await loader.ready()
        if (disposed) return
        void loader.dismiss()
        await crossfade(host, null)
      } catch (error) {
        console.error(error)
        loader.cancel()
        host.style.opacity = '1'
        host.inert = false
        host.innerHTML = `<p role="alert" class="m-0 px-6 text-center text-sm">The ${f.label} example did not render.</p>`
      }
    }),
  ).then(() => {
    if (disposed) return
    say('Ready')
    requestAnimationFrame(drawPopups)
  })

  // Code / Preview per tile.
  for (const f of frameworks) {
    const button = tile(f.id).querySelector<HTMLButtonElement>('[data-code-toggle]')!
    const code = tile(f.id).querySelector<HTMLElement>('[data-code]')!
    const stage = tile(f.id).querySelector<HTMLElement>('[data-stage]')!
    button.addEventListener('click', async () => {
      const showCode = button.getAttribute('aria-pressed') !== 'true'
      button.setAttribute('aria-pressed', String(showCode))
      button.textContent = showCode ? 'Preview' : 'Code'
      code.hidden = !showCode
      stage.hidden = showCode
      if (showCode && !code.innerHTML)
        code.innerHTML = await highlight(await readExample(f, FILE), f.lang)
    })
  }

  // Sync and Reset.
  const syncButton = root.querySelector<HTMLButtonElement>('[data-sync]')!
  const drawSync = () => {
    syncButton.setAttribute('aria-checked', String(sync))
    root.querySelector('[data-sync-word]')!.textContent = sync ? 'on' : 'off'
    root.querySelector<HTMLElement>('[data-sync-track]')!.style.background = sync
      ? '#F2F2EE'
      : 'transparent'
    const thumb = root.querySelector<HTMLElement>('[data-sync-thumb]')!
    thumb.style.left = sync ? '19px' : '3px'
    thumb.style.background = sync ? '#0B0B0C' : '#5E5E64'
  }
  syncButton.addEventListener('click', () => {
    sync = !sync
    drawSync()
    track('compare_sync', { on: String(sync) })
  })
  root.querySelector('[data-reset]')!.addEventListener('click', () => {
    for (const f of frameworks) {
      open[f.id] = false
      controls.get(f.id)?.setOpen(false)
      const button = tile(f.id).querySelector<HTMLButtonElement>('[data-code-toggle]')!
      if (button.getAttribute('aria-pressed') === 'true') button.click()
    }
    rows = []
    drawLog()
  })
  drawSync()
  drawLog()
  drawPopups()

  return () => {
    disposed = true
    for (const loader of loaders) loader.abandon()
    observer.disconnect()
    cancelAnimationFrame(scheduled)
    for (const control of controls.values()) control.cleanup()
  }
}
