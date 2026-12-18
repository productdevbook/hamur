import { addTenantSource, createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "tenants" },
  setup(_options, hamur) {
    // the static preset refuses a tenant source; the static build of this fixture checks its warning for site.tenants
    if (hamur.options.preset !== "static") addTenantSource(createResolver(import.meta.url).resolve("tenant-source.ts"))
  },
})
