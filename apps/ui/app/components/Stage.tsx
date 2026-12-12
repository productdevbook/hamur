/**
 * An example of the five libraries on the server and in the browser: React's as a component of
 * the page, the others as islands (`../ui-examples`).
 */
import { useHydrated } from '@hamur/adapter-react'
import { Suspense, useEffect, useReducer } from 'react'
import { exampleOf, onPlay, type Library } from '../lib/examples'

const LIBRARIES: Library[] = ['react', 'vue', 'svelte', 'solid', 'angular']

/**
 * The example `file` in `library`, the one the page shows. A prerendered page cannot know which
 * that is, so its HTML and its hydration hold every library's example, the shown one visible;
 * once hydrated only `library`'s stays, and choosing another tab renders that one in its place
 * (an island hydrates when it shows, `on="visible"`).
 */
export function Stage({ file, library, className }: { file: string; library: string; className: string }) {
  const hydrated = useHydrated()
  return (
    <div className={className}>
      {(hydrated ? [library as Library] : LIBRARIES).map((lib) => (
        <div key={lib} data-library={lib} style={{ display: lib === library ? 'contents' : 'none' }}>
          <Example file={file} library={lib} />
        </div>
      ))}
    </div>
  )
}

/** The example `file` of `library`, or nothing when the library has none. */
export function Example({ file, library }: { file: string; library: Library }) {
  // A React example reads its play props as it renders: a change of them renders it again.
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  useEffect(() => (library === 'react' ? onPlay('react', rerender) : undefined), [library])
  const Component = exampleOf(library, file)
  return Component ? (
    <Suspense>
      <Component />
    </Suspense>
  ) : null
}
