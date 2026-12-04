import type {} from "hamur/app";
type PublicRuntimeConfig = {
  apiBase: import("hamur").EnvValue<"API_BASE">;
  feature: import("hamur").EnvValue<"FEATURE">;
  theme: string;
  name: string;
  nested: {
    a: number;
    b: number;
  };
};
type RuntimeConfig = {
  apiSecret: import("hamur").EnvValue<"API_SECRET">;
} & { public: PublicRuntimeConfig };
declare module "hamur/app" {
  interface HamurPublicRuntimeConfig extends PublicRuntimeConfig {}
  interface HamurRuntimeConfig extends RuntimeConfig {}
}
export {};
