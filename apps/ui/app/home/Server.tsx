import { useState } from 'react'
import { CopyButton } from '../components/parts'
import { SERVER_URL } from '../lib/urls'
import type { Copy } from './copy'
import { langOf, type Lang } from './lang'
import { FROMS, promptFor, type Goal } from './prompt'

/** Hamur Server, and the prompt that moves an app to it. */
export function Server({
  t,
  lang,
}: {
  t: Pick<Copy, 'server' | 'move' | 'copy' | 'copied'>
  lang: Lang
}) {
  const [from, setFrom] = useState(FROMS[0].name)
  const [goal, setGoal] = useState<Goal>('check')
  const prompt = promptFor(
    goal,
    FROMS.find((f) => f.name === from),
    lang === 'en'
      ? undefined
      : `Write hamur-gaps.md and your answers to me in ${langOf(lang).english}.`,
  )
  return (
    <div className="hm-server">
      <div>
        <h2>Hamur Server</h2>
        <p className="hm-lead">{t.server.lead}</p>
        <p className="hm-lead">{t.server.need}</p>
        <p className="hm-buttons">
          <a href={SERVER_URL} className="u-btn" data-variant="primary">
            {t.server.go}
          </a>
          <a href="/integrations/hamur-server" className="u-btn" data-size="lg">
            {t.server.both}
          </a>
        </p>
      </div>
      <div>
        <div className="hm-move">
          <label>
            {t.move.from}
            <select value={from} onChange={(e) => setFrom(e.currentTarget.value)} data-hm-from="">
              {FROMS.map((f) => (
                <option key={f.name}>{f.name}</option>
              ))}
              <option value="">{t.move.other}</option>
            </select>
          </label>
          <div role="group" aria-label={t.move.goal}>
            {(['check', 'move'] as const).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={goal === id}
                data-goal={id}
                onClick={() => setGoal(id)}
              >
                {t.move[id]}
              </button>
            ))}
          </div>
        </div>
        <div className="u-codeblock" data-bar="">
          <div className="u-codebar">
            <span className="u-codename">{t.move.prompt}</span>
            <CopyButton text={prompt} said={t.copied} done={t.copied} data-hm-copy="">
              {t.copy}
            </CopyButton>
          </div>
          <div className="u-code">
            <pre lang="en" tabIndex={0} data-hm-prompt="">
              {prompt}
            </pre>
          </div>
        </div>
      </div>
    </div>
  )
}
