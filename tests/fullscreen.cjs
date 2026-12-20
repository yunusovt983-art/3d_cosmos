// Serve the site over localhost and run with Node and Puppeteer installed.
const puppeteer = require('puppeteer');
const assert = require('node:assert/strict');
const scenes = ['planet-sun','solar','galaxy','magnetosphere','planet-mars','planet-moon',
  'planet-venus','planet-jupiter','planet-saturn','planet-neptune','planet-uranus','planet-mercury'];
async function check(browser, scene, mobile) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(16000);
  try {
    await page.setViewport(mobile ? {width:390,height:844,hasTouch:true,isMobile:true} : {width:1360,height:840});
    if (mobile) await page.evaluateOnNewDocument(() => Object.defineProperty(document,'fullscreenEnabled',{value:false}));
    await page.goto(new URL(scene+'.html'+(process.env.QUERY || ''), process.env.SITE || 'http://127.0.0.1:18745/').href,
      {waitUntil:'domcontentloaded',timeout:45000});
    const selector='#stage canvas:not(#overlay)';
    await page.waitForSelector(selector, {visible:true});
    await page.$eval(selector, el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    const box = await page.$eval(selector, el=>el.getBoundingClientRect().toJSON());
    const x=box.x+box.width/2, y=box.y+box.height/2;
    if (!mobile) {
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+55,y+20,{steps:3});
      await page.mouse.up();
      assert.equal(await page.evaluate(()=>!!document.fullscreenElement),false);
      await page.mouse.click(x,y);
    } else await page.touchscreen.tap(x,y);
    await page.waitForSelector('#stage.scene-expanded');
    await page.waitForFunction(sel=>{
      const c=document.querySelector(sel);
      return c.clientWidth===innerWidth && c.clientHeight===innerHeight &&
        Math.abs(c.width/c.height - innerWidth/innerHeight)<0.02;
    },{},selector);
    assert.equal(await page.evaluate(()=>document.fullscreenElement?.id || null),mobile?null:'stage');
    if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+scene+(mobile?'-mobile':'')+'.png'});
    await page.click('.scene-toggle');
    await page.waitForSelector('#stage:not(.scene-expanded)');
    await page.waitForFunction((sel,width)=>document.querySelector(sel).clientWidth===width,{},selector,Math.round(box.width));
    await page.click('.scene-toggle');
    await page.waitForSelector('#stage.scene-expanded');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#stage:not(.scene-expanded)');
    assert.deepEqual(errors,[]);
    console.log('PASS',scene,mobile?'viewport':'native');
  } finally {await page.close();}
}
(async()=>{
  const browser=await puppeteer.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try {
    const names=process.argv.length>2?process.argv.slice(2):scenes;
    for(const name of names) {
      try {await check(browser,name.replace(':mobile',''),name.endsWith(':mobile'));}
      catch(e) {console.error('FAIL',name,e.message);process.exitCode=1;}
    }
  } finally {await browser.close();}
})();
