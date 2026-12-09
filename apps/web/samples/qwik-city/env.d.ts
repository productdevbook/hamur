interface ImportMeta {
  glob<T = unknown>(patterns: string | string[], options: { eager: true; import?: string }): Record<string, T>
}
