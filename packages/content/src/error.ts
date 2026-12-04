import { DiagnosticError } from "hamur/kit"

/** An error whose message is already final; a loader's other errors get `content: loader "<name>" failed:`. */
export class ContentError extends DiagnosticError {}
