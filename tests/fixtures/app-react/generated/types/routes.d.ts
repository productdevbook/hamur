export {};
declare module "hamur/app" {
  interface HamurRoutes {
    "config": {};
    "guarded": {};
    "index": {};
    "runtime": {};
    "spa": {};
  }
  interface HamurRoutePaths {
    "config": `/config`;
    "guarded": `/guarded`;
    "index": `/`;
    "runtime": `/runtime`;
    "spa": `/spa`;
    "server /api/runtime-config": `/api/runtime-config`;
  }
  interface HamurLinkProtocols {
    "http": true;
    "https": true;
    "mailto": true;
    "tel": true;
    "sms": true;
  }
}
