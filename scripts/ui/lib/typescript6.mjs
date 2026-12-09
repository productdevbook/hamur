import { createRequire, registerHooks } from 'node:module'

const typescript = createRequire(import.meta.url).resolve('typescript')

registerHooks({
  resolve: (specifier, context, next) => next(specifier === 'typescript' ? typescript : specifier, context),
})
