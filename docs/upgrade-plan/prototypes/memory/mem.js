const pp=require('puppeteer-core'),fs=require('fs');require('./server2.js')
const S=process.env.S,PORT=process.env.PORT,EXT=process.env.EXT||S+'/ext-chrome',BODY=process.env.BODY||'/big',N=+(process.env.N||3),SNAP=process.env.SNAP
const O='http://127.0.0.1:'+PORT,sleep=ms=>new Promise(r=>setTimeout(r,ms))
;(async()=>{
 const exe=S+'/browsers/chrome/mac_arm-159.0.8154.112/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
 const b=await pp.launch({executablePath:exe,headless:true,devtools:true,enableExtensions:[EXT],protocolTimeout:300000,userDataDir:fs.mkdtempSync(S+'/scan-code/prof-'),args:['--no-first-run','--js-flags=--expose-gc']})
 const kill=setTimeout(()=>{console.log('TIMEOUT');b.process().kill();process.exit(2)},280000)
 try{
 const p=(await b.pages())[0];await p.goto(O+'/');await p.waitForFunction('window.ready')
 let dt;for(let i=0;i<30&&!dt;i++){dt=b.targets().find(t=>t.url().startsWith('devtools://'));await sleep(200)}
 const d=await dt.asPage();await sleep(2500)
 await d.evaluate(async()=>{const UI=await import('devtools://devtools/bundled/ui/legacy/legacy.js');const id=UI.InspectorView.InspectorView.instance().tabbedPane.tabIds().find(i=>/GraphQL/.test(i));await UI.ViewManager.ViewManager.instance().showView(id)})
 let f;for(let i=0;i<30&&!f;i++){f=d.frames().find(f=>/chrome-extension:.*index\.html/.test(f.url()));await sleep(200)}
 if(!f)throw Error('no panel');await sleep(800)
 const c=f.client||f._client()
 const mem=async()=>{await c.send('HeapProfiler.enable');await c.send('HeapProfiler.collectGarbage');await sleep(400);await c.send('HeapProfiler.collectGarbage');const u=await c.send('Runtime.getHeapUsage');return Math.round(u.usedSize/1e5)/10+'MB rows='+await f.evaluate(()=>document.querySelectorAll('[data-testid=column-operation]').length)}
 const batch=k=>p.evaluate(async(k,B)=>{for(let j=0;j<10;j++)await Promise.all([...Array(20)].map((_,i)=>fetch(B,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:'query Q'+k+'_'+j+'_'+i+'{a}'})}).then(r=>r.text())))},k,BODY)
 if(process.env.PRE)await f.evaluate(process.env.PRE)
 console.log(process.env.LABEL||'','start',await mem())
 for(let k=1;k<=N;k++){await batch(k);await sleep(1500);console.log(' after',k*200,'x',BODY,await mem())}
 if(process.env.POST)console.log(' post',JSON.stringify(await f.evaluate(process.env.POST)))
 const snap=async n=>{const w=fs.createWriteStream(S+'/scan-code/'+n);const h=e=>w.write(e.chunk);c.on('HeapProfiler.addHeapSnapshotChunk',h);await c.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false});c.off('HeapProfiler.addHeapSnapshotChunk',h);await new Promise(r=>w.end(r))}
 await f.evaluate(()=>document.querySelector('[data-testid=clear-network-table]').click());await sleep(1000);console.log(' cleared',await mem())
for(const n of [1,2,3]){await p.evaluate(async(n,B)=>{for(let i=0;i<3;i++)await fetch('/graphql',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:'query After'+n+i+'{a}'})}).then(r=>r.text())},n,BODY);await sleep(700);console.log('  +3 small requests after clear',await mem())}
 if(SNAP){await snap(SNAP);console.log('snap ok')}
 }catch(e){console.log('ERROR',e.stack.slice(0,600))}
 clearTimeout(kill);await b.close();process.exit(0)
})()
