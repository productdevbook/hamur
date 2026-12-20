/** What the bakery's pages share: the header with the languages, the foot, and the winter over them. */
import { useHead } from '@hamur/adapter-react'
import { Menu } from '@hamur/ui-react/menu'
import { Popover } from '@hamur/ui-react/popover'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DISCORD_URL, GITHUB_URL } from '../../../ui-showcase/src/layout'
import { SERVER_URL } from '../components/DocsLayout'
import { useInAppLinks } from '../components/links'
import { MARK } from '../lib/brand'
import type { Chrome } from './copy'
import { inLang, langOf, LANGS } from './lang'
import { isWinter, keepSnow, snowWanted, startWinter } from './winter'
import './bakery.css'

export type PageId = 'home' | 'changelog' | 'benchmarks' | 'blog'

/** Snow falls between a section's background and what is in it. */
export const WRAP = 'relative z-2 mx-auto max-w-360 px-[clamp(20px,5vw,72px)]'
export const MORE = 'inline-flex min-h-12 items-center self-start text-lg font-bold'
const ICON =
  'grid size-11.5 flex-none place-items-center rounded-full hover:bg-(--bar-hover,#e6f1f9) focus-visible:rounded-full'
const LOGO = 'flex min-h-11 items-center gap-3 font-code tracking-[-0.03em] no-underline'

export function Shell({
  t,
  page,
  path,
  foot,
  children,
}: {
  t: Chrome
  page: PageId
  /** The page's address without its language. */
  path: string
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
      <div className={`${WRAP} z-3 pt-3 sm:pt-5`}>
        <header className="flex min-h-15 items-center gap-1 rounded-full bg-(--bar,#ffffff) p-1.5 pl-4.5 text-(--bar-ink,#14213d) sm:min-h-17 sm:pr-2.5 sm:pl-6">
          <a
            href={inLang(t.lang, '/')}
            className={`${LOGO} mr-auto text-2xl [--mark-fold:#14213d] [--mark-line:currentColor] [--mark:#ffd166] focus-visible:rounded-full sm:text-[27px]`}
            aria-label={t.home}
          >
            <Mark width={34} />
            <span aria-hidden="true">hamur</span>
          </a>
          <nav
            aria-label={t.nav.label}
            className="hidden items-center gap-1 text-[17px] font-semibold whitespace-nowrap min-[1200px]:flex *:inline-flex *:min-h-12 *:items-center *:gap-2.25 *:rounded-full *:px-3.25 *:no-underline *:hover:bg-(--bar-hover,#e6f1f9) *:focus-visible:rounded-full *:aria-[current]:bg-(--bar-ink,#14213d) *:aria-[current]:text-(--bar,#ffffff) *:data-doc:bg-(--bar-doc,#cfe6f5) *:data-doc:pr-4.5 *:data-doc:hover:bg-butter *:data-doc:hover:text-navy"
          >
            <Docs t={t} size={20} />
            <Pages t={t} page={page} />
          </nav>
          {snow !== null && <SnowButton label={t.nav.snow} snow={snow} onChange={setSnow} />}
          <a href={GITHUB_URL} className={`${ICON} max-sm:hidden`} aria-label="GitHub">
            <GitHub />
          </a>
          <Languages t={t} path={path} />
          <PhoneMenu t={t} page={page} />
        </header>
      </div>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      {foot ?? <Foot t={t} />}
      <canvas ref={back} className="pointer-events-none fixed inset-0 z-1 size-full calm:hidden print:hidden" aria-hidden="true" />
      <canvas ref={front} className="pointer-events-none fixed inset-0 z-20 size-full calm:hidden print:hidden" aria-hidden="true" />
    </div>
  )
}

/** The two docs, the first links of the header. */
function Docs({ t, size }: { t: Chrome; size: number }) {
  return (
    <>
      <a href="/components" data-doc>
        <svg width={size * 1.3} height={size} viewBox="0 0 26 20" aria-hidden="true">
          <path d="M2 18C-1 9 5 2 13 2S27 9 24 18Z" fill="#c9772a" />
          <path
            d="M8 7q3 1.5 3 5M13 5.5q3 1.5 3 5M18 7q3 1.5 3 5"
            fill="none"
            stroke="#f7d79b"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        {t.foot.uiDocs}
      </a>
      <a href={SERVER_URL} data-doc>
        <svg width={size * 1.2} height={size} viewBox="0 0 24 20" aria-hidden="true">
          <path d="M1 19V11Q1 1 12 1T23 11V19Z" fill="#b8321a" />
          <path d="M5 19V12Q5.5 5 12 5T19 12V19Z" fill="#2a0a04" />
          <path d="M8 19V14Q8.5 9 12 9T16 14V19Z" fill="#ff9a2e" />
        </svg>
        {t.foot.serverDocs}
      </a>
    </>
  )
}

function Pages({ t, page }: { t: Chrome; page: PageId }) {
  return (['changelog', 'benchmarks', 'blog'] as const).map((id) => (
    <a key={id} href={inLang(t.lang, `/${id}`)} aria-current={page === id ? 'page' : undefined}>
      {t.nav[id]}
    </a>
  ))
}

function GitHub() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  )
}

/** The header's links where they do not fit in it. */
function PhoneMenu({ t, page }: { t: Chrome; page: PageId }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        data-k="menu"
        aria-label={t.nav.menu}
        className="grid size-12 flex-none place-items-center rounded-full bg-(--bar-ink,#14213d) text-(--bar,#ffffff) focus-visible:rounded-full min-[1200px]:hidden"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 22 22"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d={open ? 'M5 5L17 17M17 5L5 17' : 'M3 7H19M3 15H19'} />
        </svg>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="bk" style={{ zIndex: 60 }} align="end" sideOffset={14} collisionPadding={12}>
          <Popover.Popup
            aria-label={t.nav.menu}
            className="box-border w-100 max-w-(--available-width) rounded-[30px] bg-white p-3 text-navy shadow-[0_0_0_2px_#14213d,0_18px_40px_rgb(7_13_29/0.28)] outline-none"
          >
            <nav
              aria-label={t.nav.label}
              className="grid grid-cols-2 gap-2 text-[19px] font-semibold *:flex *:min-h-13 *:items-center *:gap-3.5 *:rounded-[20px] *:px-4.5 *:no-underline *:not-data-doc:col-span-2 *:hover:bg-[#e6f1f9] *:aria-[current]:bg-navy *:aria-[current]:text-white *:data-doc:min-h-28 *:data-doc:flex-col *:data-doc:items-start *:data-doc:justify-center *:data-doc:bg-frost *:data-doc:hover:bg-butter"
              onClick={() => setOpen(false)}
            >
              <Docs t={t} size={34} />
              <Pages t={t} page={page} />
              <a href={GITHUB_URL}>
                <GitHub />
                GitHub
              </a>
            </nav>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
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
        className="flex min-h-11.5 flex-none items-center gap-1.75 rounded-full px-3 text-base font-bold whitespace-nowrap hover:bg-(--bar-hover,#e6f1f9) focus-visible:rounded-full"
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
        <span className="sr">{langOf(t.lang).name} </span>
        {t.lang.toUpperCase()}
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
      className={`${ICON} opacity-60 hover:opacity-100 focus-visible:opacity-100 aria-pressed:opacity-100 max-[359px]:hidden calm:hidden print:hidden`}
      aria-label={label}
      aria-pressed={snow}
      onClick={() => {
        keepSnow(!snow)
        onChange(!snow)
      }}
    >
      <svg
        width="22"
        height="22"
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
