/**
 * An example in each of the five libraries, all rendered on the server: React's as a component of
 * the page, the others as islands (`../ui-examples`).
 */
import { Island } from '@hamur/adapter-react'
import { Suspense, useEffect, useReducer } from 'react'
import { islands, onPlay, reactExample, type Library } from '../lib/examples'

const LIBRARIES: Library[] = ['react', 'vue', 'svelte', 'solid', 'angular']

/**
 * The example `file` in every library that has it; only `library`'s shows. A hidden one hydrates
 * when the framework tab shows it (`on="visible"`).
 */
export function Stage({ file, library, className }: { file: string; library: string; className: string }) {
  return (
    <div className={className}>
      {LIBRARIES.map((lib) => (
        <div key={lib} data-library={lib} style={{ display: lib === library ? 'contents' : 'none' }}>
          <Example file={file} library={lib} />
        </div>
      ))}
    </div>
  )
}

/** The example `file` of `library`, or nothing when the library has none. */
export function Example({ file, library }: { file: string; library: Library }) {
  if (library === 'react') return <ReactExample file={file} />
  const island = islands[library][file]
  return island ? <Island component={island} on="visible" /> : null
}

function ReactExample({ file }: { file: string }) {
  // The example reads its play props as it renders: a change of them renders it again.
  const [, rerender] = useReducer((n: number) => n + 1, 0)
  useEffect(() => onPlay('react', rerender), [])
  const Component = reactExample(file)
  return Component ? (
    <Suspense>
      <Component />
    </Suspense>
  ) : null
}
