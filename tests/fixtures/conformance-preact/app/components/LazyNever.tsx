Object.assign(globalThis, { __lazyNeverLoaded: true })

export default function LazyNever() {
  return <p>never-hydrated</p>
}
