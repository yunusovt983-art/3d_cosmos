// Display geometry only. All physical radii and trajectory points come from Rust.
class HoleLab extends HTMLElement {
  async connectedCallback() {
    if(this.shadowRoot)return;
    const root=this.attachShadow({mode:'open'});
    root.innerHTML=`
    <style>
      :host{display:block;scroll-margin-top:72px;margin:26px 0;color:#e8f2ff;color-scheme:dark;font:15px/1.45 system-ui}
      *{box-sizing:border-box} .lab{background:#091426;border:1px solid #264463;border-radius:22px;padding:clamp(14px,3vw,26px)}
      header,.line,.item,.tools{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      header{color:#8ce7d4;font:600 11px/1.5 ui-monospace,monospace;letter-spacing:.13em}
      h3{margin:8px 0 16px;font:500 clamp(23px,3vw,31px)/1.16 Georgia,serif}
      .grid{display:grid;grid-template-columns:1fr 1.15fr;gap:20px;align-items:center}
      svg{display:block;width:100%;max-width:380px;margin:auto;overflow:visible}
      svg text{font:12px ui-monospace,monospace;fill:#9db6d1}
      .art{border-radius:16px;background:radial-gradient(ellipse,#20395c,#091426 74%)}
      p,small{font-size:13px;color:#a6bad1;margin:8px 0} output,b{font-variant-numeric:tabular-nums}
      .item{padding:10px 0;border-bottom:1px solid #203653;font-size:14px}
      .item span:before{content:'';display:inline-block;width:10px;height:10px;border-radius:50%;background:currentColor;margin-right:8px}
      .item b{color:#eff6ff;font-size:14px;font-weight:550}
      .item small{display:block;width:100%;margin:-5px 0 0 18px;font-size:12px}
      button,input{font:inherit;accent-color:#7eead4}button{background:#152c46;border:1px solid #36506b;color:#e8f2ff;border-radius:20px;padding:6px 12px;cursor:pointer}
      button[aria-pressed=true]{color:#091426;background:#86e6d3;border-color:transparent}
      button:hover,button:focus-visible{outline:2px solid #d5fff5}
      .tools{justify-content:flex-start;font-size:13px;margin:8px 0 16px}
      .line input{width:62%;min-width:100px;padding:7px;background:#0e2037;border:1px solid #38536e;border-radius:8px}
      input[type=range]{width:100%;margin:12px 0 4px;cursor:pointer}
      .error{color:#ffb8a2}a{color:#90e6dc}details{border-top:1px solid #264463;margin:18px 0 0;padding-top:14px}summary{cursor:pointer}
      @media(max-width:680px){.grid{grid-template-columns:1fr;gap:4px}svg{max-width:290px}}
    </style>
    <div class="lab">
      <header><span>АСТРОФИЗИКА / 01</span><span id="status" role="status">Загрузка WASM…</span></header>
      <h3>Где проходит горизонт?</h3>
      <div class="grid">
        <div class="art"><svg viewBox="-164 -164 328 328" role="img" aria-label="Радиусы на общей шкале от центра до ISCO">
          <defs><radialGradient id="glow"><stop offset=".26" stop-color="#f8a65a" stop-opacity=".36"/><stop offset=".55" stop-color="#ef844b" stop-opacity="0"/></radialGradient></defs>
          <circle r="143" fill="url(#glow)"/>
          <path d="M-148 0H148 M0 -148V148" stroke="#799abb" stroke-opacity=".35" stroke-dasharray="2 5"/>
          <circle id="isco" fill="none" stroke="#c6a9ff" stroke-width="1.8" stroke-dasharray="6 4"/>
          <circle id="photon" fill="none" stroke="#89deff" stroke-width="2.4"/>
          <circle id="rs" fill="none" stroke="#ffba6b" stroke-width="3"/>
          <circle id="kerr" fill="#020713" stroke="#77f3ce" stroke-width="2"/>
          <text x="0" y="-149" text-anchor="middle">3 rₛ</text>
          <text x="0" y="160" id="scale" text-anchor="middle"></text>
        </svg></div>
        <div>
          <label class="line">Масса, M☉ <input id="mass" type="number" step="any" min="0.01" max="1e12" value="4297000"></label>
          <div class="tools"><button data-m="1">1 M☉</button><button data-m="10">10 M☉</button><button data-m="4297000">Sgr A*</button><button data-m="6500000000">M87*</button></div>
          <label class="line" for="spin">Вращение χ <output id="chi"></output></label>
          <input type="range" id="spin" min="0" max="1" step=".01" value=".8" aria-label="Безразмерное вращение">
          <div id="values" aria-live="polite"></div>
        </div>
      </div>
      <p>Первые три радиуса относятся к невращающейся чёрной дыре той же массы. Зелёное кольцо показывает внешний горизонт Керра. При χ = 0 горизонты совпадают.</p>
      <p>Шкала нормирована по ISCO. Массы объектов округлены, вращение выбрано для эксперимента. Кольца показывают координатные радиусы, без изображения тени и линзирования.</p>
      <details><summary>Орбита в метрике Шварцшильда</summary>
        <svg viewBox="-70 -70 140 140" role="img" aria-label="От одного периапсиса до следующего">
          <circle r="2" fill="#ffba6b"/><polyline id="trace" fill="none" stroke="#77f3ce" stroke-width=".8"/>
        </svg>
        <p id="orbit"></p>
      </details>
      <p><a href="physics-catalog.html">Каталог и контрольные расчёты →</a></p>
    </div>`;
    const q=s=>root.querySelector(s), status=q('#status'), mass=q('#mass'), spin=q('#spin');
    let api;
    try{api=await import('./blackhole-core.js')}
    catch{status.textContent='WASM недоступен';return}
    const names=['Шварцшильд · rₛ','Фотонная орбита','ISCO · устойчивая орбита','Керр · горизонт r₊'];
    const rings=['#rs','#photon','#isco','#kerr'].map(q);
    const km=x=>new Intl.NumberFormat('ru-RU',{maximumSignificantDigits:8}).format(x/1000)+' км';
    function update(){
      const m=mass.valueAsNumber, chi=spin.valueAsNumber;
      const [code,...r]=api.scaled(m,chi);
      const ok=mass.validity.valid && code===0 && r.length===4 && r.every(x=>Number.isFinite(x)&&x>0);
      status.textContent=ok?'RUST / WASM':'Масса от 0,01 до 10¹² M☉';
      status.classList.toggle('error',!ok);
      mass.setAttribute('aria-invalid',String(!ok));
      q('#chi').textContent=chi.toFixed(2).replace('.',',');
      root.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(m===Number(b.dataset.m))));
      q('#values').replaceChildren();
      q('.art').style.visibility=ok?'visible':'hidden';
      if(!ok)return;
      q('#scale').textContent='rₛ = '+km(r[0]);
      rings.forEach((circle,i)=>{
        circle.setAttribute('r',String(138*r[i]/r[2]));
        const row=document.createElement('div');
        row.className='item';
        row.style.color=circle.getAttribute('stroke');
        row.innerHTML='<span></span><b></b><small></small>';
        row.children[0].textContent=names[i];
        row.children[1].textContent=km(r[i]);
        row.children[2].textContent=(r[i]/r[0]).toFixed(4).replace('.',',')+' rₛ';
        q('#values').append(row);
      });
    }
    root.querySelectorAll('button').forEach(b=>b.onclick=()=>{mass.value=b.dataset.m;update()});
    const scenario=new URLSearchParams(location.search).get('case');
    if(scenario==='solar'){mass.value='1';spin.value='1'}
    mass.oninput=spin.oninput=update;
    update();
    q('details').ontoggle=()=>{
      if(!q('details').open||q('#trace').hasAttribute('points'))return;
      const [error,...p]=api.trajectory(),g=api.geometry();
      if(error||g[0]||!p.length){q('#orbit').textContent='Орбита недоступна';return}
      q('#trace').setAttribute('points',p.map((x,i)=>i%2?-x:x).join(' '));
      q('#orbit').textContent='От 20 до 60 k, где k = GM/c². Смещение периапсиса за виток '+g[6].toFixed(6)+' рад. Эта траектория в единицах k не зависит от регулятора вращения.';
    };
    if(scenario==='orbit')q('details').open=true;
  }
}
customElements.define('blackhole-lab',HoleLab);
