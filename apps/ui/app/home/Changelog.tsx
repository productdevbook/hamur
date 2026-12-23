/** The changelog of both products as a till roll, the newest release on top. */
import { useHead } from '@hamur/adapter-react'
import { useEffect, useState } from 'react'
import type { ChangelogData } from '../../server/home'
import type { Receipt, ReceiptLine } from './receipts'
import { Page, WRAP } from './parts'

const KINDS = ['all', 'ui', 'server'] as const
type Kind = (typeof KINDS)[number]
const BADGE = 'rounded-[15px] px-3.5 py-1 text-[15px]'

export default function Changelog({ t, older, receipts }: ChangelogData) {
  const words = t.changelog
  useHead({ title: words.title, meta: [{ name: 'description', content: words.text }] })
  const [kind, setKind] = useState<Kind>('all')
  useEffect(() => {
    const asked = KINDS.find((id) => `#${id}` === window.location.hash)
    if (asked) setKind(asked)
    // The addresses of releases when the page had UI's only.
    const old = window.location.hash.match(/^#v(\d.*)/)
    if (old) window.location.replace(`#ui-${old[1]}`)
  }, [])
  const english = words.english ? 'en' : undefined
  return (
    <Page t={t} page="changelog" path="/changelog">
      <div
        className={`${WRAP} grid justify-between gap-x-[clamp(32px,5vw,88px)] gap-y-10 pt-[clamp(28px,4vw,60px)] pb-20 lg:grid-cols-[minmax(280px,400px)_minmax(0,760px)]`}
      >
        <div className="self-start lg:sticky lg:top-[calc(var(--head)+36px)]">
          <h1 className="text-[clamp(46px,5.4vw,78px)]/[0.98] wrap-anywhere">{words.title}</h1>
          <p className="mt-5.5 text-xl/normal">{words.text}</p>
          {words.english && <p className="mt-5.5 text-xl/normal">{words.english}</p>}
          <div
            className="mt-7.5 flex flex-wrap gap-2"
            data-k="pick"
            role="group"
            aria-label={words.show}
          >
            {KINDS.map((id) => (
              <button
                key={id}
                type="button"
                className="min-h-11.5 rounded-full border-2 border-navy px-5.5 text-[17px] font-bold focus-visible:rounded-full aria-pressed:bg-navy aria-pressed:text-white focus-visible:outline-navy"
                aria-pressed={id === kind}
                onClick={() => setKind(id)}
              >
                {id === 'all' ? words.all : id === 'ui' ? 'UI' : 'Server'}
              </button>
            ))}
          </div>
          <p className="mt-8.5 text-[17px] font-semibold">{words.update}</p>
          <code className="mt-2 block rounded-2xl bg-navy px-4.5 py-3.5 font-code text-base/normal text-white">
            bunx hamur upgrade
          </code>
        </div>
        <div className="min-w-0">
          <div
            className="relative z-1 -mx-2 h-8.5 rounded-full bg-navy p-3.5 before:block before:h-1.75 before:rounded-full before:bg-[#070d1d] before:content-[''] lg:-mx-4.5"
            aria-hidden="true"
          />
          <div className="bk-torn -mt-3.75 bg-white px-[clamp(20px,4vw,52px)] pt-11.5 pb-10">
            {receipts.map((receipt) => (
              <Release
                key={receipt.id}
                t={t}
                receipt={receipt}
                english={english}
                hidden={kind !== 'all' && receipt.kind.toLowerCase() !== kind}
              />
            ))}
            <p className="mt-7.5 text-center text-[17px]/normal">
              <span dangerouslySetInnerHTML={{ __html: older }} />
              <br />
              {words.bye}
            </p>
          </div>
        </div>
      </div>
    </Page>
  )
}

function Release({
  t,
  receipt,
  english,
  hidden,
}: {
  t: ChangelogData['t']
  receipt: Receipt & { shown: string }
  english?: string
  hidden: boolean
}) {
  return (
    <article
      id={receipt.id}
      data-release
      className="scroll-mt-5 border-b-2 border-dashed border-navy pt-8.5 pb-7.5 [&_:is(li,p)_code]:rounded-md [&_:is(li,p)_code]:bg-[#e6f1f9] [&_:is(li,p)_code]:px-1.5 [&_:is(li,p)_code]:py-px [&_:is(li,p)_code]:font-code [&_:is(li,p)_code]:text-[0.88em]"
      hidden={hidden}
      aria-labelledby={`${receipt.id}-title`}
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id={`${receipt.id}-title`} className="text-[38px]/none sm:text-[46px]/none">
          <a className="no-underline hover:underline hover:decoration-4" href={`#${receipt.id}`}>
            <span className="sr">Hamur {receipt.kind} </span>
            {receipt.version}
          </a>
        </h2>
        <b className={`${BADGE} ${receipt.kind === 'UI' ? 'bg-frost' : 'bg-navy text-white'}`}>
          {receipt.kind}
        </b>
        {receipt.latest && <b className={`${BADGE} bg-brick text-white`}>{t.latest}</b>}
        <time dateTime={receipt.date} className="ml-auto font-code text-[17px]">
          {receipt.shown}
        </time>
      </header>
      {receipt.summary.map((html) => (
        <p
          key={html}
          className="mt-4 text-xl/[1.45] font-semibold"
          lang={english}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ))}
      {receipt.groups.map(({ title, folded, lines }) => {
        const name = t.changelog.groups[title] ?? title
        return folded ? (
          <details key={title} className="group mt-2.5">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 text-[17px] font-bold before:grid before:size-6.5 before:place-items-center before:rounded-full before:bg-honey before:text-xl/none before:font-black before:content-['+'] group-open:before:content-['−'] [&::-webkit-details-marker]:hidden">
              {name} ({lines.length})
            </summary>
            <LineList t={t} lines={lines} english={english} />
          </details>
        ) : (
          <section key={title}>
            <h3
              className={`mt-6 font-body text-[17px] font-bold ${title === 'Breaking Changes' ? 'text-[#a32a14]' : ''}`}
            >
              {name}
            </h3>
            <LineList t={t} lines={lines} english={english} />
          </section>
        )
      })}
      <p className="mt-4 flex justify-between gap-5 border-t border-rule pt-3.5 font-code text-lg">
        <span>{t.changelog.total}</span>
        <span>{receipt.total}</span>
      </p>
    </article>
  )
}

function LineList({
  t,
  lines,
  english,
}: {
  t: ChangelogData['t']
  lines: ReceiptLine[]
  english?: string
}) {
  return (
    <ul className="mt-1.5">
      {lines.map(({ html, ref, mark }) => (
        <li
          key={html}
          className="flex items-baseline justify-between gap-3.5 py-2 text-[17px]/normal sm:gap-6"
        >
          <span
            className="min-w-0 wrap-anywhere"
            lang={english}
            dangerouslySetInnerHTML={{ __html: html }}
          />
          {ref ? (
            <a className="flex-none font-code text-base" href={ref.url}>
              {ref.label}
            </a>
          ) : (
            mark && (
              <em className="flex-none font-code text-base not-italic">
                {t.changelog.marks[mark]}
              </em>
            )
          )}
        </li>
      ))}
    </ul>
  )
}
