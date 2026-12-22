// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/fumadocs
declare module "@hamur/fumadocs" {
  export function HamurProvider({
    children,
    Link: CustomLink,
    Image: CustomImage,
  }: HamurProviderProps): import("react").JSX.Element
  export interface HamurProviderProps {
    children: ReactNode
    Link?: Framework["Link"]
    Image?: Framework["Image"]
  }
}
