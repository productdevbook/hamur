/**
 * `/ui/components/sonner`: shadcn's slug for the sonner library has
 * no registry item here. The page says that Toast stands in for it, gives Toast's add command in
 * the section's framework, and maps sonner's calls to the Toast manager's.
 */
import { read, useData, useHead } from '@hamur/adapter-react'
import { getUiSonner } from '#server'
import { Command, Section, Wall } from '../../../components/parts'
import { withFramework } from '../../../components/Sections'
import { ScrollBox } from '../../../components/ScrollBox'
import { Article } from '../../../components/Shell'
import { UiLayout, UiPager, addCommand } from '../../../components/UiLayout'
import { POINTERS } from '../../../lib/ui-plan'

const TARGET = POINTERS.sonner

/** sonner's call, then the Toast item's. */
const CALLS: [string, string][] = [
  ['toast("Saved")', 'toast.add({ title: "Saved" })'],
  ['toast.success("Saved")', 'toast.add({ type: "success", title: "Saved" })'],
  ['toast.promise(p, { … })', 'toast.promise(p, { … })'],
  ['toast.dismiss(id)', 'toast.close(id)'],
  ['<Toaster position richColors />', '<Toaster limit timeout />'],
]

export const reads = { page: read(getUiSonner) }

export default function UiSonner() {
  const { item, tools } = useData(reads).page
  useHead({
    title: 'Sonner · UI',
    meta: [
      { name: 'description', content: 'Toast stands in for shadcn’s Sonner.' },
      { name: 'robots', content: 'noindex' },
    ],
  })
  return (
    <UiLayout>
      {(fw) => {
        const toast = item[fw.id]
        return (
          <>
            <Wall
              crumb={<a href="/ui/components">Styled components</a>}
              title="Sonner"
              lead="There is no Sonner item: Toast stands in for it, on the headless Toast."
            />
            <Article
              toc={[
                { id: 'use-toast', label: 'Use Toast' },
                { id: 'calls', label: 'From sonner' },
              ]}
            >
              <Section id="use-toast" title="Use Toast">
                <p data-ui-pointer-to={TARGET}>
                  shadcn&apos;s <code>sonner</code> item installs the sonner library. Here the same
                  job is done by the <a href={`/ui/components/${TARGET}`}>Toast</a> item, which adds
                  no library: stacking, timeouts, swiping and the live region come from the headless{' '}
                  <a href={withFramework('/docs/toast', fw.id)}>Toast</a>.
                </p>
                {toast && (
                  <Command command={addCommand(fw.id, toast.url, tools)} label="Add command" />
                )}
              </Section>
              <Section id="calls" title="From sonner">
                <p>
                  Render <code>Toaster</code> once, as with sonner, and call the layer&apos;s{' '}
                  <code>toast</code> manager:
                </p>
                <ScrollBox label="From sonner">
                  <table className="u-tbl">
                    <thead>
                      <tr>
                        <th scope="col">sonner</th>
                        <th scope="col">Toast</th>
                      </tr>
                    </thead>
                    <tbody>
                      {CALLS.map(([from, to]) => (
                        <tr key={from}>
                          <td>
                            <code>{from}</code>
                          </td>
                          <td>
                            <code>{to}</code>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ScrollBox>
                <p>
                  The <a href={`/ui/components/${TARGET}#examples`}>Toast page</a> lists the other
                  differences.
                </p>
              </Section>
              <UiPager
                prev={{ href: '/ui/components', label: 'All components' }}
                next={{ href: `/ui/components/${TARGET}`, label: 'Toast' }}
              />
            </Article>
          </>
        )
      }}
    </UiLayout>
  )
}
