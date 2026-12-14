import type { DiagnosticRow } from "./row.ts"
import { HAMUR_E4610 } from "./adapter-angular/HAMUR_E4610.ts"
import { HAMUR_E4611 } from "./adapter-angular/HAMUR_E4611.ts"

export { HAMUR_E4610, HAMUR_E4611 }

export const DIAGNOSTICS = {
  HAMUR_E4601: {
    title: "An Angular other than major 22 is installed",
    message:
      "@hamur/adapter-angular supports Angular 22: @angular/core {version} is installed in {rootDir}. Install it with: bun add {packages}",
    cause: "The app has an `@angular/core` of another major than 22, and the adapter compiles only Angular 22.",
    fix: "Install the packages the message lists with `bun add`.",
  },
  HAMUR_E4602: {
    title: "The @angular packages are at different versions",
    message:
      "@hamur/adapter-angular needs every @angular package at one version; found @angular/core {core} and {name} {version} in {rootDir}",
    cause: "One of the `@angular/*` packages the adapter lists is installed at another version than `@angular/core`.",
    fix: "Install every `@angular/*` package at the version of `@angular/core`.",
  },
  HAMUR_E4603: {
    title: "The installed typescript is outside the Angular compiler's range",
    message:
      '@hamur/adapter-angular needs typescript 6.0 for the Angular compiler (its range is "{range}"); typescript {version} is installed in {rootDir}. Install it with: bun add -d typescript@~6.0.3',
    cause:
      "The `typescript` the Angular compiler resolves does not satisfy the range that `@angular/compiler-cli` declares as its peer.",
    fix: "Run `bun add -d typescript@~6.0.3`.",
  },
  HAMUR_E4604: {
    title: "An Angular styleUrl needs the @hamur/css module",
    message:
      '{file}: styleUrl "{styleUrl}" needs the @hamur/css module: install @hamur/css and {preprocessor} and add "@hamur/css" to modules',
    cause:
      "A component's `styleUrl` is a Sass, Less or Stylus file, which needs a preprocessor, and `@hamur/css` is not in `modules`.",
    fix: 'Install `@hamur/css` and the preprocessor the message names, and add `"@hamur/css"` to `modules`.',
  },
  HAMUR_E4605: {
    title: "The Angular compiler reports problems in the app's components",
    message: "The Angular compiler reports problems:\n{problems}",
    cause:
      "The Angular compiler found an error in a component, a template or a program file, and the message lists each problem with its file and line.",
    fix: "Fix each problem the message lists.",
  },
  HAMUR_E4606: {
    title: "A tsconfig file cannot be read",
    message: "{file}: the tsconfig cannot be read: {text}",
    cause: "A `tsconfig.json` the Angular compiler reads has a syntax error or an unreadable `extends`.",
    fix: "Fix the file the message names.",
  },
  HAMUR_E4607: {
    title: "A client or server component has no file",
    message: "{name}.{kind}: there is no app/components/**/{name}.{kind}.ts file",
    cause:
      "A `.client` or `.server` component is used, and `app/components/` has no file of that name with that suffix.",
    fix: "Create `app/components/<name>.<kind>.ts`, or fix the name.",
  },
  HAMUR_E4608: {
    title: "A client or server component does not export a @Component class",
    message: "{file}: a .{kind} component must default-export a class with @Component",
    cause: "The file of a `.client` or `.server` component has no default export that is a class with `@Component`.",
    fix: "Default-export the component class from the file.",
  },
  HAMUR_E4609: {
    title: "A component with a :not() selector cannot be a client or server wrapper",
    message: "a selector with :not() cannot be a wrapper: {selectors}",
    cause:
      "A `.client` or `.server` component's selector uses `:not()`, which the wrapper component the adapter generates cannot copy.",
    fix: "Write the selector as an element name, attributes and classes.",
  },
  HAMUR_E4610: {
    title: "An Angular inject function or component of Hamur is used outside a Hamur app",
    message: HAMUR_E4610,
    cause:
      "An inject function of `@hamur/adapter-angular` (`injectRoute`, `injectData`, \u2026), an `Island`, a `ServerIsland` or a `Link` to a named route runs in an injector or a component tree that Hamur did not create, so the app's providers are not there.",
    fix: "Call it in a page, layout or component that Hamur renders, in its constructor or a field initializer; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4611: {
    title: "A Angular Link to a named route is rendered in an island",
    message: HAMUR_E4611,
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
  HAMUR_E4612: {
    title: "An Angular package in the workspace is not compiled ahead of time",
    message:
      "{package}: {file} has Angular decorators but is not compiled ahead of time; list @angular/core in the dependencies or peerDependencies of {manifest}",
    cause:
      "A source package of the workspace has a component, directive, pipe, module or service, but its `package.json` names `@angular/core` only in `devDependencies` or not at all, so the adapter does not compile its files and the browser would run them without Angular's compiler.",
    fix: "Add `@angular/core` to the `peerDependencies` of that package.",
  },
  HAMUR_E4613: {
    title: "The Angular sources are on two drives",
    message:
      "The Angular compiler takes one rootDir and none holds both {first} and {second}, which are on different drives",
    cause:
      "The app, the library folders of its layers or the Angular packages it links in source are on more than one drive, and Angular emits a reference to a symbol only inside one `rootDir`.",
    fix: "Build the app on the drive of the packages it links in source, or move them to the drive of the app.",
  },
} as const satisfies Record<string, DiagnosticRow>
