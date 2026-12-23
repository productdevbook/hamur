/**
 * `/handbook/:slug`: a guide of `content/handbook` in the docs shell. Its code and notes for one
 * framework sit in `data-fw` blocks; all of them are in the HTML and the page shows the chosen
 * framework's, so a switch needs no request.
 */
import { Link, param, read, useData, useHead } from '@hamur/adapter-react'
import type { PageMeta } from 'hamur/app'
import { useState } from 'react'
import { getGuide, listGuideParams } from '#server'
import { GITHUB_URL } from '../../../../ui-showcase/src/layout'
import { useFrameworkParam } from '../../components/links'
import { PageActions } from '../../components/PageActions'
import { TocCase, Wall } from '../../components/parts'
import { withFramework } from '../../components/Sections'
import { Article, Shell, type RailLink } from '../../components/Shell'
import { SwitchDrawing } from '../../components/SwitchDrawing'
import { useCopyCode } from '../../lib/copy-code'
import { HANDBOOK, handbookHref } from '../../lib/handbook'
import { shownPageMarkdown } from '../../lib/page-markdown'
import '../../lib/handbook.css'

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listGuideParams
export const reads = { page: read(getGuide, { slug: param('slug') }) }

/** The switch without its look: the cap comes off by hand or by the button. */
function Taken() {
  const [lift, setLift] = useState(0)
  const [pressed, setPressed] = useState(false)
  return (
    <figure className="hb-figure">
      <div
        onPointerDown={() => setPressed(true)}
        onPointerUp={() => setPressed(false)}
        onPointerLeave={() => setPressed(false)}
      >
        <SwitchDrawing lift={lift} onLift={setLift} pressed={pressed && lift === 0} />
      </div>
      <figcaption>
        The switch is the package: behavior, no CSS. The cap is the class you write. Lift it, or
        click it.
        <button type="button" className="u-btn" onClick={() => setLift(lift > 0.5 ? 0 : 1)}>
          {lift > 0.5 ? 'Put the cap back' : 'Lift the cap'}
        </button>
      </figcaption>
    </figure>
  )
}

export default function HandbookGuide() {
  const guide = useData(reads).page
  useHead({ title: guide.label, meta: [{ name: 'description', content: guide.text }] })
  const [fw, setFramework] = useFrameworkParam()
  const [copied, onProseClick] = useCopyCode()
  const at = HANDBOOK.findIndex((page) => page.slug === guide.slug)
  const before = HANDBOOK[at - 1]
  const after = HANDBOOK[at + 1]
  const edit = `${GITHUB_URL}/edit/main/apps/ui/content/handbook/${guide.slug}.md`
  const links: RailLink[] = [
    { href: edit, label: 'Edit this page' },
    { href: GITHUB_URL, label: 'Source on GitHub' },
    { href: `${GITHUB_URL}/issues/new`, label: 'Report an issue' },
  ]
  return (
    <Shell area="docs" framework={[fw, setFramework]}>
      <Wall
        crumb={
          <>
            <a href={`${withFramework('/docs', fw.id)}#handbook`}>Handbook</a>
            <span>{guide.label}</span>
          </>
        }
        title={guide.title}
        lead={guide.text}
        actions={
          <PageActions markdown={shownPageMarkdown}>
            <a className="u-act" href={edit} target="_blank" rel="noreferrer">
              Edit on GitHub
            </a>
          </PageActions>
        }
      >
        <TocCase items={guide.toc} />
      </Wall>
      <Article toc={guide.toc} links={links}>
        {guide.slug === 'styling' && <Taken />}
        {/* The click handler is only for the code blocks' Copy buttons, which are buttons. */}
        <div
          className="hb-prose"
          data-framework={fw.id}
          onClick={(event) => {
            onProseClick(event)
            // The text's links name no framework; the reader's goes with them.
            const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="/"]')
            if (link) link.search = `?framework=${fw.id}`
          }}
          dangerouslySetInnerHTML={{ __html: guide.html }}
        />
        <span role="status" className="sr">
          {copied ? 'Code copied' : ''}
        </span>

        <nav aria-label="Guides" className="u-pager">
          {before ? (
            <Link to={handbookHref(fw.id, before.slug)} rel="prev">
              <span>Previous</span>
              {before.label}
            </Link>
          ) : (
            <span />
          )}
          {after && (
            <Link to={handbookHref(fw.id, after.slug)} rel="next">
              <span>Next</span>
              {after.label}
            </Link>
          )}
        </nav>
      </Article>
    </Shell>
  )
}
