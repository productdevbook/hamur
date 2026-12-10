/**
 * The showcase examples by framework and file name, for both the server render and the client
 * hydration. Vite compiles this graph once for each side (Svelte and Vue compile a server copy of
 * each component), and loads only the example a page asks for.
 */
export type Framework = 'react' | 'vue' | 'svelte' | 'angular' | 'solid'

const loaders: Record<Framework, Record<string, () => Promise<any>>> = {
  react: import.meta.glob('../../../apps/ui-examples/app/islands/react/*.tsx'),
  vue: import.meta.glob('../../../apps/ui-examples/app/islands/vue/*.vue'),
  svelte: import.meta.glob('../../../apps/ui-examples/app/islands/svelte/*.svelte'),
  angular: import.meta.glob(['../../../apps/ui-examples/app/islands/angular/*.ts', '!../../../apps/ui-examples/app/islands/angular/_*.ts']),
  solid: import.meta.glob('../../../apps/ui-examples/app/islands/solid/*.tsx'),
}
const extensions = {
  react: 'tsx',
  vue: 'vue',
  svelte: 'svelte',
  angular: 'ts',
  solid: 'tsx',
} as const

/** The example's component, its default export. */
export async function loadExample(framework: Framework, name: string): Promise<any> {
  const suffix = `/${name}.${extensions[framework]}`
  const entry = Object.entries(loaders[framework] ?? {}).find(([path]) => path.endsWith(suffix))
  if (!entry) throw new Error(`No ${framework} example named ${name}`)
  const module = await entry[1]()
  return module.default
}
