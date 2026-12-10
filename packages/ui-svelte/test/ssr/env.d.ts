/// <reference types="vite/client" />

// The server copy of a module (`?bnssr`, see `serverGraph.mts`) has the client copy's types.
declare module '*/direction-provider/index?bnssr' {
  export { useDirection } from '../../src/direction-provider'
}

declare module '*.svelte?bnssr' {
  import type { Component } from 'svelte'
  const component: Component<any>
  export default component
}
