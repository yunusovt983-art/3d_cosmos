import {Discharge, memoryBytes, wasmBytes} from './mhd-core.js';
let sim, id, serial=0, bytes=0;
function release() {
  sim?.free();
  sim=null;
}
self.onmessage=({data:r})=>{
  try {
    if(r.type==='start'){
      release();
      id=r.id; serial=0; bytes=0;
      if(wasmBytes>512*1024 || typeof r.fine!=='boolean')throw Error('ABI');
      sim=new Discharge(r.mode,r.fine);
      postMessage({type:'ready',id,wasmBytes,memory:memoryBytes()});
      return;
    }
    if(r.id!==id)return;
    if(r.type==='stop'){
      release();
      postMessage({type:'stopped',id});
      return;
    }
    if(!sim || r.type!=='next')throw Error('sequence');
    const start=performance.now();
    const frame=sim.advance(7);
    const ms=performance.now()-start;
    const memory=memoryBytes();
    bytes+=frame.byteLength;
    if(ms>500 || memory>64*1024*1024 || bytes>8*1024*1024)throw Error('budget');
    if(frame.length && (frame.length!==22+2304*13 || frame[0]!==1 ||
      frame[1]!==serial++ || !frame.every(Number.isFinite)))throw Error('frame');
    const done=sim.done();
    if(done && serial!==25)throw Error('incomplete');
    if(done)release();
    postMessage({type:'packet',id,frame,done,ms,memory,bytes},[frame.buffer]);
  }catch(e){
    release();
    postMessage({type:'failure',id,error:String(e)});
  }
};
