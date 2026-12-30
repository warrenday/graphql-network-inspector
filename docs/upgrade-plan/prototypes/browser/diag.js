const pp=require('puppeteer-core'),fs=require('fs');require('./server.js')
const S=process.env.S,PORT=process.env.PORT,mode=process.env.MODE,O='http://127.0.0.1:'+PORT,sleep=ms=>new Promise(r=>setTimeout(r,ms))
;(async()=>{
 const exe=S+'/browsers/chrome/mac_arm-159.0.8154.112/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
 const b=await pp.launch({executablePath:exe,headless:true,devtools:true,enableExtensions:[S+'/ext-chrome',S+'/ext-page'],userDataDir:fs.mkdtempSync(S+'/prof-'),args:['--no-first-run']})
 const kill=setTimeout(()=>{console.log('TIMEOUT');b.process().kill();process.exit(2)},50000)
 try{
 const p=(await b.pages())[0];let url=O+'/'
 if(mode==='ext'){const exts=await b.extensions();const id=[...exts].find(([,e])=>e.name==='Page ext')[0];url='chrome-extension://'+id+'/page.html'}
 await p.goto(url);await p.waitForFunction('window.ready')
 let dt;for(let i=0;i<30&&!dt;i++){dt=b.targets().find(t=>t.url().startsWith('devtools://'));await sleep(200)}
 const d=await dt.asPage();await sleep(2500)
 await d.evaluate(async()=>{const UI=await import('devtools://devtools/bundled/ui/legacy/legacy.js');const id=UI.InspectorView.InspectorView.instance().tabbedPane.tabIds().find(i=>/GraphQL/.test(i));await UI.ViewManager.ViewManager.instance().showView(id)})
 let f;for(let i=0;i<30&&!f;i++){f=d.frames().find(f=>/chrome-extension:.*index\.html/.test(f.url()));await sleep(200)}
 if(!f)throw Error('no panel')
 await f.evaluate(()=>{window.ev=[];const tabId=chrome.devtools.inspectedWindow.tabId
  const w=(n,x)=>chrome.webRequest[n].addListener(e=>{if(e.url.includes('/graphql'))ev.push(n+' tab='+e.tabId+' '+e.method+(e.requestBody?' body='+(e.requestBody.raw?'raw':JSON.stringify(e.requestBody)):''))},{urls:['<all_urls>']},x)
  w('onBeforeRequest',['requestBody']);w('onBeforeSendHeaders',['requestHeaders']);w('onCompleted')
  ev.push('inspected tab='+tabId)
  chrome.devtools.network.onRequestFinished.addListener(r=>{if(r.request.url.includes('/graphql'))ev.push('DEVTOOLS finished '+r.request.method+' '+r.response.status+' postData='+!!(r.request.postData&&r.request.postData.text)+' sw='+r._fetchedViaServiceWorker)})})
 const rows=()=>f.evaluate(()=>[...document.querySelectorAll('[data-testid=column-operation]')].map(e=>e.innerText.replace(/\s+/g,' ')))
 const step=async(n,fn)=>{let err='';try{await Promise.race([p.evaluate(fn),sleep(6000).then(()=>{throw Error('step timeout')})])}catch(e){err=' ERR '+e.message.slice(0,200)}await sleep(900);console.log('== '+mode+': '+n+err);console.log((await f.evaluate(()=>ev.splice(0))).map(x=>'   '+x).join('\n'));console.log('   ROWS',JSON.stringify(await rows()))}
 if(mode==='ky')await step('ky','go.ky("Ky")')
 if(mode==='ext')await step('extension page','go.plain("Ext","'+O+'")')
 if(mode==='pass'){await step('register','go.sw("/sw-pass.js")');await step('fetch via passthrough SW','go.plain("SwPass")')}
 if(mode==='mock'){await step('register','go.sw("/sw-mock.js")');await step('fetch via mocking SW','go.plain("SwMock")')}
 }catch(e){console.log(mode,'ERROR',e.message)}
 clearTimeout(kill);await b.close();process.exit(0)
})()
