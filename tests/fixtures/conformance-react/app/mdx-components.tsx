import type { ComponentPropsWithoutRef } from "react"

export function useMDXComponents() {
  return { pre: (props: ComponentPropsWithoutRef<"pre">) => <pre data-mdx-pre="" {...props} /> }
}
