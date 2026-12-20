/** What the bakery's pages share: the header with the languages, the foot, and the winter over them. */
import { useHead } from '@hamur/adapter-react'
import { Menu } from '@hamur/ui-react/menu'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DISCORD_URL, GITHUB_URL } from '../../../ui-showcase/src/layout'
import { SERVER_URL } from '../components/DocsLayout'
import { useInAppLinks } from '../components/links'
import { MARK } from '../lib/brand'
import type { Chrome } from './copy'
import { inLang, langOf, LANGS } from './lang'
import { isWinter, keepSnow, snowWanted, startWinter } from './winter'
import './bakery.css'

export type PageId = 'home' | 'changelog' | 'blog'

/** Snow falls between a section's background and what is in it. */
export const WRAP = 'relative z-2 mx-auto max-w-360 px-[clamp(20px,5vw,72px)]'
export const MORE = 'inline-flex min-h-12 items-center self-start text-lg font-bold'
const LOGO = 'flex min-h-11 items-center gap-3 font-code tracking-[-0.03em] no-underline'

export function Shell({
  t,
  page,
  path,
  links,
  foot,
  children,
}: {
  t: Chrome
  page: PageId
  /** The page's address without its language. */
  path: string
  /** The header's links; the ones between the pages when left out. */
  links?: ReactNode
  foot?: ReactNode
  children: ReactNode
}) {
  const inApp = useInAppLinks()
  const { back, front, snow, setSnow } = useWinter()
  const lang = langOf(t.lang)
  useHead({
    htmlAttrs: { lang: lang.tag },
    meta: [{ property: 'og:locale', content: lang.locale }],
  })
  return (
    <div className="bk" data-page={page} onClick={inApp}>
      <a href="#main" className="ds-skip">
        {t.skip}
      </a>
      <header className={`${WRAP} z-3 flex items-center gap-x-7 gap-y-1 py-5 max-lg:flex-wrap max-lg:gap-x-1`}>
        <a href={inLang(t.lang, '/')} className={`${LOGO} text-[28px] max-[389px]:gap-2 max-[389px]:text-2xl`} aria-label={t.home}>
          <Mark width={38} />
          <span aria-hidden="true">hamur</span>
        </a>
        {snow !== null && <SnowButton label={t.nav.snow} snow={snow} onChange={setSnow} />}
        <nav
          aria-label={t.nav.label}
          className="flex flex-1 flex-wrap justify-end gap-x-[clamp(16px,1.8vw,26px)] text-[17px] font-semibold max-lg:order-2 max-lg:basis-full max-lg:justify-start *:inline-flex *:min-h-11 *:items-center *:no-underline *:hover:underline *:hover:decoration-3 *:aria-[current]:underline *:aria-[current]:decoration-[#d9993f] *:aria-[current]:decoration-3 *:aria-[current]:underline-offset-8 in-data-[page=changelog]:*:aria-[current]:decoration-brick"
        >
          {links ?? <PageLinks t={t} page={page} />}
        </nav>
        <Languages t={t} path={path} />
      </header>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      {foot ?? <Foot t={t} />}
      <canvas ref={back} className="pointer-events-none fixed inset-0 z-1 size-full calm:hidden print:hidden" aria-hidden="true" />
      <canvas ref={front} className="pointer-events-none fixed inset-0 z-20 size-full calm:hidden print:hidden" aria-hidden="true" />
    </div>
  )
}

function PageLinks({ t, page }: { t: Chrome; page: PageId }) {
  const at = (id: PageId) => (page === id ? 'page' : undefined)
  return (
    <>
      <a href={inLang(t.lang, '/')}>{t.nav.bakery}</a>
      <a href="/components">UI</a>
      <a href={SERVER_URL}>Server</a>
      <a href={inLang(t.lang, '/changelog')} aria-current={at('changelog')}>
        {t.nav.changelog}
      </a>
      <a href={inLang(t.lang, '/blog')} aria-current={at('blog')}>
        {t.nav.blog}
      </a>
      <a href={GITHUB_URL}>GitHub</a>
    </>
  )
}

export function Mark({ width }: { width: number }) {
  return (
    <svg
      width={width}
      height={Math.round((width * MARK.height) / MARK.width)}
      viewBox={`0 0 ${MARK.width} ${MARK.height}`}
      aria-hidden="true"
    >
      <path d={MARK.body} className="fill-(--mark) stroke-(--mark-line,currentColor)" strokeWidth={MARK.bodyStroke} strokeLinejoin="round" />
      <path d={MARK.fold} className="fill-none stroke-(--mark-fold,currentColor)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

/** A title of the copy: `\n` is a line break. */
export function Lines({ text }: { text: string }) {
  return text.split('\n').map((line, i) => (
    <span key={i}>
      {i > 0 && <br />}
      {line}
    </span>
  ))
}

/** A text of the copy: `**` makes its inside strong. */
export function Rich({ text }: { text: string }) {
  return text.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))
}

