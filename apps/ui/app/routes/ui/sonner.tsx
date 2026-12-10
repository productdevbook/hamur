/**
 * `/ui/components/sonner` (10 · Docs; BN-331, question 9): shadcn's slug for the sonner library has
 * no registry item here. The page says that Toast stands in for it, gives Toast's add command in
 * the section's framework, and maps sonner's calls to the Toast manager's.
 */
import { useLoaderData, type LoaderFunctionArgs } from 'react-router'
import { Command, UiLayout, UiSection, addCommand } from '../../components/UiLayout'
import { POINTERS } from '../../lib/ui-plan'
import { proofTools, shownItem } from '../../lib/ui-registry.server'

const TARGET = POINTERS.sonner

export async function loader({ request }: LoaderFunctionArgs) {
  const origin = import.meta.env.DEV ? new URL(request.url).origin : __UI_ORIGIN__
  return { item: shownItem(TARGET, origin), tools: proofTools() }
}

export const meta = () => [
  { title: 'Sonner · UI · hamur' },
  { name: 'description', content: 'Toast stands in for shadcn’s Sonner.' },
  { name: 'robots', content: 'noindex' },
]

/** sonner's call, then the Toast item's. */
const CALLS: [string, string][] = [
  ['toast("Saved")', 'toast.add({ title: "Saved" })'],
  ['toast.success("Saved")', 'toast.add({ type: "success", title: "Saved" })'],
  ['toast.promise(p, { … })', 'toast.promise(p, { … })'],
  ['toast.dismiss(id)', 'toast.close(id)'],
  ['<Toaster position richColors />', '<Toaster limit timeout />'],
]

export default function UiSonner() {
  const { item, tools } = useLoaderData<typeof loader>()
  return (
    <UiLayout
      section="Components"
      title="Sonner"
      lead="There is no Sonner item: Toast stands in for it, on the headless Toast."
      toc={[
        { id: 'use-toast', label: 'Use Toast' },
        { id: 'calls', label: 'From sonner' },
      ]}
    >
      {(fw) => {
        const toast = item[fw.id]
        return (
          <>
            <UiSection id="use-toast" title="Use Toast">
              <p className="u-p" data-ui-pointer-to={TARGET}>
                shadcn&apos;s <code>sonner</code> item installs the sonner library. Here the same
                job is done by the <a href={`/ui/components/${TARGET}`}>Toast</a> item, which adds
                no library: stacking, timeouts, swiping and the live region come from the headless{' '}
                <a href="/docs/toast">Toast</a>.
              </p>
              {toast && (
                <Command command={addCommand(fw.id, toast.url, tools)} label="Add command" />
              )}
            </UiSection>
            <UiSection id="calls" title="From sonner">
              <p className="u-p">
                Render <code>Toaster</code> once, as with sonner, and call the layer&apos;s{' '}
                <code>toast</code> manager:
              </p>
              <div className="u-box u-scroll">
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
              </div>
              <p className="u-p">
                The <a href={`/ui/components/${TARGET}#examples`}>Toast page</a> lists the other
                differences.
              </p>
            </UiSection>
          </>
        )
      }}
    </UiLayout>
  )
}
