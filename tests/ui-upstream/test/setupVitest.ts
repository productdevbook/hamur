import { beforeAll, vi } from 'vitest';
// eslint-disable-next-line import/no-relative-packages
import { parkPointer } from '../../ui/src/browser/parkPointer';
import setupVitest from '@mui/internal-test-utils/setupVitest';
// eslint-disable-next-line import/no-relative-packages
import '../react/test/addVitestMatchers';
import '@testing-library/jest-dom/vitest';
import { reset as resetBuiltError } from '@hamur/ui-utils/error';
import { resetAnimationFrameScheduler as resetBuiltScheduler } from '@hamur/ui-utils/useAnimationFrame';

declare global {
  // eslint-disable-next-line vars-on-top
  var BASE_UI_ANIMATIONS_DISABLED: boolean;
}

let resetSourceError = () => {};
let resetSourceScheduler = () => {};

setupVitest();

// Headless Chromium on Linux rests the pointer where the first fixture element renders
// (`tests/ui/browser-commands.mts`).
beforeAll(parkPointer);

beforeAll(async () => {
  // In compiler tests with workspace aliases disabled, the source module and package entry
  // can be loaded as separate instances, so reset the source copy too.
  // eslint-disable-next-line import/no-relative-packages
  ({ reset: resetSourceError } = await import('../../../packages/ui-utils/src/error'));
  ({ resetAnimationFrameScheduler: resetSourceScheduler } = await import(
    // eslint-disable-next-line import/no-relative-packages
    '../../../packages/ui-utils/src/useAnimationFrame'
  ));
});

afterEach(() => {
  vi.resetAllMocks();
  globalThis.BASE_UI_ANIMATIONS_DISABLED = true;
  // `warn` and `error` share one log-once store, so this also clears deduplicated warnings.
  resetBuiltError();
  resetSourceError();
  // Drop animation frame callbacks that were scheduled but never ran (e.g. under fake timers torn
  // down before the frame fired). The scheduler is process-global, so without this they would leak
  // into a later test and run there against stale state.
  resetBuiltScheduler();
  resetSourceScheduler();
});

globalThis.BASE_UI_ANIMATIONS_DISABLED = true;

if (typeof window !== 'undefined' && window?.navigator?.userAgent?.includes('jsdom')) {
  globalThis.requestAnimationFrame = (cb) => {
    setTimeout(() => cb(0), 0);
    return 0;
  };
}
