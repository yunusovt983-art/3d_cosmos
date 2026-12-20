import { capacitor } from './electrothermal-core.js';
self.onmessage = ({ data: { id, args } }) => {
  try {
    const values = capacitor(...args);
    self.postMessage({ id, values }, [values.buffer]);
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
