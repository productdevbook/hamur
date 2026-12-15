import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E6501: {
    title: "mountSuspended props are not JSON",
    message: "@hamur/test-utils: mountSuspended props must be JSON values; {problem}",
    cause:
      "The props of `mountSuspended` are sent to the browser, and a value in them is not JSON, such as a function, a Date or a cycle.",
    fix: "Pass JSON values, or mock the function.",
  },
  HAMUR_E6502: {
    title: "createRouteStub has a component value",
    message: "@hamur/test-utils: mountSuspended needs module paths in createRouteStub; {value} has a component value",
    cause:
      "A route stub of `createRouteStub` holds a component, and the component is mounted in a browser and cannot be sent as a value.",
    fix: "Pass the module path of the component.",
  },
  HAMUR_E6503: {
    title: "mountSuspended has a component value",
    message:
      '@hamur/test-utils: mountSuspended needs a module path such as "app/components/Counter.vue"; a component value cannot be sent to the browser',
    cause: "`mountSuspended` got a component value, and the page it mounts into is a browser that cannot receive one.",
    fix: "Pass the module path of the component.",
  },
  HAMUR_E6504: {
    title: "A component mock is a factory",
    message:
      '@hamur/test-utils: mountSuspended cannot send the factory of mockComponent({label}) to the browser; pass a module path: mockComponent({label}, "test/mocks/{file}")',
    cause: "`mockComponent` was given a factory, which cannot be sent to the browser that `mountSuspended` mounts in.",
    fix: "Pass the module path of a file that default-exports the mock.",
  },
} as const satisfies Record<string, DiagnosticRow>
