/** Home: the giant switch, the four syntaxes, the layers, the index, the name and the way in. */
import { footer, logo, nav, scopeChip } from '../layout'
import { Loader, announcer, crossfade, nextFrame } from '../loading'
import { mounters, preloadRuntime } from '../mount'
import { SCOPE, components, esc, frameworks, lockedComponents, pad } from '../site'

const syntax: Record<string, (value: string) => string> = {
  react: (v) => `<Switch.Root checked={${v}} />`,
  vue: (v) => `<Switch.Root v-model:checked="${v}" />`,
  svelte: (v) => `<Switch.Root checked={${v}} />`,
  angular: (v) => `<span baseSwitchRoot [checked]="${v}">`,
  solid: (v) => `<Switch.Root checked={${v}} />`,
}

const layers = [
  {
    id: 'adapters',
    n: '03',
    label: 'Adapters',
    desc: 'Components, props and events in your framework',
    pkg: 'react · vue · svelte · angular',
  },
  {
    id: 'dom',
    n: '02',
    label: 'DOM',
    desc: 'Events, focus, ARIA, positioning',
    pkg: 'packages/ui-dom',
  },
  {
    id: 'core',
    n: '01',
    label: 'Core',
    desc: 'State and logic, no framework, no DOM',
    pkg: 'packages/ui-core',
  },
]
const lift: Record<string, number> = { core: 0, dom: 90, adapters: 180 }

const poster = 'm-0 text-[clamp(52px,11.5vw,176px)] leading-[0.86] font-semibold tracking-poster'
const sectionPad = 'px-4 sm:px-[clamp(16px,4vw,48px)]'

/** A callout: a fixed line and a line read from the element (`data-callout`), in either order. */
const callout = (
  side: 'left' | 'right',
  vertical: 'top' | 'bottom',
  live: string,
  fixed: string,
  liveFirst: boolean,
) => {
  const liveLine = (cls: string) => `<code class="block ${cls}" data-callout="${live}"></code>`
  const fixedLine = (cls: string) => `<code class="block ${cls}">${fixed}</code>`
  const main = 'text-xs text-ink'
  const sub = 'text-[11px] text-dim'
  return `
  <div aria-hidden="true" class="absolute hidden w-[210px] min-[820px]:block ${side === 'left' ? 'left-0 text-right' : 'right-0'} ${vertical === 'top' ? 'top-[34px]' : 'bottom-[34px]'}">
    ${liveFirst ? liveLine(main) + fixedLine(sub) : fixedLine(main) + liveLine(sub)}
    <span class="absolute top-2.5 w-11 border-t border-[#5a5a60] ${side === 'left' ? '-right-[52px]' : '-left-[52px]'}"></span>
  </div>`
}

