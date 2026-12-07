import type { ComponentProps } from "react"

export function useMDXComponents() {
  return {
    a: (props: ComponentProps<"a">) => <a {...props} className="prose-link" />,
  }
}
