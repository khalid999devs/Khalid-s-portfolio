import { inkOf } from '../../components/Letter/ink';
import { sortPixels } from './picture';
import { sheetOf } from './sheet';

const WORK = { sortPixels, sheetOf, inkOf };

onmessage = ({ data: [name, ...values] }) => {
  const made = WORK[name](...values);
  postMessage(made, made ? [made.buffer] : []);
};
