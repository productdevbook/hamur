<script lang="ts">
  import type { ErrorPageProps } from "hamur/app"
  import { diagnosticURL, type DiagnosticCode } from "hamur/adapter"
  import Link from "./Link.svelte"

  let { error }: { error: ErrorPageProps } = $props()
  const isDev = (import.meta as { dev?: boolean }).dev === true
  const codeURL = isDev ? (code: string) => diagnosticURL(code as DiagnosticCode) : () => ""
</script>

<main style="font-family:system-ui,sans-serif;text-align:center;padding:4rem 1rem"
  ><h1 style="font-size:4rem;margin:0">{error.status}</h1><p>{error.message}</p>{#if isDev && error.code}<p
      ><a href={codeURL(error.code)} target="_blank" rel="noopener">{error.code}</a></p
    >{/if}{#if error.stack}<pre>{error.stack}</pre>{/if}<Link to="/">Back home</Link></main
>
