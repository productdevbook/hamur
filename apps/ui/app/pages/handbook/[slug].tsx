/**
 * `/handbook/:slug`: a guide of `content/handbook` in the docs shell. Its code and notes for one
 * framework sit in `data-fw` blocks; all of them are in the HTML and the page shows the chosen
 * framework's, so a switch needs no request.
 */
import { Link, param, read, useData, useHead } from '@hamur/adapter-react'
import type { PageMeta } from 'hamur/app'
import { getGuide, listGuideParams } from '#server'
import { GITHUB_URL } from '../../../../ui-showcase/src/layout'
import { useFrameworkParam } from '../../components/links'
import { Article, Shell, type RailLink } from '../../components/Shell'
import { Wall } from '../../components/parts'
import { useCopyCode } from '../../lib/copy-code'
import { HANDBOOK, handbookHref } from '../../lib/handbook'
import '../../lib/blog.css'
import '../../lib/handbook.css'

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listGuideParams
export const reads = { page: read(getGuide, { slug: param('slug') }) }

export default function HandbookGuide() {
  const guide = useData(reads).page
  useHead({ title: guide.label, meta: [{ name: 'description', content: guide.text }] })
  const [fw, setFramework] = useFrameworkParam()
  const [copied, onProseClick] = useCopyCode()
  const at = HANDBOOK.findIndex((page) => page.slug === guide.slug)
  const before = HANDBOOK[at - 1]
  const after = HANDBOOK[at + 1]
  const links: RailLink[] = [
    {
      href: `${GITHUB_URL}/blob/HEAD/apps/ui/content/handbook/${guide.slug}.md`,
      label: 'Edit this page',
    },
    { href: GITHUB_URL, label: 'Source on GitHub' },
  ]
  return (
    <Shell area="docs" framework={[fw, setFramework]}>
      <Wall
        crumb={
          <>
            <a href="/docs">Docs</a>
            <b>{fw.label}</b>
          </>
        }
        title={guide.label}
        lead={guide.text}
      />
      <Article toc={guide.toc} links={links}>
        {/* The click handler is only for the code blocks' Copy buttons, which are buttons. */}
        <div
          className="bl-prose hb-prose"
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

        <nav aria-label="Guides" className="u-pager bl-pager">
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
