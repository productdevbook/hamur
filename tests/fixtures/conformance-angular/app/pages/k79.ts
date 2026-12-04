import { Component, computed } from "@angular/core"
import { Form, injectAction } from "@hamur/adapter-angular"
import { k79Big, k79File, k79Go, k79Valid } from "#server"

@Component({
  imports: [Form],
  template: `<main>
    <h1>K79</h1>
    <p>Valid: {{ valid.state() ?? "none" }}</p>
    <p>
      Valid error: {{ valid.error()?.status ?? "none" }} {{ data()?.values?.email ?? "" }} {{ data()?.issues?.length ?? 0 }}
    </p>
    <p>Big: {{ big.state()?.length ?? 0 }}</p>
    <p>File: {{ file.state() ?? "none" }}</p>
    <form [hamurForm]="k79Valid"><input name="email" /><button>Check</button></form>
    <form [hamurForm]="k79Go"><button>Go</button></form>
    <form [hamurForm]="k79Big"><button>Big</button></form>
    <form [hamurForm]="k79File" encType="multipart/form-data"><input type="file" name="upload" /><button>Upload</button></form>
  </main>`,
})
export default class K79 {
  readonly k79Valid = k79Valid
  readonly k79Go = k79Go
  readonly k79Big = k79Big
  readonly k79File = k79File
  readonly valid = injectAction(k79Valid)
  readonly big = injectAction(k79Big)
  readonly file = injectAction(k79File)
  readonly data = computed(
    () => this.valid.error()?.data as { issues?: unknown[]; values?: { email?: string } } | undefined,
  )
}