function Languages({ t, path }: { t: Chrome; path: string }) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        data-k="languages"
        className="flex min-h-11 flex-none items-center gap-2 rounded-full border-2 border-current px-3.5 text-base font-bold whitespace-nowrap focus-visible:rounded-full max-lg:order-1 max-lg:ml-auto max-[389px]:px-3"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="8" />
          <path d="M2 10H18M10 2C13 5 13 15 10 18C7 15 7 5 10 2Z" />
        </svg>
        <span className="sr">{t.nav.language}: </span>
        {langOf(t.lang).name}
        <svg
          width="12"
          height="8"
          viewBox="0 0 12 8"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M1.5 1.5L6 6L10.5 1.5" />
        </svg>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="bk" style={{ zIndex: 60 }} align="end" sideOffset={8} collisionPadding={12}>
          <Menu.Popup className="box-border grid w-[310px] max-w-(--available-width) grid-flow-col grid-rows-5 gap-1 rounded-3xl bg-white p-2.5 font-body text-navy shadow-[0_0_0_2px_#14213d,0_18px_40px_rgb(7_13_29/0.28)] outline-none">
            {LANGS.map(({ code, tag, name }) => (
              <Menu.LinkItem
                key={code}
                href={inLang(code, path)}
                lang={tag}
                hrefLang={tag}
                closeOnClick
                aria-current={code === t.lang ? 'true' : undefined}
                className="flex min-h-11 items-center rounded-[14px] px-3.5 text-[17px] font-semibold text-inherit no-underline outline-none data-highlighted:bg-[#e6f1f9] aria-[current]:bg-navy aria-[current]:text-white aria-[current]:data-highlighted:bg-dusk"
              >
                {name}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

/** The logo at the end of a page. */
export function FootLogo() {
  return (
    <span className={`${LOGO} mr-auto text-[22px]`} aria-hidden="true">
      <Mark width={34} />
      hamur
    </span>
  )
}

function Foot({ t }: { t: Chrome }) {
  return (
    <footer
      className={`${WRAP} flex flex-wrap items-center gap-x-8 gap-y-2.5 pt-8 pb-10 text-[17px]/11 in-data-[page=blog]:before:absolute in-data-[page=blog]:before:inset-x-0 in-data-[page=blog]:before:top-0 in-data-[page=blog]:before:h-px in-data-[page=blog]:before:bg-[var(--line)]`}
    >
      <FootLogo />
      <a href="/components">{t.foot.uiDocs}</a>
      <a href={SERVER_URL}>{t.foot.serverDocs}</a>
      <a href={inLang(t.lang, '/changelog')}>{t.nav.changelog}</a>
      <a href="/blog/rss.xml">RSS</a>
      <a href={DISCORD_URL}>Discord</a>
    </footer>
  )
}

/** Whether it snows (`null` out of winter), and the canvases under and over the page's text. */
function useWinter() {
  const back = useRef<HTMLCanvasElement>(null)
  const front = useRef<HTMLCanvasElement>(null)
  const winter = useRef<ReturnType<typeof startWinter>>(undefined)
  const [snow, setSnow] = useState<boolean | null>(null)
  useEffect(() => {
    winter.current = startWinter(back.current!, front.current!)
    if (isWinter()) setSnow(snowWanted())
    return () => winter.current!.stop()
  }, [])
  useEffect(() => {
    if (snow !== null) winter.current!.snow(snow)
  }, [snow])
  return { back, front, snow, setSnow }
}

function SnowButton({
  label,
  snow,
  onChange,
}: {
  label: string
  snow: boolean
  onChange: (snow: boolean) => void
}) {
  return (
    <button
      type="button"
      data-k="snow"
      className="-ml-4 grid size-11 flex-none place-items-center rounded-full opacity-50 hover:opacity-100 focus-visible:rounded-full focus-visible:opacity-100 aria-pressed:opacity-100 max-lg:ml-0 calm:hidden print:hidden"
      aria-label={label}
      aria-pressed={snow}
      onClick={() => {
        keepSnow(!snow)
        onChange(!snow)
      }}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 2V22M3.3 7L20.7 17M20.7 7L3.3 17M9 3.5L12 6L15 3.5M9 20.5L12 18L15 20.5M3 10.6L6.8 9L6.3 5M21 13.4L17.2 15L17.7 19M21 10.6L17.2 9L17.7 5M3 13.4L6.8 15L6.3 19" />
      </svg>
    </button>
  )
}
