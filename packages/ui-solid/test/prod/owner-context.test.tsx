import {
  createComponent,
  createContext,
  createRoot,
  getOwner,
  runWithOwner,
  useContext,
} from 'solid-js'
import { carryContext } from '../../src/internals/release'

describe('carryContext in production builds', () => {
  it('gives an owner the context another owner sees', () => {
    const Ctx = createContext<string | null>(null)
    let site: object | null = null
    createRoot(() => {
      const out = createComponent(Ctx, {
        value: 'provided',
        get children() {
          site = getOwner()
          return null
        },
      }) as unknown
      if (typeof out === 'function') out()
    })
    const bare = runWithOwner(null, () => createRoot(() => getOwner()))
    expect(runWithOwner(bare, () => useContext(Ctx))).toBe(null)
    carryContext(site, bare)
    expect(runWithOwner(bare, () => useContext(Ctx))).toBe('provided')
  })
})
