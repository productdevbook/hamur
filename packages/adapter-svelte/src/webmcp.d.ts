import "svelte/elements"

declare module "svelte/elements" {
  interface HTMLFormAttributes {
    toolname?: string | undefined | null
    tooldescription?: string | undefined | null
    toolautosubmit?: boolean | undefined | null
  }
  interface HTMLInputAttributes {
    toolparamdescription?: string | undefined | null
  }
  interface HTMLSelectAttributes {
    toolparamdescription?: string | undefined | null
  }
  interface HTMLTextareaAttributes {
    toolparamdescription?: string | undefined | null
  }
}
