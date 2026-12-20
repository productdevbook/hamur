/** The home page, one per language (`copy.<lang>.ts`): a night in the bakery, then what is in the loaf. */
import { useData, useHead, useRouter } from '@hamur/adapter-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import sponsorsData from '../../../../scripts/ui/reports/sponsors.json'
import { DISCORD_URL, GITHUB_URL } from '../../../ui-showcase/src/layout'
import { CI_URL, NamespaceLogo, SERVER_URL } from '../components/DocsLayout'
import type { Copy } from './copy'
import { alternates, inLang, langOf } from './lang'
import { CRUMB_GROUPS, CRUST_LINKS, STATION_LINKS, type HomeLink } from './links'
import type { HomeData } from './load'
import { cutsPath, doughPath, LOAVES } from './loaf'
import { FROMS, promptFor, type Goal } from './prompt'
import { loafOf, sackOf, sceneOf, TIMES } from './scenes'
import { FootLogo, Lines, MORE, Rich, Shell, WRAP } from './Shell'
import { EARLY_SHIFT, startShift } from './shift'

const UI_COMMAND = 'npm i @hamur/ui-react'
const SERVER_COMMAND = 'bunx hamur init my-app --framework react'
const NPMX = 'https://npmx.dev'
const { sponsors, page: SPONSOR_PAGE } = sponsorsData as {
  sponsors: { login: string; name: string; image: string; url: string }[]
  page: string
}

export default function Home() {
  const { t, versions } = useData<HomeData>()
  useHead({
    title: t.title,
    titleTemplate: '%site.name %separator %s',
    meta: [{ name: 'description', content: t.description }],
    link: alternates('/'),
  })
  const { navigate } = useRouter()
  // Links from the showcase's first site (`/?framework=vue&component=dialog`) open the docs.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (window.location.pathname !== '/' || !params.has('component')) return
    void navigate(`/docs${window.location.search}`, { replace: true })
  }, [navigate])
  return (
    <Shell t={t} page="home" path="/" links={<TopLinks t={t} />} foot={<Foot t={t} />}>
      <Hero t={t} versions={versions} />
      <Shift t={t} />
      <Cut t={t} />
      <Label t={t} />
      <Two t={t} />
      <Shelf t={t} versions={versions} />
      <Fresh t={t} versions={versions} />
      <Move t={t} />
      <Sponsors t={t} />
      <Ask t={t} />
    </Shell>
  )
}

const LEAD = 'mt-7.5 max-w-165 text-[21px]/normal'
const BUTTON =
  'inline-flex flex-none items-center justify-center rounded-full border-2 border-transparent font-bold no-underline focus-visible:rounded-full'
const BIG = `${BUTTON} min-h-13.5 px-7 text-[19px]`
const SMALL = `${BUTTON} min-h-12 px-5.5 text-[17px]`
const TONES = { yellow: 'bg-butter text-navy', navy: 'bg-navy text-white' }
const TAG =
  "relative inline-flex min-h-11.5 items-center gap-2.5 bg-cream pr-4.5 pl-10 text-[17px] font-semibold text-navy no-underline [clip-path:polygon(16px_0,100%_0,100%_100%,16px_100%,0_70%,0_30%)] before:absolute before:left-[17px] before:size-2.5 before:rounded-full before:bg-navy before:content-[''] hover:bg-butter focus-visible:bg-butter focus-visible:-outline-offset-5 *:font-code *:text-lg *:font-normal"
const PAID = 'inline-flex min-h-11 items-center gap-2 no-underline hover:underline hover:decoration-2'

type Part = { t: Copy }
type Baked = Part & Pick<HomeData, 'versions'>

function Art({ body, label, className }: { body: string; label?: string; className?: string }) {
  return (
    <svg
      viewBox={label ? '0 0 520 560' : '0 0 1200 420'}
      className={className}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      dangerouslySetInnerHTML={{ __html: body }}
    />
  )
}

function Links({ t, links }: Part & { links: HomeLink[] }) {
  return links.map(([href, label]) => (
    <a key={href} href={href}>
      {t.links[label] ?? label}
    </a>
  ))
}

