import "vue"

declare module "vue" {
  interface FormHTMLAttributes {
    toolname?: string | undefined
    tooldescription?: string | undefined
    toolautosubmit?: boolean | undefined
  }
  interface InputHTMLAttributes {
    toolparamdescription?: string | undefined
  }
  interface SelectHTMLAttributes {
    toolparamdescription?: string | undefined
  }
  interface TextareaHTMLAttributes {
    toolparamdescription?: string | undefined
  }
}
