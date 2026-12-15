import { diagnostic, DiagnosticError } from "hamur/kit"
import { HAMUR_E5719 } from "../diagnostics/HAMUR_E5719.ts"
import { HAMUR_E5721 } from "../diagnostics/HAMUR_E5721.ts"
import { HAMUR_E5723 } from "../diagnostics/HAMUR_E5723.ts"
import { HAMUR_E5725 } from "../diagnostics/HAMUR_E5725.ts"
import { HAMUR_E5727 } from "../diagnostics/HAMUR_E5727.ts"
import { HAMUR_E5729 } from "../diagnostics/HAMUR_E5729.ts"
import { HAMUR_W5720 } from "../diagnostics/HAMUR_W5720.ts"
import { HAMUR_W5722 } from "../diagnostics/HAMUR_W5722.ts"
import { HAMUR_W5724 } from "../diagnostics/HAMUR_W5724.ts"
import { HAMUR_W5726 } from "../diagnostics/HAMUR_W5726.ts"
import { HAMUR_W5728 } from "../diagnostics/HAMUR_W5728.ts"
import { HAMUR_W5730 } from "../diagnostics/HAMUR_W5730.ts"

export interface FontProblem {
  error: DiagnosticError
  warning: string
}

export const downloadFailed = (url: string, cause: string): FontProblem => ({
  error: new DiagnosticError(HAMUR_E5719, { url, cause }),
  warning: diagnostic(HAMUR_W5720, { url, cause }),
})

export const providerFailed = (provider: string, name: string, cause: string): FontProblem => ({
  error: new DiagnosticError(HAMUR_E5721, { provider, name, cause }),
  warning: diagnostic(HAMUR_W5722, { provider, name, cause }),
})

export const noProvider = (name: string): FontProblem => ({
  error: new DiagnosticError(HAMUR_E5723, { name }),
  warning: diagnostic(HAMUR_W5724, { name }),
})

export const cffNotSubset = (family: string): FontProblem => ({
  error: new DiagnosticError(HAMUR_E5725, { family }),
  warning: diagnostic(HAMUR_W5726, { family }),
})

export const gvarNotSubset = (family: string): FontProblem => ({
  error: new DiagnosticError(HAMUR_E5727, { family }),
  warning: diagnostic(HAMUR_W5728, { family }),
})

export const noCmap = (family: string): FontProblem => ({
  error: new DiagnosticError(HAMUR_E5729, { family }),
  warning: diagnostic(HAMUR_W5730, { family }),
})
