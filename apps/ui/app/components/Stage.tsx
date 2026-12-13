/**
 * An example of the five libraries on the server and in the browser: React's as a component of
 * the page, the others as islands (`../ui-examples`).
 */
import { Suspense, useEffect, useReducer } from 'react'
import { exampleOf, onPlay, type Library } from '../lib/examples'

/**
 * The example `file` in `library`, the one the page shows. The server renders the page's first
 * library only (React: the address's `?framework=` is read once the page has hydrated); choosing
 * another tab renders that library's example in its place, and an island hydrates when it shows
 * (`on="visible"`).
 */
export function Stage({
  page,
  file,
  library,
  className,
}: {
  page: string
  file: string
  library: string
  className: string
}) {
  return (
    <div className={className}>
      <div key={library} data-library={library} style={{ display: 'contents' }}>
        <Example page={page} file={file} library={library as Library} />
      </div>
    </div>
  )
}

/** The example `file` of `library` on docs page `page`, or nothing when the library has none. */
export function Example({ page, file, library }: { page: string; file: string; library: Library }) {
  // A React example reads its play props as it renders: a change of them renders it again.
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  useEffect(() => (library === 'react' ? onPlay('react', rerender) : undefined), [library])
  const Component = exampleOf(page, library, file)
  return (
    <Suspense>
      <Component />
    </Suspense>
  )
}
