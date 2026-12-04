export interface Source {
  base: string
  pattern: string
  negated: boolean
}

export interface Compiler {
  sources: Source[]
  root: "none" | { base: string; pattern: string } | null
  features: number
  build(candidates: string[]): string
}

export interface CompileOptions {
  base: string
  shouldRewriteUrls: boolean
  onDependency(path: string): void
}

export interface Scanner {
  scan(): string[]
}

export interface TailwindNode {
  compile(css: string, options: CompileOptions): Promise<Compiler>
  Features: Record<"AtApply" | "JsPluginCompat" | "ThemeFunction" | "Utilities" | "Variants", number>
}

export interface TailwindOxide {
  Scanner: new (options: { sources: Source[] }) => Scanner
}
