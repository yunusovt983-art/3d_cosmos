import {OrbitRun} from './orbit-core.js';
const run = new OrbitRun();
let latest;
self.onmessage = ({data}) => {
  latest = data;
  function batch() {
    if (data !== latest) return;
    try {
      const frame = run.advance(data.day);
      if (!frame.length) return setTimeout(batch, 0);
      if (frame.length !== 222 || !frame.every(Number.isFinite)) throw Error('frame');
      self.postMessage({...data, frame}, [frame.buffer]);
    } catch { self.postMessage({...data, error:true}); }
  }
  batch();
};
