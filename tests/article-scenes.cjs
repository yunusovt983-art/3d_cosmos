const puppeteer=require('puppeteer');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base='https://yunusovt983-art.github.io/3d_cosmos/';
const cases=[['astrophysics',0,'blackhole'],['astrophysics',1,'galaxy'],['atmosphere-physics',0,'atmosphere'],['nuclear-rocket',0,'engine'],['nuclear-rocket',1,'engine']];
(async()=>{
 const browser=await puppeteer.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try {
 for(const [name,index,key] of cases){
  if(process.argv[2] && !process.argv.slice(2).includes(key)) continue;
  const page=await browser.newPage();
  const mobile=!!process.env.MOBILE;
  await page.setViewport(mobile?{width:390,height:844,hasTouch:true,isMobile:true}:{width:1100,height:720});
  if(mobile) await page.evaluateOnNewDocument(()=>Object.defineProperty(document,'fullscreenEnabled',{value:false}));
  page.on('pageerror',e=>console.log('error',e.message));
  page.on('requestfailed',r=>{if(r.failure().errorText!=='net::ERR_ABORTED')console.log(r.failure().errorText,r.url().slice(0,100))});
  if(process.env.LOCAL){
    await page.setRequestInterception(true);
    page.on('request',req=>{
      const path=req.url().split('?')[0].slice(base.length);
      if(req.url().startsWith(base) && /^(astrophysics|nuclear-rocket|atmosphere-physics|galaxy)\.html$|^cosmos\/article-scenes\.(js|css)$|^galaxy\.js$/.test(path)){
        const contentType=path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'text/javascript';
        return req.respond({contentType:contentType+';charset=utf-8',body:fs.readFileSync(path)});
      }
      return req.continue();
    });
  }
  try{
    await page.goto(base+name+'.html?check='+Date.now(),{waitUntil:'domcontentloaded',timeout:45000});
    const buttons=await page.$$('.scene-preview');
    assert.equal(buttons.length,cases.filter(r=>r[0]===name).length);
    await buttons[index].evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await buttons[index].evaluate(el=>el.addEventListener('click',()=>{
      window.previewTop=el.getBoundingClientRect().top;
    },{capture:true,once:true}));
    if(mobile)await buttons[index].tap();else await buttons[index].click();
    await page.waitForSelector('.article-viewer img[hidden]',{timeout:50000});
    const viewer=await page.$('.article-viewer iframe');
    const frame=await viewer.contentFrame();
    const data=await frame.evaluate(()=>{
      const canvas=document.querySelector('#stage canvas:not(#overlay),#gl,#app canvas');
      return {width:canvas?.clientWidth,height:canvas?.clientHeight,viewport:[innerWidth,innerHeight],level:document.getElementById('infoTitle')?.textContent};
    });
    console.log(key,index,data);
    assert.deepEqual([data.width,data.height],data.viewport);
    if(key==='blackhole')assert.match(data.level,/Стрелец/);
    if(key==='galaxy')assert.match(data.level,/Млечный/);
    assert.equal(await page.evaluate(()=>!!document.fullscreenElement),!mobile);
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+key+index+'.png'});
    await page.click('.scene-swap');
    await page.waitForSelector('.article-viewer img:not([hidden])');
    await page.click('.scene-swap');
    if(index)await page.keyboard.press('Escape');else await page.click('.scene-close');
    await page.waitForSelector('.article-viewer',{hidden:true,timeout:6000});
    const delta=await buttons[index].evaluate(el=>el.getBoundingClientRect().top-window.previewTop);
    assert.ok(Math.abs(delta)<5,'return scroll changed by '+delta+'px');
    console.log('PASS',name,index);
  }catch(e){console.log('FAIL',name,index,e.message,await page.evaluate(()=>document.querySelector('.scene-progress')?.textContent));process.exitCode=1;}
  finally{await page.close();}
 }
 }finally{await browser.close();}
})();
