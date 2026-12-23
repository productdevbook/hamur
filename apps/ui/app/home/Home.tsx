/** The home page, one per language (`copy.<lang>.ts`): the keys of a live part, then what is under them. */
import { useHead, useRouter } from '@hamur/adapter-react'
import { useEffect, type ReactNode } from 'react'
import sponsorsData from '../../../../scripts/ui/reports/sponsors.json'
import type { HomeData } from '../../server/home'
import { useFrameworkParam } from '../components/links'
import { NamespaceLogo } from '../components/NamespaceLogo'
import { Shell } from '../components/Shell'
import { pages } from '../lib/pages'
import { CI_URL } from '../lib/urls'
import { Caps } from './Caps'
import { Dressed } from './Dressed'
import { Finder } from './Finder'
import { FRAMEWORKS } from './frameworks'
import { Fresh } from './Fresh'
import { Hero } from './Hero'
import { alternates } from './lang'
import { Lanes } from './Lanes'
import { Lines, Rich } from './text'
import { Server } from './Server'
import '../lib/home-page.css'

const { sponsors, page: SPONSOR_PAGE } = sponsorsData as {
  sponsors: { login: string; name: string; image: string; url: string }[]
  page: string
}

export default function Home({
  t,
  styles,
  demos,
  counts,
  slider,
  code,
  proof,
  styled,
  releases,
}: HomeData) {
  useHead({
    title: t.title,
    titleTemplate: '%site.name %separator %s',
    meta: [{ name: 'description', content: t.description }],
    link: [...alternates('/'), ...(styles ? [{ rel: 'stylesheet', href: styles }] : [])],
  })
  const { navigate } = useRouter()
  // Links from the showcase's first site (`/?framework=vue&component=dialog`) open the docs.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (window.location.pathname !== '/' || !params.has('component')) return
    void navigate(`/docs${window.location.search}`, { replace: true })
  }, [navigate])
  const framework = useFrameworkParam()
  const [fw, setFramework] = framework
  return (
    <Shell area="home" framework={framework} t={t} path="/">
      <div className="hm">
        <Hero t={t} total={pages.length} demos={demos} counts={counts} fw={fw} />

        <Block id="lanes">
          <div className="hm-head">
            <h2>
              <Lines text={t.lanes.title} />
            </h2>
            <p className="hm-lead">{t.lanes.lead}</p>
          </div>
          <Lanes t={t} fw={fw} onFramework={setFramework} slider={slider} code={code} />
          <div className="hm-proof">
            <p>
              <Rich text={proof.title} />
            </p>
            <p>{proof.run}</p>
            <dl>
              {proof.passed.map(({ id, count }) => (
                <div key={id}>
                  <dt>{FRAMEWORKS.find((f) => f.id === id)?.label ?? t.proof.core}</dt>
                  <dd>{count}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Block>

        <Block id="caps" tone="soft">
          <Caps t={t} />
        </Block>

        <Block id="find" tone="case">
          <Finder t={t} fw={fw.id} />
        </Block>

        {styled && (
          <Block id="dressed" tone="wall" wall="blue">
            <Dressed t={t} fw={fw.id} styled={styled} />
          </Block>
        )}

        <Block id="fresh" wall="orange">
          <Fresh t={t} lang={t.lang} releases={releases} />
        </Block>

        <Block id="server" tone="soft">
          <Server t={t} lang={t.lang} />
        </Block>

        <Block id="ask">
          <div className="hm-ask">
            <div>
              <h2>{t.ask.title}</h2>
              {t.ask.list.map(([question, answer], i) => (
                <details key={question} className="u-details" open={i === 0}>
                  <summary>{question}</summary>
                  <p dangerouslySetInnerHTML={{ __html: answer }} />
                </details>
              ))}
            </div>
            <div id="sponsors">
              <h2>{t.sponsors.title}</h2>
              <p dangerouslySetInnerHTML={{ __html: t.sponsors.text }} />
              <ul>
                {sponsors.map(({ login, name, image, url }) => (
                  <li key={login}>
                    <a href={url} title={name}>
                      <img src={image} alt={name} width="64" height="64" loading="lazy" />
                    </a>
                  </li>
                ))}
                <li>
                  <a href={SPONSOR_PAGE} className="hm-you">
                    {t.sponsors.you}
                  </a>
                </li>
              </ul>
              <a href={CI_URL} className="hm-ci">
                <NamespaceLogo width={170} />
              </a>
            </div>
          </div>
        </Block>

        <section className="u-wall hm-close" data-block="close">
          <div className="hm-in">
            <div>
              <h2>{t.closing.title}</h2>
              <p className="hm-buttons">
                <a href="/handbook/quick-start" className="u-btn" data-variant="primary">
                  {t.hero.start}
                </a>
                <a href="/components" className="u-btn" data-size="lg">
                  {t.closing.all}
                </a>
              </p>
            </div>
            <Enter />
          </div>
        </section>
      </div>
    </Shell>
  )
}

function Block({
  id,
  tone,
  wall,
  children,
}: {
  id: string
  tone?: 'soft' | 'case' | 'wall'
  wall?: string
  children: ReactNode
}) {
  return (
    <section
      id={id}
      className={tone === 'wall' ? 'hm-block u-wall' : 'hm-block'}
      data-block={id}
      data-tone={tone}
      data-wall={wall}
    >
      <div className="hm-in">{children}</div>
    </section>
  )
}

function Enter() {
  return (
    <svg viewBox="0 0 420 300" aria-hidden="true">
      <path
        className="hm-enter-side"
        d="M40 0h330a50 50 0 0 1 50 50v400H120V210H40a40 40 0 0 1-40-40V40A40 40 0 0 1 40 0z"
      />
      <path
        className="hm-enter-top"
        d="M52 14h304a38 38 0 0 1 38 38v400H146V184H52a26 26 0 0 1-26-26V40a26 26 0 0 1 26-26z"
      />
      <path d="M356 14a38 38 0 0 1 38 38v400h-32V14z" fill="rgb(16 22 32 / 0.17)" />
      <text x="62" y="92">
        Enter
      </text>
    </svg>
  )
}
