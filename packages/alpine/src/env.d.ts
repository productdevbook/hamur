declare module "#hamur/alpine/entrypoint" {
  /** The file of `alpine.entrypoint`, imported on `app:mounted`; `undefined` without the option. */
  export const entrypoint:
    (() => Promise<{ default: (Alpine: import("alpinejs").Alpine) => void | Promise<void> }>) | undefined
}
