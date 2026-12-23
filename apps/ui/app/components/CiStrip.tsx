/**
 * One real run of the CI workflow, as keys above the footer: a cap per job, as wide as the job was
 * long. The big key plays the run again. Ci.tsx hydrates it when the window comes near.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Chrome } from '../home/chrome'
import { langOf } from '../home/lang'
import { TEST_RUN, type TestRunJob } from '../home/test-run'
import { CI_ACTIONS_URL } from '../lib/urls'
import { Cap } from './Cap'
import { Icon } from './icons'
import { NamespaceLogo } from './NamespaceLogo'

const PLAY = 3400

const { jobs, seconds, failed } = TEST_RUN
const PASSED = Object.values(TEST_RUN.passed).reduce((sum, count) => sum + count, 0)
const WORK = jobs.reduce((sum, job) => sum + job.seconds, 0)

const doneOf = (job: TestRunJob, at: number) =>
  Math.min(1, Math.max(0, (at - job.start) / job.seconds))

/** Two texts in one place, so that the box keeps the size of the longer one. */
function Either({ first, texts }: { first: boolean; texts: string[] }) {
  return (
    <span className="ci-either">
      {texts.map((text, i) => (
        <span key={i} data-out={first === (i === 0) ? undefined : ''}>
          {text}
        </span>
      ))}
    </span>
  )
}

export default function CiStrip({ lang, words }: { lang: Chrome['lang']; words: Chrome['ci'] }) {
  /** The second of the run that plays; null when none does. */
  const [at, setAt] = useState<number | null>(null)
  const [said, setSaid] = useState('')
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const { tag } = langOf(lang)
  const number = (n: number) => n.toLocaleString(tag)
  const minutes = String(Math.round(seconds / 60))
  const result = words.result.replace('{failed}', number(failed))
  const idle = at === null
  const now = at ?? seconds
  const done = jobs.reduce((sum, job) => sum + job.seconds * doneOf(job, now), 0) / WORK

  const play = () => {
    cancelAnimationFrame(frame.current)
    setSaid('')
    let start = 0
    const step = (time: number) => {
      start ||= time
      const share = (time - start) / PLAY
      if (share < 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setAt(share * seconds)
        frame.current = requestAnimationFrame(step)
      } else {
        setAt(null)
        setSaid(`${number(PASSED)} ${result}`)
      }
    }
    frame.current = requestAnimationFrame(step)
  }

  return (
    <section aria-label={words.label} data-ci-strip={idle ? 'idle' : 'play'}>
      <div className="u-case ci-case" data-join="">
        <Cap className="ci-run" width={2.3} data-down={idle ? undefined : ''} onClick={play}>
          <NamespaceLogo width={158} />
          <Either first={idle} texts={[words.run, words.playing]} />
        </Cap>
        <ul className="ci-jobs">
          {jobs.map((job) => {
            const part = doneOf(job, now)
            const time =
              job.seconds < 60 ? `${job.seconds} s` : `${Math.round(job.seconds / 60)} min`
            return (
              <li
                key={job.name}
                title={`${job.name}, ${time}. ${job.does}`}
                style={
                  { '--d': job.seconds, '--c': job.label.length, '--part': part } as CSSProperties
                }
              >
                <Cap
                  lit={part === 1 && job.passed}
                  off={part < 1 || !job.passed}
                  data-runs={part > 0 && part < 1 ? '' : undefined}
                >
                  {job.label}
                </Cap>
              </li>
            )
          })}
        </ul>
        <div className="ci-result">
          <b data-ci-count="">{number(Math.round(PASSED * done))}</b>
          <p>
            <Either first={idle} texts={[result, words.passed]} />
          </p>
          <p className="ci-on">
            <Either
              first={idle}
              texts={[
                words.jobs.replace('{jobs}', number(jobs.length)),
                words.minute.replace('{at}', String(Math.floor(now / 60))),
              ].map((text) => `${text.replace('{minutes}', minutes)} ${words.on}`)}
            />
            <Cap href={CI_ACTIONS_URL}>
              Namespace
              <Icon name="out" />
            </Cap>
          </p>
        </div>
        <span role="status" className="sr">
          {said}
        </span>
      </div>
    </section>
  )
}
