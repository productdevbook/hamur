import "@solidjs/web/jsx-runtime"

declare module "@solidjs/web/jsx-runtime" {
  namespace JSX {
    interface FormHTMLAttributes<T> {
      toolname?: string
      tooldescription?: string
      toolautosubmit?: boolean
    }
    interface InputHTMLAttributes<T> {
      toolparamdescription?: string
    }
    interface SelectHTMLAttributes<T> {
      toolparamdescription?: string
    }
    interface TextareaHTMLAttributes<T> {
      toolparamdescription?: string
    }
  }
}
