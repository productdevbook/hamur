// The shared programs hold many apps' pages and one route table cannot list them all: any path checks.
export {}
declare module "hamur/app" {
  interface HamurRoutePaths {
    "*": `/${string}`
  }
}
