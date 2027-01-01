import { inkOf } from '../../components/Letter/ink';
import { sortPixels } from './picture';
import { sheetOf } from './sheet';

const WORK = { sortPixels, sheetOf, inkOf };

/** Sorts thousands of dots in a worker, so no picture of the page waits for it. Without one it happens here. */
export const sorted = (name, ...values) =>
  new Promise((done) => {
    const here = () => done(WORK[name](...values));
    if (!globalThis.Worker) return here();
    const worker = new Worker(new URL('./sorting.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      worker.terminate();
      done(data);
    };
    worker.onerror = () => {
      worker.terminate();
      here();
    };
    return worker.postMessage([name, ...values]);
  });
