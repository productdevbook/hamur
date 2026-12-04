import type { Signalish } from "preact"

declare module "preact" {
  interface FormHTMLAttributes<T extends EventTarget = HTMLFormElement> {
    toolname?: Signalish<string | undefined>
    tooldescription?: Signalish<string | undefined>
    toolautosubmit?: Signalish<boolean | undefined>
  }
  interface PartialInputHTMLAttributes<T extends EventTarget> {
    toolparamdescription?: Signalish<string | undefined>
  }
  interface PartialSelectHTMLAttributes<T extends EventTarget> {
    toolparamdescription?: Signalish<string | undefined>
  }
  interface TextareaHTMLAttributes<T extends EventTarget = HTMLTextAreaElement> {
    toolparamdescription?: Signalish<string | undefined>
  }
}
