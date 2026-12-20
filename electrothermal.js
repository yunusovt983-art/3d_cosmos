// Presentation only. The worker runs the Rust solver, including all energy integrals.
class CapacitorLab extends HTMLElement {
  connectedCallback() {
    const root = this.shadowRoot || this.attachShadow({mode:'open'});
    root.innerHTML = `
<style>
:host{display:block;scroll-margin-top:90px;color:#e3eff7;font:15px/1.5 system-ui,sans-serif;--mint:#6de7cf}
*{box-sizing:border-box}
article{background:linear-gradient(125deg,#0f2437,#09131f 70%);padding:clamp(16px,3vw,40px);border:1px solid #254558;border-radius:22px}
header,.scale,.line{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
small{font:600 12px monospace;letter-spacing:.11em;color:var(--mint)}
h3{font-size:clamp(23px,3vw,36px);line-height:1.15;letter-spacing:-.03em;margin:8px 0}
p,label,summary{color:#aec6d6}p{margin:8px 0 20px}
section{display:grid;grid-template-columns: minmax(0,1.8fr) minmax(235px,1fr);gap:clamp(16px,3vw,40px)}
select,button{background:#152f43;color:inherit;font:inherit;border:1px solid #31516a;padding:8px;border-radius:8px;cursor:pointer}
select{width:100%;margin:5px 0 12px;color:#eef6fa}
button[aria-pressed=true]{background:var(--mint);color:#08241f}
nav{display:flex;flex-wrap:wrap;gap:5px}
canvas{display:block;width:100%;aspect-ratio:5/3;margin:16px 0 8px;image-rendering:pixelated;border-inline:5px solid #a1b7c8;cursor:crosshair}
canvas:fullscreen{object-fit:contain;background:#08121c}
.scale{font:13px monospace}.scale i{height:6px;flex:1;background:linear-gradient(90deg,#182452,#22c1b8,#ffbe4a)}
input{accent-color:var(--mint)}input[type=range]{width:100%;margin:8px 0 14px}
output,b{font-variant-numeric:tabular-nums;color:var(--mint)}
.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:18px 0}
.metrics div{background:#12283b;padding:12px;border-radius:9px;color:#aac0cf;font-size:13px}
b{display:block;font-size:clamp(15px,1.7vw,21px);font-weight:550}
footer{padding-top:12px;border-top:1px solid #2b4252;color:#aac0cf;font:13px/1.6 monospace}
summary{cursor:pointer;margin-top:12px}
@media(max-width:740px){section{grid-template-columns:1fr}.metrics{grid-template-columns:repeat(2,1fr)}button{font-size:13px}}
</style>
<article>
<header><small>ЛАБОРАТОРИЯ / 01 · WASM</small><output id="state" role="status">Загрузка…</output></header>
<h3>Как нагревается конденсатор?</h3>
<p>Сравните поле в слоях и вокруг вставки. Меняйте время, чтобы увидеть, как тепло уходит из горячих областей.</p>
<section><div>
<nav aria-label="Карта величин"><button>Потенциал</button><button>Поле</button><button>Нагрев</button><button>Температура</button></nav>
<canvas aria-label="Срез XY между вертикальными пластинами" title="Открыть на весь экран" tabindex="0" role="button"></canvas>
<div class="scale"><span id="min"></span><i></i><span id="max"></span></div>
<p id="probe">Шкала по всему объёму · нажмите на карту для полного экрана</p>
</div><div>
<label>Диэлектрик<select id="material"><option>Однородный · εᵣ = 4</option><option>Два слоя · 1 | 4</option><option selected>Вставка · 4 внутри 1</option></select></label>
<label>Сетка XYZ<select id="grid"><option>10 × 6 × 4</option><option selected>20 × 12 × 8</option><option>40 × 24 × 16</option></select></label>
<label>Напряжение <output id="u"></output><input id="volts" type="range" min="-12" max="12" value="12"></label>
<label>Время <output id="t"></output><input id="seconds" type="range" min="0" max="120" value="60"></label>
<label>Срез Z <output id="depth"></output><input id="z" type="range" min="1" max="8" value="5"></label>
<label><input id="cool" type="checkbox" checked> Охлаждение среды</label>
</div></section>
<div class="metrics"></div><footer></footer>
<details><summary>Как устроен опыт и где его границы</summary>
<p>Пластины 60 × 40 мм, зазор 100 мм, потенциалы +U/2 и −U/2. Боковые грани изолированы. Для плоского случая C = ε₀εᵣA/d, W = CU²/2. Нагрев q = σ|E|² оплачивает внешний источник постоянного напряжения. Энергия поля сохраняется при постоянном U.</p>
<p>Условная проводимость σ = 10⁻⁵ εᵣ См/м позволяет использовать одно поле для тока и электростатики. Начальная температура 20 °C, теплоёмкость 1 МДж/(м³·К), теплопроводность 0,25 Вт/(м·К). Охлаждение отводит 10 кВт/м³ на каждый градус превышения. Свойства постоянны. Пробой и фазовые переходы исключены.</p></details>
</article>`;
    const el = key => root.querySelector(key);
    const canvas = el('canvas'), ctx = canvas.getContext('2d');
    const tabs = [...root.querySelectorAll('button')];
    const units = ['В','В/м','Вт/м³','°C'];
    let map=3, id=0, data, time, slice;
    const z=el('#z');
    const fmt = v => v.toLocaleString('ru-RU',{maximumFractionDigits:4});
    function render() {
      tabs.forEach((tab,m)=>tab.setAttribute('aria-pressed',String(m===map)));
      if (!data) return;
      const [,x,y,n]=data, size=x*y*n;
      const volume=data.subarray(10+map*size,10+(map+1)*size);
      const lo=Math.min(...volume), hi=Math.max(...volume);
      el('#min').textContent=fmt(lo);
      el('#max').textContent=fmt(hi)+' '+units[map];
      el('#depth').textContent=z.value+' / '+n;
      const start=(Number(z.value)-1)*x*y;
      slice=volume.subarray(start,start+x*y);
      canvas.width=x; canvas.height=y;
      slice.forEach((v,i)=>{
        const t=hi-lo<1e-8*Math.max(1,Math.abs(hi)) ? .5 : (v-lo)/(hi-lo);
        const a=[24,36,82], b=[34,193,184], c=[255,190,74];
        const color=b.map((mid,k)=>Math.round(mid+(t<.5?a[k]-mid:c[k]-mid)*Math.abs(2*t-1)));
        ctx.fillStyle='rgb('+color.join(',')+')';
        ctx.fillRect(i%x,Math.floor(i/x),1,1);
      });
      el('#probe').textContent='Шкала по объёму · нажмите для полного экрана';
    }
    tabs.forEach((tab,m)=>tab.onclick=()=>{map=m;render()});
    z.oninput=render;
    canvas.onpointermove=e=>{
      if(!slice || document.fullscreenElement) return;
      const x=Math.floor((e.offsetX/canvas.clientWidth)*canvas.width);
      const y=Math.floor((e.offsetY/canvas.clientHeight)*canvas.height);
      if(x>=0 && y>=0 && x<canvas.width && y<canvas.height)
        el('#probe').textContent='Ячейка '+[x+1,y+1,z.value].join(' · ')+' → '+fmt(slice[y*canvas.width+x])+' '+units[map];
    };
    canvas.onclick=()=>document.fullscreenElement ? document.exitFullscreen() : canvas.requestFullscreen?.();
    canvas.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();canvas.click()}};
    const worker=this.worker=new Worker(new URL('./electrothermal-worker.js',import.meta.url),{type:'module'});
    const status=el('#state');
    function fail(){status.textContent='Ошибка расчёта · обновите страницу';}
    worker.onerror=fail;
    worker.onmessage=({data:reply})=>{
      if(reply.id!==id)return;
      const v=reply.values;
      if(!v || v[0]!==1 || v.length!==10+4*v[1]*v[2]*v[3] || !v.every(Number.isFinite))return fail();
      data=v;
      if(+z.max!==v[3]){z.max=v[3];z.value=1+v[3]/2}
      const metrics=[['Ёмкость',v[4]*1e12,'пФ'],['Энергия поля',v[5]*1e6,'мкДж'],['Мощность',v[6],'Вт'],
                     ['Подведено',v[6]*time,'Дж'],['В образце',v[7],'Дж'],['Отведено',v[8],'Дж']];
      el('.metrics').innerHTML=metrics.map(([title,val,unit])=>'<div>'+title+'<b>'+fmt(val)+' '+unit+'</b></div>').join('');
      el('footer').textContent='Невязка поля '+v[9].toExponential(2)+' · ошибка баланса '+Math.abs(v[6]*time-v[7]-v[8]).toExponential(2)+' Дж';
      render();
      status.textContent='Готово · '+v[1]*v[2]*v[3]+' ячеек';
    };
    const compute=()=>{
      const u=Number(el('#volts').value);
      time=Number(el('#seconds').value);
      el('#u').textContent=u+' кВ'; el('#t').textContent=time+' с';
      status.textContent='Расчёт…';
      const args=[el('#material').selectedIndex,el('#grid').selectedIndex,u*1000,time,el('#cool').checked];
      ++id;
      clearTimeout(this.timer);
      this.timer=setTimeout(()=>worker.postMessage({id,args}),70);
    };
    root.querySelectorAll('select,input:not(#z)').forEach(input=>input.oninput=compute);
    compute();
  }
  disconnectedCallback(){clearTimeout(this.timer);this.worker?.terminate()}
}
customElements.define('capacitor-lab',CapacitorLab);
