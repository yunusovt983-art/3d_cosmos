const main=document.querySelector('main'),info=document.querySelector('#info');
function add(parent,tag,text=''){
  const node=document.createElement(tag);
  node.textContent=text;parent.append(node);return node;
}
function card(model){
  const element=add(main,'article');element.id=model.id;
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
  add(footer,'a','Открыть стенд ↗').href=model.page;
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
      task=new Worker('./physics-check.js',{type:'module'});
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
  const catalog=await (await fetch('./physics-catalog.json')).json();
  if(catalog.schema_version!==1)throw Error('schema');
  info.textContent='Версия '+catalog.release+' · '+catalog.models.length+' модели · контрольные расчёты Rust / WebAssembly';
  for(const m of catalog.models)card(m);
}catch{info.textContent='Каталог недоступен или имеет несовместимую версию.'}
