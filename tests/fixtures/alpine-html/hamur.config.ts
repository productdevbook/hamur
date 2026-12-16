import alpine from "@hamur/alpine"

export default { framework: "html", use: [alpine({ entrypoint: "./app/alpine.ts" })] }