function TopLinks({ t }: Part) {
  return (
    <>
      <a href="/components">{t.foot.uiDocs}</a>
      <a href={SERVER_URL}>{t.foot.serverDocs}</a>
      <a href="#cut">{t.nav.inside}</a>
      <a href="#label">{t.nav.zero}</a>
      <a href={inLang(t.lang, '/changelog')}>{t.nav.changelog}</a>
      <a href={inLang(t.lang, '/blog')}>{t.nav.blog}</a>
      <a href={GITHUB_URL}>GitHub</a>
    </>
  )
}

function Hero({ t, versions }: Baked) {
  return (
    <div className={WRAP}>
      <div className="flex flex-wrap items-center gap-x-16 gap-y-10 pt-[clamp(24px,3vw,44px)] pb-[clamp(32px,3vw,44px)]">
        <div className="min-w-0 flex-[999_1_560px]">
          <h1
            className={`text-[clamp(58px,10.4vw,152px)]/[0.9] tracking-[-0.025em] ${['pt', 'ja'].includes(t.lang) ? 'sm:text-[clamp(48px,8vw,118px)]/[0.9]' : ''}`}
          >
            <Lines text={t.hero.title} />
          </h1>
          <p className="mt-[clamp(32px,3.6vw,52px)] max-w-150 text-[clamp(20px,1.7vw,24px)]/[1.45]">
            <Rich text={t.hero.lead} />
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#shift" className={`${BIG} ${TONES.yellow}`}>
              {t.hero.shift}
            </a>
            <a href="#move" className={`${BIG} border-white`}>
              {t.hero.move}
            </a>
          </div>
          <div className="mt-8.5 flex flex-wrap gap-x-5 gap-y-3">
            <a href={`${NPMX}/package/@hamur/ui-react`} className={TAG}>
              Hamur UI <b>{versions.ui.version}</b>
            </a>
            <a href={`${NPMX}/package/hamur`} className={TAG}>
              Hamur Server <b>{versions.server.version}</b>
            </a>
          </div>
        </div>
        <Art
          className="mx-auto h-auto max-w-130 min-w-0 flex-[1_1_380px]"
          label={t.hero.sack}
          body={sackOf(t.hero.packages, t.hero.dependencies)}
        />
      </div>
      <div className="mb-5.5 flex flex-wrap items-center gap-x-7 gap-y-2 border-t-2 border-[#35497a] pt-4 text-[15px] font-semibold">
        <a href="#sponsors" className={`${PAID} font-bold text-butter`}>
          {t.hero.paid}
        </a>
        <ul className="flex flex-[1_1_600px] flex-wrap justify-between gap-x-3.5 gap-y-1">
          {sponsors.map(({ login, name, image, url }) => (
            <li key={login}>
              <a href={url} className={PAID}>
                <img
                  src={image}
                  alt=""
                  width="30"
                  height="30"
                  className="rounded-full bg-white object-cover"
                />
                {name}
              </a>
            </li>
          ))}
          <li>
            <a href={CI_URL} className={PAID}>
              <NamespaceLogo width={116} />
            </a>
          </li>
        </ul>
      </div>
    </div>
  )
}

/** The wall behind a station: night, the oven, morning, the shop. */
const skyOf = (i: number) =>
  i === 5
    ? 'bg-[#8f2413] text-white [--tile:rgb(255_255_255/0.07)]'
    : i < 6
      ? `text-white [--tile:rgb(255_255_255/0.07)] ${i % 2 ? 'bg-dusk' : 'bg-navy'}`
      : `text-[#101b33] [--tile:rgb(20_33_61/0.09)] ${i === 11 ? 'bg-honey' : i % 2 ? 'bg-frost' : 'bg-[#9fd0ee]'}`

