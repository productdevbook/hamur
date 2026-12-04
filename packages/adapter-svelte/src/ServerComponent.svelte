<script lang="ts">
  import type { Component } from "svelte"
  import { serverComponentAttributes, serverComponentProps } from "hamur/adapter"

  let {
    server,
    children,
    ...rest
  }: { server: { name: string; component: Component<Record<string, unknown>> }; children?: unknown } & Record<
    string,
    unknown
  > = $props()
  const uid = $props.id()
  const name = $derived(server.name)
  const Inner = $derived(server.component)
  serverComponentProps(server.name, rest, children !== undefined && !server.name.startsWith("page:"))
</script>

<hamur-component {name} {uid} {...serverComponentAttributes(server.name)}><Inner {...rest} /></hamur-component>
