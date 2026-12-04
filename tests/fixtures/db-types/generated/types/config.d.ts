import type {} from "hamur/app";
type PublicRuntimeConfig = {};
type RuntimeConfig = {} & { public: PublicRuntimeConfig };
declare module "hamur/app" {
  interface HamurPublicRuntimeConfig extends PublicRuntimeConfig {}
  interface HamurRuntimeConfig extends RuntimeConfig {}
}
export {};
