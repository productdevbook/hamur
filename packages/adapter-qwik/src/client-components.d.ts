/** What a client build answers: each client-only component's name with the import of its file. */
declare module "@hamur/adapter-qwik/client-components" {
  const components: Record<string, () => Promise<{ default: unknown }>>
  export default components
}