export function render(root: HTMLElement) {
  document.title = 'Components: write it once, run it four ways'
  const index = [
    ...components.map((c, i) => ({ label: c.label, id: c.id, n: pad(i), open: true })),
    ...lockedComponents.map((label, i) => ({
      label,
      id: '',
      n: pad(components.length + i),
      open: false,
    })),
  ]
  root.innerHTML = `
  <div class="min-h-screen overflow-hidden bg-ground text-ink">
    <section aria-labelledby="hero-a" class="cols relative flex min-h-screen flex-col border-b border-line">
      <header class="flex flex-wrap items-center gap-x-4 gap-y-3 py-5 font-mono text-xs tracking-mono uppercase ${sectionPad}">
        ${logo()}
        <a href="/names" class="text-dim no-underline hover:text-ink">Early preview · name ${scopeChip()} not final ↗</a>
        <span class="flex-1"></span>
        ${nav('home')}
      </header>

      <div class="flex flex-1 flex-col justify-center gap-[clamp(16px,3vw,40px)] pt-6 pb-10 ${sectionPad}">
        <h1 id="hero-a" class="${poster}">Write it <span class="accent">once.</span></h1>

        <div class="relative grid h-[260px] w-full max-w-[820px] place-items-center self-center">
          <div data-switch class="grid place-items-center xfade" style="opacity:0"></div>
          <div data-overlay aria-hidden="true"></div>
          <p data-announce role="status" class="sr-only"></p>
          ${callout('left', 'top', 'role', 'Switch.Root', false)}
          ${callout('left', 'bottom', 'aria', 'from packages/ui-dom', true)}
          ${callout('right', 'top', 'thumb', 'Switch.Thumb', false)}
          ${callout('right', 'bottom', 'state', 'from packages/ui-core', true)}
          <code class="absolute -bottom-1.5 left-1/2 -translate-x-1/2 text-[11px] tracking-[0.08em] whitespace-nowrap text-dim uppercase">↑ press it · Space works too</code>
        </div>

        <p class="${poster} self-end text-right">Run it <span class="accent">four</span> ways.</p>
      </div>

      <div class="grid grid-cols-2 border-t border-line md:grid-cols-4">
        ${frameworks
          .map(
            (f, i) => `
          <div class="flex min-w-0 flex-col gap-2.5 border-r border-b border-line px-[clamp(12px,2vw,24px)] pt-[18px] pb-[22px] md:border-b-0">
            <div class="flex items-center gap-2.5 font-mono text-[11px] text-dim"><span>0${i + 1}</span><span data-bar class="h-0.5 flex-1 transition-opacity" style="background:${f.color}"></span></div>
            <span class="text-[clamp(18px,2vw,26px)] font-medium tracking-[-0.02em]">${f.label}</span>
            <code data-syntax="${f.id}" class="text-xs leading-normal break-words whitespace-pre-wrap text-[#c8c8c4]"></code>
            <code class="text-[11px]" style="color:${f.color}">→ <span data-state-word></span></code>
          </div>`,
          )
          .join('')}
      </div>
    </section>

    <div aria-hidden="true" class="overflow-hidden border-b border-line py-[22px]">
      <div class="animate-marquee flex w-max">
        ${Array.from({ length: 8 }, () => frameworks)
          .flat()
          .map(
            (f) =>
              `<span class="flex items-center gap-7 pr-7 text-[clamp(28px,4vw,44px)] font-light tracking-[-0.03em] whitespace-nowrap">${f.label}<span class="size-3.5 rounded-full" style="background:${f.color}"></span></span>`,
          )
          .join('')}
      </div>
    </div>

    <section aria-label="Manifesto" class="flex flex-wrap gap-8 border-b border-line py-[clamp(72px,10vw,160px)] ${sectionPad}">
      <p class="label m-0 flex-[0_0_200px] text-xs text-dim">(01) Why</p>
      <p class="m-0 min-w-0 flex-[999_1_560px] text-[clamp(30px,4.4vw,68px)] leading-[1.08] font-medium tracking-[-0.035em] text-[#6e6e74]">
        <span class="text-ink">Focus. Keyboard. ARIA. State.</span> The parts that take months, written <span class="accent text-ink">once</span>, below the framework. Above it, a thin layer that speaks <span class="text-react">React</span>, <span class="text-vue">Vue</span>, <span class="text-svelte">Svelte</span> and <span class="text-angular">Angular</span>. <span class="text-ink">No styles. Your rules.</span>
      </p>
    </section>

    <section aria-labelledby="stack-title" class="flex flex-wrap items-center gap-12 border-b border-line py-[clamp(72px,9vw,140px)] ${sectionPad}">
      <div class="flex min-w-0 flex-[1_1_360px] flex-col gap-7">
        <p class="label m-0 text-xs text-dim">(02) Exploded view</p>
        <h2 id="stack-title" class="m-0 text-[clamp(40px,5vw,76px)] leading-[0.95] font-semibold tracking-[-0.045em]">Three layers.<br><span class="accent">One</span> behavior.</h2>
        <div role="group" aria-label="Layers" class="flex flex-col border-t border-line">
          ${layers
            .map(
              (l) => `
            <button type="button" data-layer="${l.id}" aria-pressed="false" class="grid grid-cols-[40px_minmax(0,1fr)] items-baseline gap-3 border-0 border-b border-line bg-transparent py-[18px] text-left text-dim aria-pressed:text-ink sm:grid-cols-[48px_minmax(0,1fr)_auto]">
              <code class="text-xs text-dim">${l.n}</code>
              <span class="flex flex-col gap-1"><span class="text-[22px] font-medium tracking-[-0.02em]">${l.label}</span><span class="text-sm text-dim">${l.desc}</span></span>
              <code class="col-start-2 text-xs text-dim sm:col-start-auto">${l.pkg}</code>
            </button>`,
            )
            .join('')}
        </div>
      </div>
      <div aria-hidden="true" class="grid h-[clamp(360px,40vw,520px)] min-w-0 flex-[1_1_480px] place-items-center [perspective:1400px]">
        <div class="relative size-[clamp(200px,24vw,340px)] [transform:rotateX(58deg)_rotateZ(-38deg)] [transform-style:preserve-3d]">
          ${['core', 'dom']
            .map(
              (id) =>
                `<div data-plate="${id}" class="layer absolute inset-0 grid place-items-center border border-ink"><code class="text-sm">${id}</code></div>`,
            )
            .join('')}
          <div data-plate="adapters" class="layer absolute inset-0 grid grid-cols-2 gap-2">
            ${frameworks
              .map(
                (f) =>
                  `<div data-tile style="border:1px solid ${f.color};--fw:${f.color}" class="grid place-items-center"><code class="text-xs text-ink">${f.id}</code></div>`,
              )
              .join('')}
          </div>
        </div>
      </div>
    </section>

    <section aria-labelledby="idx-title" class="flex flex-col gap-10 border-b border-line py-[clamp(72px,9vw,140px)] ${sectionPad}">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-5">
          <p class="label m-0 text-xs text-dim">(03) Index</p>
          <h2 id="idx-title" class="m-0 text-[clamp(40px,5vw,76px)] leading-[0.95] font-semibold tracking-[-0.045em]">${components.length} open. <span class="text-faint">${lockedComponents.length} coming.</span></h2>
        </div>
        <a href="/docs" class="label text-xs text-ink">Open the docs ↗</a>
      </div>
      <ul class="m-0 grid list-none grid-cols-1 gap-x-8 border-t border-line p-0 sm:grid-cols-2 lg:grid-cols-3">
        ${index
          .map((c) =>
            c.open
              ? `<li><a href="/docs?component=${c.id}" class="idx flex items-baseline gap-4 border-b border-line py-3.5 text-ink no-underline"><code class="w-7 text-[11px] text-dim">${c.n}</code><span class="idx-name text-[clamp(20px,2vw,28px)] font-medium tracking-[-0.02em]">${esc(c.label)}</span></a></li>`
              : `<li class="flex items-baseline gap-4 border-b border-line py-3.5 text-soon"><code class="w-7 text-[11px]">${c.n}</code><span class="text-[clamp(20px,2vw,28px)] font-normal tracking-[-0.02em]">${esc(c.label)}</span><code class="ml-auto text-[10px] tracking-[0.08em] text-dim uppercase">soon</code></li>`,
          )
          .join('')}
      </ul>
    </section>

    <section aria-labelledby="sync-title" class="border-b border-line py-[clamp(56px,7vw,96px)] ${sectionPad}">
      <a href="/compare" class="flex flex-wrap items-center justify-between gap-8 no-underline">
        <div class="flex flex-col gap-4">
          <p class="label m-0 text-xs text-dim">(04) Proof</p>
          <h2 id="sync-title" class="m-0 text-[clamp(36px,4.4vw,64px)] leading-none font-semibold tracking-[-0.04em]">Open one dialog. <span class="accent">Four</span> follow.</h2>
        </div>
        <span aria-hidden="true" class="flex gap-2">
          ${frameworks
            .map(
              (f) =>
                `<span class="grid size-14 place-items-center rounded-full" style="border:1px solid ${f.color}"><span class="size-[18px] rounded-full" style="background:${f.color}"></span></span>`,
            )
            .join('')}
        </span>
      </a>
    </section>

    <section aria-labelledby="name-title" class="flex flex-wrap items-end justify-between gap-10 border-b border-line py-[clamp(72px,9vw,140px)] ${sectionPad}">
      <div class="flex min-w-0 flex-col gap-6">
        <p class="label m-0 text-xs text-dim">(05) Unnamed</p>
        <h2 id="name-title" class="m-0 text-[clamp(48px,9vw,150px)] leading-[0.86] font-semibold tracking-poster">import from<br><span class="accent inline-block border-2 border-dashed border-faint px-[0.12em] text-dim">${SCOPE}</span></h2>
      </div>
      <div class="flex flex-[0_1_380px] flex-col gap-5">
        <p class="m-0 text-lg leading-normal text-dim"><span class="text-ink">It does not have a name yet.</span> Suggest one, vote for the ones you like. The shortlist is decided in public.</p>
        <a href="/names" class="flex h-14 items-center justify-between bg-ink px-5 text-base font-semibold text-ground no-underline">Name it<span class="text-[22px] font-light" aria-hidden="true">↗</span></a>
      </div>
    </section>

    <section aria-labelledby="apply-title" class="flex flex-col gap-8 pt-[clamp(56px,7vw,96px)] pb-10 ${sectionPad}">
      <div class="flex flex-wrap items-end justify-between gap-6">
        <p class="label m-0 text-xs text-dim">(06) Early access</p>
        <p class="m-0 max-w-[420px] text-base leading-[1.55] text-soft">No account, no sign-in. Leave your email, the frameworks you use and, if you like, your GitHub username.</p>
      </div>
      <a href="/apply" class="flex items-baseline justify-between gap-6 border-t border-ink pt-3 no-underline">
        <span id="apply-title" class="text-[clamp(88px,20vw,320px)] leading-[0.82] font-semibold tracking-[-0.07em]">Apply<span class="accent">.</span></span>
        <span aria-hidden="true" class="text-[clamp(40px,8vw,120px)] font-light">↗</span>
      </a>
      ${footer()}
    </section>
  </div>`

  const cleanups: (() => void)[] = []

  // The switch: the real React Switch. Everything around it reads the element it renders.
  const host = root.querySelector<HTMLElement>('[data-switch]')!
  const sync = () => {
    const switchEl = host.querySelector('[role=switch]')
    const thumb = host.querySelector('.hero-thumb')
    if (!switchEl) return
    const value = switchEl.getAttribute('aria-checked') ?? 'false'
    const word = thumb?.hasAttribute('data-checked') ? 'data-checked' : 'data-unchecked'
    const text: Record<string, string> = {
      role: `role="${switchEl.getAttribute('role')}"`,
      aria: `aria-checked="${value}"`,
      thumb: word,
      state: `state.checked = ${value}`,
    }
    for (const node of root.querySelectorAll<HTMLElement>('[data-callout]')) {
      node.textContent = text[node.dataset.callout!]
    }
    for (const node of root.querySelectorAll<HTMLElement>('[data-syntax]')) {
      node.textContent = syntax[node.dataset.syntax!](value)
    }
    for (const node of root.querySelectorAll<HTMLElement>('[data-state-word]'))
      node.textContent = word
    for (const node of root.querySelectorAll<HTMLElement>('[data-bar]')) {
      node.style.opacity = value === 'true' ? '1' : '0.35'
    }
  }
  const observer = new MutationObserver(sync)
  observer.observe(host, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-checked', 'data-checked'],
  })
  cleanups.push(() => observer.disconnect())
  // Loaded in the same real stages as the docs previews, with the same loading state.
  const react = frameworks[0]
  const loader = new Loader({
    overlay: root.querySelector<HTMLElement>('[data-overlay]')!,
    framework: react,
    index: 0,
    total: frameworks.length,
    drawing: 'switch',
    sweep: false,
    compact: true,
    bare: true,
  })
  const say = announcer(root.querySelector<HTMLElement>('[data-announce]')!)
  say('Loading Switch for React')
  cleanups.push(() => loader.abandon())
  void (async () => {
    const shared = Promise.all([import('@hamur/ui-core'), import('@hamur/ui-dom')]).then(() =>
      loader.tick('core'),
    )
    const [, [, { default: HeroSwitch }]] = await Promise.all([
      shared,
      Promise.all([preloadRuntime('react'), import('./HeroSwitch')]).then((result) => {
        loader.tick('adapter')
        return result
      }),
    ])
    if (!host.isConnected) return
    const cleanup = await mounters.react(host, HeroSwitch)
    if (!host.isConnected) return cleanup()
    cleanups.push(cleanup)
    await nextFrame()
    loader.tick('mounted')
    await loader.ready()
    if (!host.isConnected) return
    void loader.dismiss()
    await crossfade(host, null)
    say('Ready')
  })()

  // The exploded view: hovering or pressing a layer lifts it.
  const pick = (id: string) => {
    for (const button of root.querySelectorAll<HTMLElement>('[data-layer]')) {
      button.setAttribute('aria-pressed', String(button.dataset.layer === id))
    }
    for (const plate of root.querySelectorAll<HTMLElement>('[data-plate]')) {
      const on = plate.dataset.plate === id
      plate.style.transform = `translateZ(${lift[plate.dataset.plate!] + (on ? 40 : 0)}px)`
      if (plate.dataset.plate !== 'adapters') {
        plate.style.background = on ? '#F2F2EE' : 'rgba(11,11,12,0.86)'
        plate.style.color = on ? '#0B0B0C' : '#F2F2EE'
      }
    }
    for (const tile of root.querySelectorAll<HTMLElement>('[data-tile]')) {
      tile.style.background =
        id === 'adapters' ? tile.style.getPropertyValue('--fw') : 'rgba(11,11,12,0.86)'
    }
  }
  for (const button of root.querySelectorAll<HTMLElement>('[data-layer]')) {
    const id = button.dataset.layer!
    button.addEventListener('click', () => pick(id))
    button.addEventListener('mouseenter', () => pick(id))
    button.addEventListener('focus', () => pick(id))
  }
  pick('adapters')

  return () => cleanups.forEach((cleanup) => cleanup())
}
