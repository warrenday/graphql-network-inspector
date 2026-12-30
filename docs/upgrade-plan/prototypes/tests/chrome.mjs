import pp from 'puppeteer-core'; import fs from 'node:fs'; import http from 'node:http'
const S=process.env.S; const srv=http.createServer((q,r)=>{q.resume();q.on('end',()=>{r.setHeader('content-type',q.url==='/graphql'?'application/json':'text/html');r.end(q.url==='/graphql'?'{"data":{"a":1}}':'<title>t</title>')})}).listen(0,'127.0.0.1'); await new Promise(r=>srv.on('listening',r)); const O='http://127.0.0.1:'+srv.address().port
const t0=Date.now(); const b=await pp.launch({executablePath:S+'/browsers/chrome/mac_arm-159.0.8154.112/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',headless:true,enableExtensions:[S+'/ext-chrome'],userDataDir:fs.mkdtempSync(S+'/scan-tests/prof-')})
try{ const p=await b.newPage(); await p.goto(O); const d=await p.openDevTools(); console.log('devtools',d.url().slice(0,60))
 const ids=()=>d.evaluate(async()=>{const UI=await import('devtools://devtools/bundled/ui/legacy/legacy.js');return UI.InspectorView.InspectorView.instance().tabbedPane.tabIds()});let id;for(let i=0;i<60&&!id;i++){const l=await ids().catch(e=>[e.message]);id=l.find(i=>/GraphQL/.test(i));if(i===59)console.log(l.join());await new Promise(r=>setTimeout(r,200))} console.log('tab',id)
 await d.evaluate(async id=>{const UI=await import('devtools://devtools/bundled/ui/legacy/legacy.js');await UI.ViewManager.ViewManager.instance().showView(id)},id)
 const f=await d.waitForFrame(f=>/chrome-extension:.*index\.html/.test(f.url()),{timeout:10000}); await f.waitForSelector('[data-testid=network-table]')
 await p.evaluate(()=>fetch('/graphql',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:'query Smoke{a}'})}).then(r=>r.text()))
 const row=await f.waitForSelector('[data-testid=column-operation]'); console.log('row',await row.evaluate(e=>e.innerText.replace(/\s+/g,' ')),Date.now()-t0+'ms')
}catch(e){console.log('ERR',e.message)} finally{await b.close();srv.close()}
