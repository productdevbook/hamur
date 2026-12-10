import { beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from './kernel'
import { defineTestPrimitive } from './fixture'

describe('references', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  beforeAll(async () => {
    k = await loadKernel()
  })

  const setup = () =>
    k.kernel.createInstance(defineTestPrimitive(k.kernel), { host: k.testHost.host() })

  it("names the author's id on the target", () => {
    const instance = setup()
    k.testHost.render(instance, 'popup', { id: 'author-popup' })
    const trigger = k.testHost.render(instance, 'trigger')
    expect(trigger.result.attrs['aria-controls']).toBe('author-popup')
  })

  it('leaves the attribute out while the target part is absent', () => {
    const instance = setup()
    const trigger = k.testHost.render(instance, 'trigger')
    expect(trigger.result.attrs['aria-controls']).toBe(undefined)
    const popup = k.testHost.render(instance, 'popup', { id: 'p' })
    expect(trigger.result.attrs['aria-controls']).toBe('p')
    popup.unmount()
    expect(trigger.result.attrs['aria-controls']).toBe(undefined)
  })

  it('names a target rendered after its referrer after one more evaluation', () => {
    const instance = setup()
    const trigger = k.testHost.render(instance, 'trigger')
    expect(trigger.renders).toBe(1)
    k.testHost.render(instance, 'popup')
    expect(trigger.renders).toBe(2)
    expect(trigger.result.attrs['aria-controls']).toMatch(/^popup-\d+$/)
  })

  it('names the part of a keyed slot the key picks', () => {
    const instance = setup()
    for (const key of [0, 1, 2]) k.testHost.render(instance, 'item', { key, id: `item-${key}` })
    const trigger = k.testHost.render(instance, 'trigger')
    expect(trigger.result.attrs['aria-activedescendant']).toBe(undefined)
    instance.api.highlight(1)
    expect(trigger.result.attrs['aria-activedescendant']).toBe('item-1')
  })

  it('leaves the attribute out while `when` returns false, though the target is present', () => {
    const { definePrimitive, defineOptions, opt, ref } = k.kernel
    const primitive = definePrimitive({
      name: 'when',
      options: defineOptions({ owner: opt.number({ default: 0 }) }),
      state: () => ({ open: false }),
      api: (context) => ({ setOpen: (open: boolean) => context.set('open', open) }),
      slots: (slot) => ({
        trigger: slot({
          props: defineOptions({ key: opt.number({ required: true }) }),
          attrs: {
            'aria-controls': ref(
              'popup',
              undefined,
              (state, options, props) => state.open && options.owner === props.key,
            ),
          },
        }),
        popup: slot({ attrs: { role: 'dialog' } }),
      }),
    })
    const instance = k.kernel.createInstance(primitive, { host: k.testHost.host() })
    k.testHost.render(instance, 'popup', { id: 'p' })
    const first = k.testHost.render(instance, 'trigger', { key: 0 })
    const second = k.testHost.render(instance, 'trigger', { key: 1 })
    expect(first.result.attrs['aria-controls']).toBe(undefined)
    instance.api.setOpen(true)
    expect(first.result.attrs['aria-controls']).toBe('p')
    expect(second.result.attrs['aria-controls']).toBe(undefined)
    instance.api.setOpen(false)
    expect(first.result.attrs['aria-controls']).toBe(undefined)
  })

  const derive = (env: 'server' | 'browser' = 'server') => {
    const derived: unknown[] = []
    const host = {
      ...k.testHost.host(env),
      id: (slot: string, key: unknown) => {
        derived.push([slot, key])
        return key === undefined ? `r-${slot}` : `r-${slot}-${String(key)}`
      },
    }
    const instance = k.kernel.createInstance(defineTestPrimitive(k.kernel), { host })
    return { instance, derived }
  }

  describe("the host's derived ids", () => {
    it('name a present target that has not registered, before it renders', () => {
      const { instance } = derive()
      instance.api.setOpen(true)
      const trigger = instance.part('trigger').evaluate()
      expect(trigger.attrs['aria-controls']).toBe('r-popup')
    })

    it('name nothing while the target is absent, and never ask the host', () => {
      const { instance, derived } = derive()
      const trigger = instance.part('trigger').evaluate()
      expect(trigger.attrs['aria-controls']).toBe(undefined)
      expect(derived).toEqual([])
    })

    it('give way to a registered id', () => {
      const { instance } = derive()
      instance.api.setOpen(true)
      instance.part('popup').register('author-popup')
      expect(instance.part('trigger').evaluate().attrs['aria-controls']).toBe('author-popup')
    })

    it('name the keyed part the key picks, and nothing while no key is picked', () => {
      const { instance } = derive()
      expect(instance.part('trigger').evaluate().attrs['aria-activedescendant']).toBe(undefined)
      instance.api.highlight(2)
      expect(instance.part('trigger').evaluate().attrs['aria-activedescendant']).toBe('r-item-2')
    })
  })
})
