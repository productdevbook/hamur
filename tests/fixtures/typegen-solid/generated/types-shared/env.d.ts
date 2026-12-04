// @ts-nocheck
export {};
declare global {
  interface ImportMeta {
    readonly client?: boolean;
    readonly server?: boolean;
    readonly dev?: boolean;
    readonly prerender?: boolean;
    readonly worker: boolean;
    readonly env: ImportMetaEnv;
  }
  interface HamurGlobOptions {
    import?: string;
    query?: string;
    base?: string;
    exhaustive?: boolean;
  }
  interface ImportMeta {
    glob<T = unknown>(patterns: string | string[], options: HamurGlobOptions & { eager: true }): Record<string, T>;
    glob<T = unknown>(patterns: string | string[], options?: HamurGlobOptions & { eager?: false }): Record<string, () => Promise<T>>;
  }
  interface ImportMetaEnv {
    readonly MODE: string;
    readonly DEV: boolean;
    readonly PROD: boolean;
    readonly SSR: boolean;
    readonly BASE_URL: string;
  }
}
