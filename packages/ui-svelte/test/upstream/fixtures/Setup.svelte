<script lang="ts">
  import Tree from './Tree.svelte'
  import type { SetupComponent } from './Tree.svelte'

  let {
    definition,
    props,
    children,
  }: { definition: SetupComponent; props: Record<string, any>; children: any[] } = $props()

  // `setup` runs once per instance, like Vue's; the returned function re-runs when its reads change.
  // A function component in React reads the props of its latest render, so `setup` gets an object
  // that reads the current props, not the first ones.
  const keys = (): Array<string | symbol> =>
    children.length ? [...Reflect.ownKeys(props), 'children'] : Reflect.ownKeys(props)
  const live = new Proxy({} as Record<string, any>, {
    get: (_, key) => (key === 'children' && children.length ? children : (props as any)[key]),
    has: (_, key) => keys().includes(key),
    ownKeys: () => keys(),
    getOwnPropertyDescriptor: (_, key) =>
      keys().includes(key)
        ? {
            configurable: true,
            enumerable: true,
            value: key === 'children' && children.length ? children : (props as any)[key],
          }
        : undefined,
  })
  const render = definition.__setup(live)
</script>

<Tree node={render()} />
