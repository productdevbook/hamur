import type { DiagnosticRow } from "./row.ts"
import { HAMUR_E6504 } from "./test-utils/HAMUR_E6504.ts"
import { HAMUR_E6503 } from "./test-utils/HAMUR_E6503.ts"
import { HAMUR_E6502 } from "./test-utils/HAMUR_E6502.ts"
import { HAMUR_E6501 } from "./test-utils/HAMUR_E6501.ts"

export { HAMUR_E6501, HAMUR_E6502, HAMUR_E6503, HAMUR_E6504 }

export const DIAGNOSTICS = {
  HAMUR_E6501: {
    title: "mountSuspended props are not JSON",
    message: HAMUR_E6501,
    cause:
      "The props of `mountSuspended` are sent to the browser, and a value in them is not JSON, such as a function, a Date or a cycle.",
    fix: "Pass JSON values, or mock the function.",
  },
  HAMUR_E6502: {
    title: "createRouteStub has a component value",
    message: HAMUR_E6502,
    cause:
      "A route stub of `createRouteStub` holds a component, and the component is mounted in a browser and cannot be sent as a value.",
    fix: "Pass the module path of the component.",
  },
  HAMUR_E6503: {
    title: "mountSuspended has a component value",
    message: HAMUR_E6503,
    cause: "`mountSuspended` got a component value, and the page it mounts into is a browser that cannot receive one.",
    fix: "Pass the module path of the component.",
  },
  HAMUR_E6504: {
    title: "A component mock is a factory",
    message: HAMUR_E6504,
    cause: "`mockComponent` was given a factory, which cannot be sent to the browser that `mountSuspended` mounts in.",
    fix: "Pass the module path of a file that default-exports the mock.",
  },
} as const satisfies Record<string, DiagnosticRow>
