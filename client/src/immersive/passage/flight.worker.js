import { createFlight } from './flight';

let flight = null;

onmessage = ({ data: [name, ...values] }) => {
  if (name === 'start') {
    flight = createFlight(...values, (ms) => postMessage(ms));
    postMessage(Boolean(flight));
  } else flight?.[name](...values);
};