function Shift({ t }: Part) {
  const shift = useRef<HTMLDivElement>(null)
  useEffect(() => startShift(shift.current!), [])
  const [w, h, fill] = LOAVES[0]
  return (
    <div className="pan:h-[calc(100vh+11*clamp(420px,70vw,1100px))]" id="shift" ref={shift}>
      <div className="pan:sticky pan:top-0 pan:h-dvh pan:overflow-clip">
        <div className="pan:flex pan:h-full pan:w-[1200%] pan:will-change-transform" data-k="track" suppressHydrationWarning>
          {t.stations.map(([title, text], i) => (
            <section
              key={i}
              className={`bk-tiles relative overflow-clip pan:h-full pan:w-1/12 pan:will-change-transform ${skyOf(i)}`}
              data-st={i + 1}
              aria-labelledby={`st-${i + 1}`}>
              <div className="mx-auto grid max-w-360 items-end gap-x-16 gap-y-3 px-[clamp(20px,5vw,72px)] pt-16 pb-7 md:grid-cols-[1.15fr_1fr] pan:pt-[clamp(22px,5vh,64px)]">
                <div>
                  <p className="mb-2 flex items-center gap-3 text-[19px] font-bold md:mb-3.5">
                    <span
                      className={`rounded-2xl px-3.5 py-1 text-base ${i < 6 ? 'bg-white text-navy' : i < 11 ? 'bg-navy text-white' : 'bg-brick text-white'}`}
                    >{i === t.stations.length - 1 ? 'UI' : 'Server'}</span>
                    {TIMES[i]}
                  </p>
                  <h2 id={`st-${i + 1}`} className="text-[clamp(36px,5.4vw,80px)]/[0.98] tracking-[-0.015em]">{title}</h2>
                </div>
                <div>
                  <p className="text-[clamp(17px,1.45vw,21px)]/[1.45]">{text}</p>
                  <div className="mt-2 flex flex-wrap gap-x-3.5 text-base/7.5 font-semibold sm:gap-x-4.5 sm:text-[17px]/8.5">
                    <Links t={t} links={STATION_LINKS[i]} />
                  </div>
                </div>
              </div>
              <div className="relative h-(--h) pan:absolute pan:inset-x-0 pan:bottom-0">
                <Art className="bk-scene" body={sceneOf(i, t.scenes)} />
              </div>
              <div className="bk-belt absolute inset-x-0 bottom-0" />
              <Art className="bk-scene pan:hidden" body={loafOf(i)} />
            </section>
          ))}
        </div>
        <svg className="bk-scene pointer-events-none hidden pan:block" viewBox="0 0 1200 420" aria-hidden="true">
          <g data-k="loaf" transform="translate(600 360)">
            <path data-k="dough" d={doughPath(w, h)} fill={`#${fill}`} suppressHydrationWarning />
            <path
              data-k="cuts"
              d={cutsPath(w, h)}
              fill="none"
              stroke="#f7d79b"
              strokeWidth="11"
              strokeLinecap="round"
              opacity="0"
              suppressHydrationWarning
            />
          </g>
        </svg>
      </div>
      <script dangerouslySetInnerHTML={{ __html: EARLY_SHIFT }} />
    </div>
  )
}

const SECTION = 'py-[clamp(72px,9vw,128px)]'
const TITLE = 'text-[clamp(42px,6.6vw,96px)]/[0.98] tracking-[-0.02em]'

function Block({
  id,
  className,
  title,
  children,
}: {
  id: string
  className: string
  title: ReactNode
  children: ReactNode
}) {
  return (
    <section id={id} className={`${SECTION} ${className}`} aria-labelledby={`${id}-title`}>
      <div className={WRAP}>
        <h2 id={`${id}-title`} className={TITLE}>{title}</h2>
        {children}
      </div>
    </section>
  )
}

const LOAF_TITLE = 'text-center text-[clamp(32px,4vw,54px)]/none'

