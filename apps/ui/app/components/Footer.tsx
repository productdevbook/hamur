/** The site's footer, with the switch for the snow. */
import { useEffect, useRef, useState } from 'react'
import { DISCORD_URL, GITHUB_URL } from '../../../ui-showcase/src/layout'
import type { Chrome } from '../home/chrome'
import { inLang } from '../home/lang'
import { UI_ON } from '../lib/nav'
import { keepSnow, snowWanted, startSnow } from '../lib/snow'
import { BLUESKY_URL, PACKAGES_URL, SERVER_URL, X_URL } from '../lib/urls'
import { NavLink } from './links'
import { LogoArt } from './Logo'

export function Footer({ t }: { t: Chrome }) {
  const columns: [string, [string, string][]][] = [
    [
      t.foot.docs,
      [
        ['/components', t.foot.uiDocs],
        [SERVER_URL, t.foot.serverDocs],
        ...(UI_ON ? [['/ui', t.nav.styled] as [string, string]] : []),
        ['/integrations', t.foot.integrations],
        ['/mcp', 'MCP'],
      ],
    ],
    [
      t.foot.news,
      [
        [inLang(t.lang, '/changelog'), t.nav.changelog],
        [inLang(t.lang, '/benchmarks'), t.nav.benchmarks],
        [inLang(t.lang, '/blog'), t.nav.blog],
        ['/blog/rss.xml', 'RSS'],
      ],
    ],
    [
      t.foot.community,
      [
        [GITHUB_URL, 'GitHub'],
        [DISCORD_URL, 'Discord'],
        [X_URL, 'X'],
        [BLUESKY_URL, 'Bluesky'],
        [PACKAGES_URL, t.foot.npmx],
      ],
    ],
    [
      t.foot.project,
      [
        ['/apply', t.foot.apply],
        ['/brand', t.foot.brand],
        ['/privacy', t.foot.privacy],
        ['/fonts/Onest-OFL.txt', t.foot.fonts],
      ],
    ],
  ]
  return (
    <footer className="ds-foot">
      <div className="ds-foot-cols">
        <div>
          <LogoArt height={30} />
          <p>{t.foot.about}</p>
          <Snow label={t.foot.snow} />
        </div>
        {columns.map(([title, links]) => (
          <div key={title}>
            <h2>{title}</h2>
            <ul>
              {links.map(([href, label]) => (
                <li key={href}>
                  {/^https?:|\.\w+$/.test(href) ? (
                    <a href={href}>{label}</a>
                  ) : (
                    <NavLink to={href}>{label}</NavLink>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  )
}

function Snow({ label }: { label: string }) {
  const [on, setOn] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => setOn(snowWanted()), [])
  useEffect(() => (on && canvas.current ? startSnow(canvas.current) : undefined), [on])
  return (
    <>
      <button
        type="button"
        className="ds-snow"
        data-k="snow"
        aria-pressed={on}
        onClick={() => {
          keepSnow(!on)
          setOn(!on)
        }}
      >
        <span className="ds-snow-box" aria-hidden="true" />
        {label}
      </button>
      {on && <canvas ref={canvas} className="ds-snow-sky" aria-hidden="true" />}
    </>
  )
}
