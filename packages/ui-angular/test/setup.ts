import '@angular/compiler'
import { beforeAll } from 'vitest'
import { parkPointer } from '../../../tests/ui/src/browser/parkPointer'

// Headless Chromium on Linux rests the pointer where the first fixture element renders
// (`tests/ui/browser-commands.mts`).
beforeAll(parkPointer)
