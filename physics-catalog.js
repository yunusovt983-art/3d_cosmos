const main=document.querySelector('main'),info=document.querySelector('#info');
function add(parent,tag,text=''){
  const node=document.createElement(tag);
  node.textContent=text;parent.append(node);return node;
}
function card(model){
  const element=add(main,'article');element.id=model.id+"-"+model.scenario_id;
  const header=add(element,'header');
  add(header,'small','v'+model.model_version+' / ABI '+model.abi);
  const state=add(header,'output','Эталон');
  add(element,'h2',model.title);add(element,'p',model.scenario);
  const table=add(element,'table'), row=add(table,'tr');
  for(const name of ['Величина','Эталон','WASM'])add(row,'td',name);
  const cells=model.reference.map(r=>{
    const tr=add(table,'tr');
    add(tr,'td',r.key+' · '+r.unit);
    add(tr,'td',r.value.toPrecision(7));
    return add(tr,'td','—');
  });
  const footer=add(element,'footer'),button=add(footer,'button','Проверить');
  const url=new URL(model.page,location.href);
  if(model.id==='blackhole'||model.id==='geometry')url.searchParams.set('case',model.scenario_id);
  add(footer,'a','Открыть стенд ↗').href=url;
  let task=null,token=0,timer;
  function end(status,text){
    token++;clearTimeout(timer);task?.terminate();task=null;
    element.dataset.state=status;state.textContent=text;button.textContent='Повторить';
  }
  button.onclick=()=>{
    if(task){end('cancelled','Отменено');return}
    const request=++token;
    for(const cell of cells)cell.textContent='—';
    state.textContent='Расчёт…';element.dataset.state='running';button.textContent='Отменить';
    try{
      task=new Worker('./physics-check.js?v=1.2.0',{type:'module'});
      task.onmessage=({data})=>{
        if(request!==token || data.request!==request)return;
        if(!data.values)return end('error','Ошибка расчёта');
        const ok=data.values.length===cells.length && model.reference.every((r,i)=>
          Number.isFinite(data.values[i]) && Math.abs(data.values[i]-r.value)<=r.atol);
        cells.forEach((c,i)=>c.textContent=data.values[i]?.toPrecision(7)??'—');
        end(ok?'passed':'error',ok?'Совпадает':'Расхождение');
      };
      task.onerror=()=>{if(token===request)end('error','Worker недоступен')};
      timer=setTimeout(()=>end('error','Время истекло'),90000);
      task.postMessage({request,model});
    }catch{end('error','Ошибка запуска')}
  };
}
try{
  const load=async file=>(await fetch(file+'?v=1.2.0')).json();
  const [catalog,profile]=await Promise.all([load('physics-catalog.json'),load('physics-profile.json')]);
  if(catalog.schema_version!==2||catalog.release!=='1.2.0')throw Error('schema');
  const required=new Set(Object.entries(profile).flatMap(([id,p])=>p.required.map(k=>id+'-'+k)));
  for(const m of catalog.models){
    const p=profile[m.id];
    if(!required.delete(m.id+'-'+m.scenario_id)||p.abi!==m.abi||p.version!==m.model_version||
       p.inputs.length!==Object.keys(m.input).length||!p.inputs.every(k=>Object.hasOwn(m.input,k))||
       p.adapter!==m.adapter||p.kernel!==m.kernel||p.fields.length!==m.reference.length||
       !m.reference.every((r,i)=>p.fields[i][0]===r.key&&p.fields[i][1]===r.unit&&
          Number.isFinite(r.value)&&Number.isFinite(r.atol)&&r.atol>0)||
       !/^[a-z0-9-]+\.html(#[a-z0-9-]+)?$/.test(m.page))throw Error('profile');
  }
  if(required.size)throw Error('missing');
  info.textContent='Версия '+catalog.release+' · моделей '+Object.keys(profile).length+' · сценариев '+catalog.models.length+' · Rust / WebAssembly';
  for(const m of catalog.models)card(m);
}catch{info.textContent='Каталог недоступен или имеет несовместимую версию.'}
