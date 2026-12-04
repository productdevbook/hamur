declare module "styled-components" {
  import type { ComponentType, ReactNode } from "react"

  type Tag = (strings: TemplateStringsArray, ...values: unknown[]) => ComponentType<{ children?: ReactNode }>
  const styled: { h1: Tag; p: Tag; button: Tag }
  export default styled
  export class ServerStyleSheet {
    instance: object
    getStyleTags(): string
    seal(): void
  }
  export function StyleSheetManager(props: { sheet?: object; children?: ReactNode }): ReactNode
}

declare module "@emotion/styled" {
  import type { ComponentType, ReactNode } from "react"

  type Tag = (strings: TemplateStringsArray, ...values: unknown[]) => ComponentType<{ children?: ReactNode }>
  const styled: { h1: Tag; p: Tag; button: Tag }
  export default styled
}
