import { useState } from 'react'
import type { HomeData } from '../../server/home'
import { Cap } from '../components/Cap'
import { LiveLook } from '../components/Peek'
import { pageOf } from '../lib/pages'
import type { Copy } from './copy'
import { inLang, type Lang } from './lang'

/** The last releases of the components, each with a part it brought. */
export function Fresh({
  t,
  lang,
  releases,
}: {
  t: Pick<Copy, 'fresh'>
  lang: Lang
  releases: HomeData['releases']
}) {
  const [version, setVersion] = useState(releases[0].version)
  const release = releases.find((one) => one.version === version)!
  const page = release.part ? pageOf(release.part) : undefined
  return (
    <div className="hm-fresh">
      <div>
        <h2>{t.fresh.title}</h2>
        <div role="group" aria-label={t.fresh.release}>
          {releases.map((one) => (
            <Cap
              key={one.version}
              size={66}
              aria-pressed={one.version === version}
              onClick={() => setVersion(one.version)}
            >
              <span>{one.version}</span>
            </Cap>
          ))}
        </div>
        {release.lines.map((html) => (
          <p
            key={html}
            lang={release.english ? 'en' : undefined}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ))}
        <p>
          <a href={`${inLang(lang, '/changelog')}#ui-${version}`} className="hm-link">
            {t.fresh.read.replace('{version}', version)}
          </a>
        </p>
      </div>
      {page && <LiveLook page={page} />}
    </div>
  )
}
