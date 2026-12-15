declare module "*.png" {
  const url: string;
  export default url;
}
declare module "*.jpg" {
  const url: string;
  export default url;
}
declare module "*.jpeg" {
  const url: string;
  export default url;
}
declare module "*.gif" {
  const url: string;
  export default url;
}
declare module "*.webp" {
  const url: string;
  export default url;
}
declare module "*.avif" {
  const url: string;
  export default url;
}
declare module "*.svg" {
  const url: string;
  export default url;
}
declare module "*.ico" {
  const url: string;
  export default url;
}
declare module "*.bmp" {
  const url: string;
  export default url;
}
declare module "*.woff" {
  const url: string;
  export default url;
}
declare module "*.woff2" {
  const url: string;
  export default url;
}
declare module "*.ttf" {
  const url: string;
  export default url;
}
declare module "*.otf" {
  const url: string;
  export default url;
}
declare module "*.eot" {
  const url: string;
  export default url;
}
declare module "*.mp4" {
  const url: string;
  export default url;
}
declare module "*.webm" {
  const url: string;
  export default url;
}
declare module "*.ogg" {
  const url: string;
  export default url;
}
declare module "*.mp3" {
  const url: string;
  export default url;
}
declare module "*.wav" {
  const url: string;
  export default url;
}
declare module "*.flac" {
  const url: string;
  export default url;
}
declare module "*.aac" {
  const url: string;
  export default url;
}
declare module "*.pdf" {
  const url: string;
  export default url;
}
declare module "*.apng" {
  const url: string;
  export default url;
}
declare module "*.jfif" {
  const url: string;
  export default url;
}
declare module "*.pjpeg" {
  const url: string;
  export default url;
}
declare module "*.pjp" {
  const url: string;
  export default url;
}
declare module "*.cur" {
  const url: string;
  export default url;
}
declare module "*.jxl" {
  const url: string;
  export default url;
}
declare module "*.opus" {
  const url: string;
  export default url;
}
declare module "*.mov" {
  const url: string;
  export default url;
}
declare module "*.m4a" {
  const url: string;
  export default url;
}
declare module "*.vtt" {
  const url: string;
  export default url;
}
declare module "*.webmanifest" {
  const url: string;
  export default url;
}
declare module "*?raw" {
  const text: string;
  export default text;
}
declare module "*?url" {
  const text: string;
  export default text;
}
declare module "*?inline" {
  const text: string;
  export default text;
}
declare module "*?script" {
  const script: import("hamur/app").PageScript;
  export default script;
}
declare module "*?meta" {
  const meta: import("hamur").ImageMeta;
  export default meta;
}
declare module "*?placeholder" {
  const url: string;
  export default url;
}
declare module "*?worker" {
  const W: { new (options?: WorkerOptions): Worker };
  export default W;
}
declare module "*?sharedworker" {
  const W: { new (options?: string | WorkerOptions): SharedWorker };
  export default W;
}
declare module "*?worker&inline" {
  const W: { new (options?: WorkerOptions): Worker };
  export default W;
}
declare module "*?sharedworker&inline" {
  const W: { new (options?: string | WorkerOptions): SharedWorker };
  export default W;
}
declare module "*?worker&url" {
  const url: string;
  export default url;
}
declare module "*?sharedworker&url" {
  const url: string;
  export default url;
}
declare module "*.wasm?init" {
  const init: (imports?: WebAssembly.Imports) => Promise<WebAssembly.Instance>;
  export default init;
}
declare module "*.wasm?module" {
  const module: WebAssembly.Module;
  export default module;
}
declare module "*.wasm?url" {
  const url: string;
  export default url;
}
declare module "*.svg?component" {
  const component: import("solid-js").Component<import("@solidjs/web").JSX.SvgSVGAttributes<SVGSVGElement> & { title?: string }>;
  export default component;
}
declare module "*.css";
