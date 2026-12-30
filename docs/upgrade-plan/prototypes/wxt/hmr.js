const {createRequire}=require('module'),fs=require('fs');const S=process.env.S;const pp=createRequire(S+'/harness/x.js')('puppeteer-core')
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const [,,ext,srcRoot,hmr]=process.argv
;(async()=>{
 const exe=S+'/browsers/chrome/mac_arm-159.0.8154.112/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
 const b=await pp.launch({executablePath:exe,headless:true,devtools:true,enableExtensions:[ext],userDataDir:fs.mkdtempSync(S+'/proto-build/prof-'),args:['--no-first-run']})
 const kill=setTimeout(()=>{console.log('TIMEOUT');b.process().kill();process.exit(2)},70000)
 const edits=[];const edit=(f,a,c)=>{const p=srcRoot+'/'+f,o=fs.readFileSync(p,'utf8');if(!o.includes(a))throw Error('no '+a);edits.push([p,o]);fs.writeFileSync(p,o.replace(a,c))}
 try{
 const p=(await b.pages())[0];await p.goto('http://127.0.0.1:'+process.env.PORT+'/')
 let dt;for(let i=0;i<30&&!dt;i++){dt=b.targets().find(t=>t.url().startsWith('devtools://'));await sleep(200)}
 const d=await dt.asPage();const logs=[];d.on('console',m=>logs.push(m.type()+': '+m.text().slice(0,220)));d.on('pageerror',e=>logs.push('ERR '+e.message.slice(0,300)))
 await sleep(3500)
 const show=()=>d.evaluate(async()=>{const UI=await import('devtools://devtools/bundled/ui/legacy/legacy.js');const ids=UI.InspectorView.InspectorView.instance().tabbedPane.tabIds();const id=ids.find(i=>/GraphQL/.test(i));if(!id)return ids;await UI.ViewManager.ViewManager.instance().showView(id);return id})
 console.log('tab',await show())
 let f;const find=async()=>{f=null;for(let i=0;i<40&&!f;i++){f=d.frames().find(f=>/chrome-extension:.*(panel|index)[^/]*\.html/.test(f.url()));await sleep(200)}return f}
 if(!await find())throw Error('no panel; frames '+d.frames().map(f=>f.url()))
 await sleep(3000);console.log('panel',f.url())
 console.log('real chrome.devtools',await f.evaluate(()=>typeof chrome.devtools?.network?.getHAR+' tab '+chrome.devtools?.inspectedWindow?.tabId))
 console.log('bg port:',await f.evaluate(()=>new Promise(r=>{try{const p=chrome.runtime.connect({name:'gni'});p.onMessage.addListener(r);setTimeout(()=>r('none'),2000)}catch(e){r(String(e))}})))
 const post=(u,o)=>p.evaluate((u,o)=>{fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)}).then(r=>r.text())},u,o)
 await post('/graphql',{query:'query Captured{a}'});await post('/graphql',{query:'query Big{a}',variables:{x:'y'.repeat(900)}});await sleep(1200)
 const text=()=>f.evaluate(()=>document.body.innerText.replace(/\s+/g,' ').slice(0,300))
 console.log('text',await text())
 const op=()=>f.evaluate(()=>[...document.querySelectorAll('[data-testid=column-operation]')].map(e=>e.innerText.replace(/\s+/g,' ')))
 const workers=[];d.on('workercreated',w=>workers.push(w.url()))
 await f.evaluate(()=>{const W=window.Worker;window.__w=[];window.Worker=function(...a){try{const w=new W(...a);w.addEventListener('message',e=>__w.push('ok '+String(e.data).slice(0,40)));w.addEventListener('error',e=>__w.push('error'));return w}catch(e){__w.push('THROW '+e.message);throw e}}})
 await f.evaluate(()=>[...document.querySelectorAll('[data-testid=column-operation]')].find(e=>/Big/.test(e.innerText)).click());await sleep(1500)
 console.log('worker',await f.evaluate(()=>window.__w),'hljs spans',await f.evaluate(()=>document.querySelectorAll('[class^=hljs]').length))
 if(hmr){
  await f.evaluate(()=>{window.__marker='alive'})
  const wait=async(fn,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return (Date.now()-t)+'ms'}catch{}await sleep(50)}return 'TIMED OUT'}
  edit('components/VersionNumber/index.tsx','v{','HMR-PROOF v{')
  console.log('component edit applied:',await wait(async()=>/HMR-PROOF/.test(await f.evaluate(()=>document.body.innerText))),'marker',await f.evaluate(()=>window.__marker),'rows kept',await op())
  edit('index.css','code {','body { outline: 3px solid rgb(1, 2, 3); }\ncode {')
  console.log('css edit applied:',await wait(()=>f.evaluate(()=>getComputedStyle(document.body).outlineColor==='rgb(1, 2, 3)')),'marker',await f.evaluate(()=>window.__marker))
  edit('components/VersionNumber/index.tsx','HMR-PROOF v{','<b id="tw" className="pl-[37px]">x</b>v{')
  console.log('new tailwind class:',await wait(()=>f.evaluate(()=>getComputedStyle(document.querySelector('#tw')).paddingLeft==='37px')),'marker',await f.evaluate(()=>window.__marker),'rows',await op())
  if(process.env.BG){edit('entrypoints/background.ts','hello from','UPDATED from')
   await sleep(6000);console.log('panel frame detached',f.detached,'devtools target closed',d.isClosed(),b.targets().map(t=>t.type()+' '+t.url().slice(0,70)));{const t=b.targets().find(t=>t.url().startsWith('devtools://'));if(!t){console.log('DEVTOOLS WINDOW CLOSED');}else{const d2=await t.asPage();await sleep(1000);const ids2=await d2.evaluate(async()=>{const UI=await import('devtools://devtools/bundled/ui/legacy/legacy.js');return UI.InspectorView.InspectorView.instance().tabbedPane.tabIds().filter(i=>/GraphQL/.test(i))});console.log('tabs after ext reload',ids2);if(ids2.length){const id=ids2.at(-1);await d2.evaluate(async id=>{const UI=await import('devtools://devtools/bundled/ui/legacy/legacy.js');await UI.ViewManager.ViewManager.instance().showView(id)},id);await sleep(3000);const g=d2.frames().find(x=>/panel\.html/.test(x.url()));console.log('panel frame',!!g);if(g)console.log('bg after:',await g.evaluate(()=>new Promise(r=>{try{const p=chrome.runtime.connect({name:'gni'});p.onMessage.addListener(r)}catch(e){r(String(e))};setTimeout(()=>r('none'),2000)})))}}};throw Error('done');const ids=()=>d.evaluate(async()=>{const UI=await import('devtools://devtools/bundled/ui/legacy/legacy.js');return UI.InspectorView.InspectorView.instance().tabbedPane.tabIds().filter(i=>/GraphQL/.test(i))})
   console.log('devtools tabs after bg edit',await ids(),d.frames().map(f=>f.url().slice(0,90)))
   await d.reload().catch(()=>{});await sleep(4000);console.log('after devtools frontend reload',await ids().catch(e=>e.message));
   const r=await show().catch(e=>e.message);if(await find()){await sleep(2000);console.log('bg after:',await f.evaluate(()=>new Promise(r=>{const p=chrome.runtime.connect({name:'gni'});p.onMessage.addListener(r);setTimeout(()=>r('none'),2000)})))}
  }
 }
 fs.mkdirSync(S+'/proto-build/shots',{recursive:true});await d.screenshot({path:S+'/proto-build/shots/'+(process.env.NAME||'x')+'.png'}).catch(e=>console.log('shot',e.message))
 console.log('logs',[...new Set(logs)].slice(0,25))
 }catch(e){console.log('FAIL',e.stack)}finally{for(const [p,o] of edits.reverse())fs.writeFileSync(p,o);clearTimeout(kill);await b.close()}
 process.exit(0)
})()
