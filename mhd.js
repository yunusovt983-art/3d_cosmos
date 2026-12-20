// Presentation only. All live diagnostics and voxels come from the Rust worker.
const names=['Full','Resistive','LeadOnly','Weak','Reverse'];
const channels=[
  ['Электроны',2,'К'],['Тяжёлые частицы',1,'К'],['Ионизация',0,''],
  ['Скорость',4,'м/с'],['Плотность тока',8,'А/м²'],['Сила Лоренца',9,'Н/м³'],
  ['Собственное B',10,'Тл'],['Индукционное E',3,'В/м']
];
const fmt=(n,d=3)=>n.toLocaleString('ru-RU',{maximumFractionDigits:d});
function archived(text,mode,fine){
  const frames=text.trim().split(/\r?\n/).slice(1).map(s=>s.split(','))
    .filter(r=>r[0]===names[mode] && +r[1]===(fine?25:50)).map((r,i)=>{
      const v=r.map(Number);
      const f=[1,i,v[2],v[5],v[8],v[9],v[11],v[12],v[13],+(r[4]==='true'),v[17],v[18],
        v[14],v[6],v[7],v[10],v[15],v[19],v[20],v[16]*1e-6,v[21],v[3]<=v[2]?v[3]:-1];
      if(!f.every(Number.isFinite)||v[2]!==i/2)throw Error('CSV');
      return f;
    });
  if(frames.length!==25)throw Error('CSV');
  return frames;
}
function drawMap(canvas,frame,map,axis,depth){
  const shape=[16,12,12], [a,b]=[[1,2],[0,2],[0,1]][axis];
  const w=shape[a],h=shape[b],size=42, ctx=canvas.getContext('2d');
  canvas.width=w*size;canvas.height=h*size;
  const [,slot,unit]=channels[map];
  const value=i=>slot===10?Math.hypot(frame[i+10],frame[i+11],frame[i+12]):frame[i+slot];
  const min=slot===1||slot===2?300:0;
  let max=min;
  for(let i=22;i<frame.length;i+=13)max=Math.max(max,value(i));
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const xyz=[];xyz[axis]=depth;xyz[a]=i;xyz[b]=j;
    const k=22+13*(xyz[0]+16*(xyz[1]+12*xyz[2]));
    const t=Math.sqrt(Math.max(0,value(k)-min)/(max-min||1));
    const ramp=[[10,20,45],[57,57,138],[168,67,156],[252,120,77],[255,238,167]];
    const n=Math.min(3,Math.floor(t*4));
    const rgb=ramp[n].map((c,r)=>Math.round(c+(ramp[n+1][r]-c)*(4*t-n)));
    ctx.fillStyle='rgb('+rgb.join(',')+')';
    ctx.fillRect(i*size,j*size,size,size);
    const u=frame[k+5+a],v=frame[k+5+b],speed=Math.hypot(u,v);
    if(speed>0.04){
      ctx.save();ctx.translate((i+.5)*size,(j+.5)*size);ctx.rotate(Math.atan2(v,u));
      const len=5+11*Math.min(1,speed/8);
      ctx.strokeStyle=t>.65?'#0c1932':'#a2f5ed';ctx.lineWidth=1.6;
      ctx.beginPath();ctx.moveTo(-len,0);ctx.lineTo(len,0);ctx.lineTo(len-5,-4);
      ctx.moveTo(len,0);ctx.lineTo(len-5,4);ctx.stroke();ctx.restore();
    }
  }
  return min+' → '+(max>0 && (max<.01 || max>1e5)?max.toExponential(3):fmt(max,5))+' '+unit;
}
class MhdLab extends HTMLElement{
  connectedCallback(){
    const root=this.shadowRoot||this.attachShadow({mode:'open'});
    root.innerHTML=`
<style>
:host{display:block;color:#eaf1fc;font:15px/1.5 system-ui,sans-serif;scroll-margin-top:85px}
*{box-sizing:border-box}article{padding:clamp(16px,3vw,40px);background:linear-gradient(130deg,#171c35,#0b1524);border:1px solid #35415c;border-radius:22px}
header,.line{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
small{font:600 12px monospace;letter-spacing:.11em;color:#ffb184}
h3{font-size:clamp(23px,3vw,36px);line-height:1.15;letter-spacing:-.03em;margin:10px 0}
p,label,summary,footer{color:#b4c6de}p{margin:8px 0 18px}
select,button{background:#1b304a;color:#fff;font:inherit;border:1px solid #465874;padding:8px;border-radius:9px;cursor:pointer;max-width:100%}
button:disabled,select:disabled{opacity:.5;cursor:default}
#run{background:#83eed7;color:#09192c;font-weight:600}
section{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:24px;margin-top:22px}
canvas{display:block;width:100%;margin:12px auto;cursor:zoom-in;max-height:490px;object-fit:contain;background:#0a142d;border-radius:10px}
canvas:fullscreen{max-height:none;cursor:zoom-out}
input{width:100%;accent-color:#80ecd7;margin:12px 0}
output,b{color:#85ecd9;font-variant-numeric:tabular-nums}
#metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:12px 0}
#metrics div{background:#192941;border-radius:8px;padding:9px;color:#acc3d8;font-size:13px}
b{display:block;font-size:clamp(15px,1.6vw,19px);font-weight:550}
#trace{display:flex;align-items:end;gap:3px;height:93px;margin:12px 0 4px;background:linear-gradient(90deg,#29304a 50%,#111d31 50%)}
#trace button{flex:1;background:#76d6c6;border:none;border-radius:2px 2px 0 0;padding:0;min-height:3px}
#trace button[aria-current=true]{background:#ff935a}
footer{padding-top:12px;border-top:1px solid #354662;font:13px/1.6 monospace}
summary{cursor:pointer;margin-top:14px}
[hidden]{display:none!important}
@media(max-width:740px){section{grid-template-columns:1fr}select,button{font-size:14px}.line{justify-content:flex-start}}
</style>
<article>
<header><small>ЛАБОРАТОРИЯ / 02 · МГД</small><output id="state" role="status"></output></header>
<h3>Почему дуга горит после выключения?</h3>
<p>Источник выключается после 6 мкс. Сравните ток в замкнутом контуре и в режиме без индукции. Разверните внешнее поле и проследите, куда смещается плазма.</p>
<div class="line"><label>Режим <select id="mode">
<option>Полный контур · 36 В</option><option>Без индукции</option><option>Только L вывода</option><option>Слабый · 14 В</option><option>Разворот B</option></select></label>
<label>Шаг <select id="dt"><option>50 нс</option><option>25 нс</option></select></label>
<button id="run">Рассчитать в WASM</button><button id="stop" disabled>Стоп</button>
<button id="csv">Архив CSV</button></div>
<section>
<div>
<div id="spatial">
<div class="line"><select aria-label="Поле" id="map">${channels.map(([t])=>'<option>'+t+'</option>').join('')}</select>
<select id="axis" aria-label="Плоскость"><option>YZ</option><option>XZ</option><option selected>XY</option></select>
<output id="layer"></output></div>
<canvas id="field" role="button" tabindex="0" aria-label="Карта сечения плазмы, открыть на весь экран"></canvas>
<label>Срез <input type="range" id="depth" min="1" max="12" value="7"></label>
<div id="scale"></div><p>От тёмного к светлому · корневая шкала по объёму. Стрелки показывают скорость газа в плоскости среза.</p>
</div>
<p id="notice"></p>
</div>
<div>
<div class="line"><output id="time"></output><button id="play">▶ Пуск</button></div>
<input aria-label="Кадр" type="range" id="at" min="0" max="24" value="13">
<div>Ток по кадрам · А</div><div id="trace"></div>
<div class="line"><span>0</span><span>6 · отключение</span><span>12 мкс</span></div>
<div id="metrics"></div>
<footer></footer>
</div>
</section>
<details><summary>Область применимости и шкалы</summary>
<p>Учебная квазистатическая модель при малом магнитном числе Рейнольдса. Зазор 2 × 1,5 × 1,5 мм, 16 × 12 × 12 ячеек. Внешнее поле +150 мТл или −150 мТл. Две температуры, ионизация и рекомбинация, течение под действием силы Лоренца, нагрев электродов. Карта B показывает собственное поле. Индукционное E относится к началу шага, B к концу. Температуры и поля в карточках показывают максимумы по объёму.</p>
<p>Все 25 кадров отделены на 0,5 мкс. Архив содержит только численные ряды. Шаг 25 нс доступен в полном режиме. Остаток баланса отслеживает дискретный расчёт. Чувствительность к сетке и параметрам газа ограничивает точность.</p>
</details></article>`;
    const q=s=>root.querySelector(s), mode=q('#mode'),dt=q('#dt'),at=q('#at'),depth=q('#depth'),
      axis=q('#axis'),map=q('#map'),canvas=q('canvas'),status=q('#state');
    let frames=[],id=0,reason='',playing;
    const pause=()=>{clearInterval(playing);playing=null;q('#play').textContent='▶ Пуск'};
    const end=()=>{clearTimeout(this.watch);this.worker?.terminate();this.worker=null;q('#stop').disabled=true};
    const reset=()=>{
      ++id;pause();end();frames=[];reason='';at.value=13;render();
      return id;
    };
    this.cleanup=()=>{++id;pause();end();this.observer?.disconnect()};
    function render(){
      const n=frames.length;
      at.disabled=q('#play').disabled=!n;
      const i=Math.min(+at.value,n-1),f=frames[i];
      const spatial=f?.length>22;
      q('#spatial').hidden=!spatial;
      q('#notice').hidden=spatial;
      q('#notice').textContent=reason||'Идёт подготовка пространственного расчёта…';
      q('#trace').replaceChildren();q('#metrics').replaceChildren();q('footer').textContent='';q('#time').textContent='';
      if(!f)return;
      if(spatial){
        q('#layer').textContent='XYZ'[axis.selectedIndex]+' · '+depth.value+'/'+depth.max;
        q('#scale').textContent=drawMap(canvas,f,map.selectedIndex,axis.selectedIndex,+depth.value-1);
      }
      q('#time').textContent=fmt(f[2],1)+' мкс · '+(f[9]?'дуга горит':'дуги нет');
      const peak=Math.max(1e-12,...frames.map(row=>Math.abs(row[4])));
      for(let j=0;j<25;j++){
        const b=document.createElement('button'),v=frames[j];
        b.disabled=!v;
        b.style.height=v?Math.abs(v[4])/peak*100+'%':'0';
        b.title=v?fmt(v[2])+' мкс · '+fmt(v[4],6)+' А':'Ожидание';
        b.setAttribute('aria-label',b.title);b.setAttribute('aria-current',String(i===j));
        b.onclick=()=>{at.value=j;render()};q('#trace').append(b);
      }
      const fields=[['Ток',fmt(f[4],6)+' А'],['Источник',fmt(f[3])+' В'],
        ['Электроны',fmt(f[15],1)+' К'],['Тяжёлые частицы',fmt(f[6],1)+' К'],
        ['Своё поле',fmt(f[12],5)+' мТл'],['Смещение Y',fmt(f[8],4)+' мкм'],
        ['Скорость',fmt(f[7])+' м/с'],['Ионизация',fmt(100*f[5],5)+' %']];
      q('#metrics').innerHTML=fields.map(([name,value])=>'<div>'+name+'<b>'+value+'</b></div>').join('');
      q('footer').textContent='Зажигание к кадру · '+(f[21]<0?'нет':fmt(f[21])+' мкс')+
        ' · ЭДС '+fmt(f[14])+' В · E инд. '+fmt(f[16])+' В/м · остаток '+f[20].toExponential(2)+' Дж';
    }
    const archive=async(message='')=>{
      const token=reset();
      status.textContent='Загрузка CSV…';
      try{
        const res=await fetch(new URL('./mhd-archive.csv',import.meta.url));
        if(!res.ok)throw Error('CSV');
        const text=await res.text();
        if(token!==id)return;
        frames=archived(text,mode.selectedIndex,!!dt.selectedIndex);
        status.textContent='Архив CSV · 25 кадров';
        reason=message+' Архив содержит ток и диагностику. Для карт и срезов запустите расчёт в WASM.';
      }catch{
        if(token!==id)return;
        status.textContent='Архив недоступен';reason='Повторите расчёт или загрузку CSV.';
      }
      render();
    };
    const start=()=>{
      const token=reset();
      status.textContent='Запуск WASM…';
      q('#stop').disabled=false;
      const fail=()=>{if(token===id)archive('Расчёт недоступен или превышен лимит времени и памяти.')};
      try{
        const worker=this.worker=new Worker(new URL('./mhd-worker.js',import.meta.url),{type:'module'});
        worker.onerror=fail;
        this.watch=setTimeout(fail,2000);
        worker.onmessage=({data:r})=>{
          if(token!==id||r.id!==token)return;
          clearTimeout(this.watch);
          if(r.type==='failure')return fail();
          if(r.type==='packet' && r.frame.length){
            frames.push(r.frame);render();
          }
          status.textContent='WASM · '+frames.length+'/25'+(r.done?' · готово':' · расчёт');
          if(r.done){end();return}
          this.watch=setTimeout(fail,2000);
          worker.postMessage({id:token,type:'next'});
        };
        worker.postMessage({type:'start',id:token,mode:mode.selectedIndex,fine:!!dt.selectedIndex});
      }catch{fail()}
    };
    mode.onchange=()=>{dt.disabled=mode.selectedIndex!==0;if(dt.disabled)dt.selectedIndex=0;start()};
    dt.onchange=q('#run').onclick=start;
    q('#stop').onclick=()=>{++id;pause();end();status.textContent='Остановлено · '+frames.length+'/25';reason='Для повтора нажмите «Рассчитать в WASM».';render()};
    q('#csv').onclick=()=>archive();
    axis.onchange=()=>{depth.max=axis.selectedIndex===0?16:12;depth.value=+depth.max/2+1;render()};
    depth.oninput=map.onchange=at.oninput=render;
    q('#play').onclick=()=>{
      if(playing)return pause();
      q('#play').textContent='Ⅱ Пауза';
      playing=setInterval(()=>{at.value=(+at.value+1)%frames.length;render()},180);
    };
    canvas.onclick=()=>document.fullscreenElement?document.exitFullscreen():canvas.requestFullscreen?.();
    canvas.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();canvas.click()}};
    render();
    this.observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){this.observer.disconnect();if(!id)start()}
    });
    this.observer.observe(this);
  }
  disconnectedCallback(){this.cleanup?.()}
}
customElements.define('mhd-lab',MhdLab);
