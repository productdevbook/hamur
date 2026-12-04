import { useRuntimeConfig } from "../index.ts"

export default function RuntimeConfig() {
  const config = useRuntimeConfig()
  return (
    <p>
      {String(config.public.site)} {config.app.baseURL} {config.app.buildAssetsDir}
    </p>
  )
}
