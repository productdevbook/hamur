// The types of the matchers `./matchers.ts` registers. Kept out of that module: the adapters import
// it to reinstall the matchers, and their type-checks also load jest-dom's `Assertion<R, T>`
// augmentation, which this one cannot extend alongside.
declare module 'vitest' {
  interface Assertion<T = any> {
    toBeInaccessible(): T
    toWarnDev(expected?: string | RegExp | false | Array<string | RegExp | false>): any
    toErrorDev(expected?: string | RegExp | false | Array<string | RegExp | false>): any
    toHaveComputedStyle(expected: Record<string, string>): T
  }
}
