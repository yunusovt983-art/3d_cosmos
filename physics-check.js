// Map the catalog's named inputs to the original WebAssembly ABIs.
async function astro(method,...args){
  const api=await import('./blackhole-core.js');
  const [status,...values]=api[method](...args);
  if(status!==0)throw Error('domain');
  return values;
}
const adapters={
  async orbit(p){
    const {OrbitRun}=await import("./orbit-core.js");
    const run=new OrbitRun();
    try{const a=run.advance(p.day_tdb);if(a.length!==222)throw Error("epoch");return [a[6],a[16],a[59],a[219]]}finally{run.free()}
  },
  blackhole: p=>astro('radii',p.mass_kg,p.spin_m),
  stellar: p=>p.stellar_profile==='uniform-v1'&&astro('stellar'),
  geometry: p=>p.geometry_profile==='orbit-v1'&&astro('geometry'),
  async galaxy(p){
    const api=await import('./galaxy-core.js');
    const sun=api.sun_v1(p.time_myr);
    return [api.phase_v1(p.radius_kpc,p.time_myr),sun[0],sun[4]];
  },
  async magnetosphere(p){
    const api=await import('./magnetosphere-core.js');
    const v=api.respond(p.density_cm3,p.speed_kms,p.bt_nt,p.by_nt,p.bz_nt,p.temperature_k);
    return [v[0],v[1],v[5]];
  },
  async electrothermal(p){
    const api=await import('./electrothermal-core.js');
    const v=api.capacitor(p.material,p.grid,p.volts,p.seconds,p.cooling);
    if(v[0]!==1||v.length!==10+4*v[1]*v[2]*v[3])throw Error('shape');
    return [v[4]*1e12,v[6],v[7]];
  },
  async mhd(p){
    const api=await import('./mhd-core.js');
    const sim=new api.Discharge(p.mode,p.dt_ns===25);
    try{
      let values,index=0;
      while(!sim.done()){
        const f=sim.advance(7);
        if(!f.length)continue;
        if(f[0]!==1||f[1]!==index++||f.length!==29974)throw Error('frame');
        if(f[1]===p.frame)values=[f[21],f[4],f[8]];
      }
      if(index!==25||!values)throw Error('incomplete');
      return values;
    }finally{sim.free()}
  }
};
self.onmessage=async({data:{request,model}})=>{
  try{
    if(!Object.hasOwn(adapters,model.id)||model.abi!==(model.id==='magnetosphere'?0:1))throw Error('abi');
    self.postMessage({request,values:await adapters[model.id](model.input)});
  }catch{self.postMessage({request,error:'invalid_result'})}
};