function Cut({ t }: Part) {
  return (
    <Block id="cut" className="bg-white text-navy" title={t.cut.title}>
      <p className={LEAD}>{t.cut.text}</p>
      <div className="mt-14 rounded-[clamp(90px,22vw,300px)_clamp(90px,22vw,300px)_56px_56px/clamp(80px,15vw,200px)_clamp(80px,15vw,200px)_56px_56px] bg-crust px-[clamp(14px,3vw,40px)] pt-[clamp(48px,6vw,84px)] pb-[clamp(14px,3vw,40px)] text-white">
        <div className="mx-auto max-w-170 px-3 text-center">
          <h3 className={LOAF_TITLE}>{t.cut.crust}</h3>
          <p className="mt-3.5 text-[19px]/[1.45]">{t.cut.crustText}</p>
          <div className="mt-2 mb-8.5 flex flex-wrap justify-center gap-x-6 text-lg/11 font-bold">
            <Links t={t} links={CRUST_LINKS} />
          </div>
        </div>
        <div className="rounded-[clamp(70px,18vw,250px)_clamp(70px,18vw,250px)_36px_36px/clamp(60px,11vw,150px)_clamp(60px,11vw,150px)_36px_36px] bg-cream px-[clamp(14px,3vw,44px)] pt-[clamp(44px,6vw,80px)] pb-[clamp(20px,3vw,44px)] text-[#2c1806]">
          <h3 className={LOAF_TITLE}>{t.cut.crumb}</h3>
          <div className="mt-10 grid grid-cols-[repeat(auto-fill,minmax(min(250px,100%),1fr))] gap-4">
            {CRUMB_GROUPS.map(([title, links]) => (
              <div
                key={title}
                className="rounded-[54px_70px_48px_64px] bg-[#f6dcab] px-7 pt-6.5 pb-7 nth-[3n]:rounded-[46px_62px_70px_50px] nth-[3n+2]:rounded-[70px_46px_66px_52px] even:bg-[#f1d196] [&>a]:block [&>a]:w-fit [&>a]:text-[17px]/[1.8] [&>a]:no-underline [&>a]:hover:underline [&>a]:hover:decoration-2"
              >
                <h4 className="mb-1.5 text-xl font-bold">{t.links[title] ?? title}</h4>
                <Links t={t} links={links} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </Block>
  )
}

function Label({ t }: Part) {
  return (
    <section id="label" className={`${SECTION} bg-brick`} aria-labelledby="label-title">
      <div className={`${WRAP} flex flex-wrap items-center gap-x-20 gap-y-14`}>
        <div className="flex-[1_1_min(440px,100%)]">
          <h2 id="label-title" className={TITLE}>
            <Lines text={t.label.title} />
          </h2>
          <p className={LEAD}>{t.label.text}</p>
          <a href={`${SERVER_URL}/module-list`} className={`${MORE} mt-3.5`}>
            {t.label.more}
          </a>
        </div>
        <div className="max-w-130 flex-[1_1_min(400px,100%)] border-4 border-navy bg-white px-6.5 pt-5.5 pb-6.5 text-navy">
          <table className="w-full border-collapse text-left text-xl font-semibold">
            <caption className="border-b-14 border-navy pb-3 text-left font-title text-[clamp(34px,4vw,46px)]/[1.05] font-black">
              Hamur Server
              <span className="mt-2 block font-body text-[19px]/normal font-medium">{t.label.bag}</span>
            </caption>
            <thead>
              <tr className="border-b-5 border-navy text-base *:py-2.5">
                <th scope="col">{t.label.package}</th>
                <th scope="col" className="text-right">{t.label.dependencies}</th>
              </tr>
            </thead>
            <tbody>
              {['hamur', t.label.adapters, t.label.modules, t.label.total].map((name) => (
                <tr key={name} className="group border-b border-navy *:py-3 last:border-0 last:*:pt-4 last:*:pb-0">
                  <th scope="row" className="font-semibold group-last:text-[26px] group-last:font-bold">
                    {name}
                  </th>
                  <td className="text-right group-last:font-title group-last:text-[72px]/[0.9] group-last:font-black">
                    0
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4.5 border-t-5 border-navy pt-3.5 text-[17px]/[1.45]">{t.label.serve}</p>
        </div>
      </div>
    </section>
  )
}

function CopyButton({ t, text, label, what, tone }: Part & { text: string; label: string; what?: string; tone: keyof typeof TONES }) {
  const [state, setState] = useState<'copied' | 'failed' | ''>('')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    const done = await navigator.clipboard.writeText(text).then(
      () => 'copied' as const,
      () => 'failed' as const,
    )
    setState(done)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setState(''), 2000)
  }
  return (
    <>
      <button type="button" className={`${SMALL} ${TONES[tone]}`} onClick={() => void copy()}>
        {state ? t[state] : label}
        {what && <span className="sr"> {what}</span>}
      </button>
      <span role="status" className="sr">
        {state && t[state]}
      </span>
    </>
  )
}

function Two({ t }: Part) {
  const halves = [
    ['Hamur UI', t.two.ui, UI_COMMAND, '/components', t.two.uiDocs, 'navy'],
    ['Hamur Server', t.two.server, SERVER_COMMAND, SERVER_URL, t.two.serverDocs, 'yellow'],
  ] as const
  return (
    <Block id="two" className="bg-honey text-navy" title={<Lines text={t.two.title} />}>
      <div className="mt-14 grid grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))] gap-6">
        {halves.map(([name, text, command, href, docs, tone]) => (
          <div
            key={name}
            className="flex min-w-0 flex-col gap-4.5 rounded-[36px] bg-white p-[clamp(26px,4vw,48px)] last:bg-navy last:text-white"
          >
            <h3 className="text-[clamp(36px,4vw,54px)]/none">{name}</h3>
            <p className="text-xl/normal">{text}</p>
            <div className="mt-auto flex flex-wrap items-center gap-x-4.5 gap-y-3 pt-3">
              <code className="flex-[1_1_240px] font-code text-[17px] wrap-anywhere">{command}</code>
              <CopyButton t={t} text={command} label={t.copy} what={`${name} ${t.two.command}`} tone={tone} />
            </div>
            <a href={href} className={MORE}>
              {docs}
            </a>
          </div>
        ))}
      </div>
    </Block>
  )
}

function Pick<T extends string>({
  title,
  options,
  value,
  onPick,
}: {
  title: string
  options: [T, string][]
  value: T
  onPick: (value: T) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3.5 text-[22px] font-bold">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className="min-h-12 rounded-full border-2 border-navy px-4.5 text-[17px] font-semibold hover:bg-white focus-visible:rounded-full aria-pressed:bg-navy aria-pressed:text-white focus-visible:outline-navy"
            aria-pressed={id === value}
            onClick={() => onPick(id)}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

const SHELVES = [
  [
    'ui',
    'Hamur UI',
    ['ui-react', 'ui-vue', 'ui-svelte', 'ui-solid', 'ui-angular', 'ui-web', 'ui-nuxt', 'ui-mcp'],
  ],
  [
    'server',
    'Hamur Server',
    ['hamur', 'create-hamur', 'adapter-react', 'adapter-vue', 'auth', 'db', 'mail', 'i18n'],
  ],
] as const
const UNSCOPED = ['hamur', 'create-hamur']

function Shelf({ t, versions }: Baked) {
  return (
    <Block id="shelf" className="bg-white text-navy" title={t.shelf.title}>
      <p className={LEAD}>{t.shelf.text}</p>
      {SHELVES.map(([kind, product, names]) => (
        <div key={kind} className="group mt-16" data-kind={kind}>
          <div className="mb-4 flex flex-wrap items-baseline gap-x-4.5 gap-y-1.5 text-lg">
            <h3 className="text-[clamp(28px,3vw,40px)]/[1.1]">{product}</h3>
            <p>{versions[kind].baked}</p>
          </div>
          <ul className="bk-plank grid grid-cols-[repeat(auto-fill,minmax(138px,1fr))] gap-x-4 px-[clamp(6px,1vw,16px)] pt-5">
            {names.map((name) => {
              const scoped = !UNSCOPED.includes(name)
              return (
                <li key={name} className="group/tag">
                  <a href={`${NPMX}/package/${scoped ? '@hamur/' : ''}${name}`} className="relative block origin-top pt-8.5 no-underline before:absolute before:top-0 before:left-1/2 before:h-13 before:w-0.5 before:bg-[#6f360d] before:content-[''] motion-safe:transition-transform motion-safe:duration-250 motion-safe:ease-out motion-safe:hover:rotate-4 motion-safe:group-even/tag:hover:-rotate-4">
                    <span className="relative flex flex-col items-center gap-1 bg-frost bg-[radial-gradient(circle_at_50%_19px,#fff_6px,transparent_7px)] px-2 pt-9.5 pb-4.5 [clip-path:polygon(24%_0,76%_0,100%_26px,100%_100%,0_100%,0_26px)] group-data-[kind=server]:bg-honey">
                      <small className="text-sm">{scoped ? '@hamur' : 'npm'}</small>
                      <strong className="text-[17px]/[1.15]">{name}</strong>
                      <b className="mt-1.5 font-title text-[27px]/none font-black">{versions[kind].version}</b>
                    </span>
                  </a>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      <a href={`${NPMX}/org/hamur`} className={`${MORE} mt-8`}>
        {t.shelf.all}
      </a>
    </Block>
  )
}

function Fresh({ t, versions }: Baked) {
  return (
    <Block id="fresh" className="bg-dusk" title={t.fresh.title}>
      <p className={LEAD}>{t.fresh.text}</p>
      <div className="mt-15 grid grid-cols-[repeat(auto-fit,minmax(min(440px,100%),1fr))] items-start gap-x-[clamp(24px,4vw,64px)] gap-y-10">
        {SHELVES.map(([kind, product]) => (
          <div key={kind} className="bk-torn bg-white px-[clamp(22px,3vw,40px)] pt-8.5 pb-11.5 text-navy">
            <header className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 pb-4.5 text-[17px]/11 font-bold">
              <h3 className="text-3xl/[1.1]">{product}</h3>
              <a href={`${inLang(t.lang, '/changelog')}#${kind}`}>{t.fresh[kind]}</a>
            </header>
            {versions[kind].fresh.map((release, i) => (
              <article key={release.version} className="border-t-2 border-dashed border-rule py-5.5 nth-2:border-navy">
                <div className="flex items-center gap-3">
                  <h4 className="font-title text-[34px]/none font-black">{release.version}</h4>
                  {i === 0 && <span className="rounded-[14px] bg-brick px-3 py-1 text-[15px] font-bold text-white">{t.fresh.latest}</span>}
                  <time dateTime={release.date} className="ml-auto font-code text-[17px]">{release.shown}</time>
                </div>
                {release.lines.map((html) => (
                  <p
                    key={html}
                    className="mt-2 text-lg/[1.45]"
                    lang={release.english ? 'en' : undefined}
                    dangerouslySetInnerHTML={{ __html: html }}
                  />
                ))}
              </article>
            ))}
          </div>
        ))}
      </div>
    </Block>
  )
}

function Move({ t }: Part) {
  const [from, setFrom] = useState(FROMS[0].name)
  const [goal, setGoal] = useState<Goal>('check')
  const prompt = promptFor(
    goal,
    FROMS.find((f) => f.name === from),
    t.lang === 'en' ? undefined : `Write hamur-gaps.md and your answers to me in ${langOf(t.lang).english}.`,
  )
  return (
    <Block id="move" className="bg-frost text-navy" title={t.move.title}>
      <p className={LEAD}>{t.move.text}</p>
      <div className="mt-13 flex flex-wrap items-start gap-x-14 gap-y-10">
        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-9">
          <Pick
            title={t.move.from}
            options={[...FROMS.map((f): [string, string] => [f.name, f.name]), ['', t.move.other]]}
            value={from}
            onPick={setFrom}
          />
          <Pick<Goal>
            title={t.move.goal}
            options={[
              ['check', t.move.check],
              ['move', t.move.move],
            ]}
            value={goal}
            onPick={setGoal}
          />
        </div>
        <div className="min-w-0 flex-[999_1_560px] rounded-[14px] bg-white p-[clamp(20px,3vw,34px)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-body text-[26px] font-bold">{t.move.prompt}</h3>
            <CopyButton t={t} text={prompt} label={t.move.copyPrompt} tone="navy" />
          </div>
          <pre lang="en" className="mt-5 font-code text-base/[1.55] wrap-anywhere whitespace-pre-wrap">{prompt}</pre>
        </div>
      </div>
    </Block>
  )
}

const SACK = 'M22 226L14 74Q20 54 38 50H162Q180 54 186 74L178 226Q100 232 22 226Z'
const SACK_LINK = 'group relative block text-center no-underline'
const SACK_NAME =
  'absolute inset-x-[14%] top-[34%] bottom-[8%] flex flex-col items-center justify-center gap-3 text-[17px]/[1.2] font-bold group-hover:underline group-hover:decoration-2'

function Sponsors({ t }: Part) {
  return (
    <section id="sponsors" className={`${SECTION} bg-flour text-navy`} aria-labelledby="sponsors-title">
      <div className={WRAP}>
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-7">
          <div>
            <h2 id="sponsors-title" className={TITLE}>{t.sponsors.title}</h2>
            <p className={LEAD}>{t.sponsors.text}</p>
          </div>
          <a href={SPONSOR_PAGE} className={`${BIG} bg-brick text-white`}>
            {t.sponsors.join}
          </a>
        </div>
        <ul className="bk-sacks mt-16 grid grid-cols-[repeat(auto-fit,minmax(168px,1fr))] *:px-2.5 *:pb-8.5">
          {sponsors.map(({ login, name, image, url }) => (
            <li key={login}>
              <a href={url} className={SACK_LINK}>
                <svg className="block h-auto w-full" viewBox="0 0 200 230" aria-hidden="true">
                  <path d={SACK} fill="#ffffff" />
                  <path d="M36 52Q100 68 164 52L170 16Q100 34 30 16Z" fill="#e2d2ae" />
                  <path
                    d="M36 51Q100 66 164 51"
                    fill="none"
                    stroke="#b8321a"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                </svg>
                <span className={SACK_NAME}>
                  <img
                    src={image}
                    alt=""
                    width="72"
                    height="72"
                    loading="lazy"
                    className="rounded-full bg-white object-cover"
                  />
                  <b>{name}</b>
                </span>
              </a>
            </li>
          ))}
          <li>
            <a href={SPONSOR_PAGE} className={SACK_LINK}>
              <svg
                className="block h-auto w-full"
                viewBox="0 0 200 230"
                fill="none"
                stroke="#8a4614"
                strokeWidth="4"
                strokeDasharray="11 9"
                aria-hidden="true"
              >
                <path d={SACK} />
                <path d="M44 50L34 16Q100 34 166 16L156 50" />
              </svg>
              <span className={SACK_NAME}>
                <b>{t.sponsors.you}</b>
              </span>
            </a>
          </li>
        </ul>
        <a href={CI_URL} className="mt-10 flex flex-wrap items-center gap-x-12 gap-y-5 rounded-[36px] bg-navy px-[clamp(24px,4vw,48px)] py-[clamp(26px,3vw,40px)] text-white no-underline">
          <NamespaceLogo width={250} />
          <span className="flex-[1_1_320px] text-xl/[1.45]">
            <Rich text={t.sponsors.ci} />
          </span>
        </a>
      </div>
    </section>
  )
}

function Ask({ t }: Part) {
  return (
    <Block id="ask" className="pb-0" title={t.ask.title}>
      <dl className="mt-12 grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-x-12 gap-y-10">
        {t.ask.list.map(([question, answer]) => (
          <div key={question}>
            <dt className="text-[23px] font-bold tracking-[-0.02em]">{question}</dt>
            <dd className="mt-2.5 text-lg/normal text-[#d5deee]">{answer}</dd>
          </div>
        ))}
      </dl>
    </Block>
  )
}

function Foot({ t }: Part) {
  const columns: [string, HomeLink[]][] = [
    [
      t.foot.docs,
      [
        ['/components', 'UI'],
        [SERVER_URL, 'Server'],
        ['https://showcase.hamur.dev', 'Showcase'],
      ],
    ],
    [
      t.foot.community,
      [
        [GITHUB_URL, 'GitHub'],
        [DISCORD_URL, 'Discord'],
        ['https://x.com/productdevbook', 'X'],
        ['https://bsky.app/profile/productdevbook.com', 'Bluesky'],
      ],
    ],
    [
      t.foot.news,
      [
        [inLang(t.lang, '/blog'), t.nav.blog],
        [inLang(t.lang, '/changelog'), t.nav.changelog],
        [`${NPMX}/org/hamur`, t.foot.npmx],
        ['#sponsors', t.foot.sponsors],
      ],
    ],
  ]
  return (
    <footer className="pt-20 pb-12">
      <div className={WRAP}>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-x-12 gap-y-8 border-t border-frost pt-7 text-[17px]/[1.9] text-frost">
          {columns.map(([title, links]) => (
            <div key={title}>
              <h2 className="font-body text-[17px]/[1.9] font-bold text-white">{title}</h2>
              <ul>
                {links.map(([href, label]) => (
                  <li key={href}>
                    <a href={href}>{label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-3 text-[17px]">
          <FootLogo />
          <a href="/privacy">{t.foot.privacy}</a>
          <a href="/brand">{t.foot.brand}</a>
        </div>
      </div>
    </footer>
  )
}
