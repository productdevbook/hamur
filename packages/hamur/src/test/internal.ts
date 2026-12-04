export { mountServer, type MountDocument, type MountServer } from "./mount.ts"
export { useTestLoader, type TestLoader } from "./loader.ts"
export { firstValue, isRouteStub } from "./route-stub.ts"
export { componentMocks, mockComponentFile, type ComponentMock } from "./component-mocks.ts"

export type PropsOf<C, Props = Record<string, unknown>> = unknown extends C ? Record<string, unknown> : Props
