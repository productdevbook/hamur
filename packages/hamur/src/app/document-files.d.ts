declare module "#hamur/markdown-components" {
  /** Each component file of `app/components/content` by its Markdown name. */
  const files: import("./document-components.ts").DocumentFiles
  export default files
}
