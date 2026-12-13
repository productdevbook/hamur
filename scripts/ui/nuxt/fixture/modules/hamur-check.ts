import { defineNuxtModule } from '@nuxt/kit'

export default defineNuxtModule({
  meta: { name: 'hamur-check' },
  setup(_options, nuxt) {
    nuxt.options.sourcemap.client = 'hidden'
    nuxt.options.vite.define = {
      ...nuxt.options.vite.define,
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: true,
    }
  },
})
