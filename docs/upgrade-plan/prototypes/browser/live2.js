const pp=require('puppeteer-core'),fs=require('fs');require('./server2.js')
const S=process.env.S,PORT=process.env.PORT,mode=process.env.MODE,O='http://127.0.0.1:'+PORT,sleep=ms=>new Promise(r=>setTimeout(r,ms))
;(async()=>{
 const exe=S+'/browsers/chrome/mac_arm-159.0.8154.112/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
 const b=await pp.launch({executablePath:exe,headless:true,devtools:true,enableExtensions:[S+'/ext-chrome'],userDataDir:fs.mkdtempSync(S+'/prof-'),args:['--no-first-run','--js-flags=--expose-gc']})
 const kill=setTimeout(()=>{console.log('TIMEOUT');b.process().kill();process.exit(2)},58000)
 try{
 const p=(await b.pages())[0];await p.goto(O+'/');await p.waitForFunction('window.ready')
 let dt;for(let i=0;i<30&&!dt;i++){dt=b.targets().find(t=>t.url().startsWith('devtools://'));await sleep(200)}
 const d=await dt.asPage();await sleep(2500)
 await d.evaluate(async()=>{const UI=await import('devtools://devtools/bundled/ui/legacy/legacy.js');const id=UI.InspectorView.InspectorView.instance().tabbedPane.tabIds().find(i=>/GraphQL/.test(i));await UI.ViewManager.ViewManager.instance().showView(id)})
 let f;for(let i=0;i<30&&!f;i++){f=d.frames().find(f=>/chrome-extension:.*index\.html/.test(f.url()));await sleep(200)}
 if(!f)throw Error('no panel');await sleep(800)
 const text=()=>f.evaluate(()=>document.body.innerText.replace(/\s+/g,' '))
 const rows=()=>f.evaluate(()=>[...document.querySelectorAll('[data-testid=column-operation]')].map(e=>e.innerText.replace(/\s+/g,' ').trim()+' | '+e.closest('tr').querySelector('[data-testid=column-status]').innerText.trim()))
 const clickText=t=>f.evaluate(t=>{const e=[...document.querySelectorAll('button,[role=tab],label,div')].filter(e=>e.innerText&&e.innerText.trim()===t).pop();if(!e)return 'no '+t;e.click();return 'clicked '+t},t)
 const clickRow=n=>f.evaluate(n=>{const e=[...document.querySelectorAll('[data-testid=column-operation]')].find(e=>e.innerText.includes(n));if(!e)return 'no row '+n;e.click();return 'row '+n},n)
 const post=(u,o)=>p.evaluate((u,o)=>{fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)}).then(r=>r.text())},u,o)
 const say=(k,v)=>console.log(k+' -> '+(typeof v==='string'?v:JSON.stringify(v)))
 const crash=async()=>/Something went wrong/.test(await text())?'CRASH: '+(await text()).slice(0,140):'no crash'
 if(mode==='http'){
  await post('/graphql',{query:'\n  query Newline($p: Boolean) {\n a \n}\n',variables:{p:false}});await sleep(500);say('#202 newline query',await rows())
  await post('/graphql',{query:'\n  query () {\n field1 \n}\n'});await sleep(500);say('#202 literal "query () {"',await rows())
  await p.evaluate(()=>{fetch('/graphql/abc123/HashGet?variables=%7B%7D')});await post('/graphql/abc123/HashPost',{variables:{},operationName:'HashPost'});await sleep(500);say('#180 hash URLs',await rows())
  await post('/batch',[{query:'query One{a}'},{query:'query Two{a}'}]);await sleep(600);say('#127 batch',await rows());say('  open batch',await clickRow('One'));await sleep(500);say('  Request tab',(await text()).slice(-420))
  await f.evaluate(()=>{window.cp=[];document.execCommand=()=>{cp.push(String(getSelection()));return true}});await clickText('Headers');await sleep(300)
  say('#193 header click',await f.evaluate(async()=>{const e=[...document.querySelectorAll('li button')].find(e=>/content-type/i.test(e.innerText));e.click();await new Promise(r=>setTimeout(r,300));return cp}))
  say('#179 open search',await clickText('Search'));await sleep(500)
  const i=await f.evaluateHandle(()=>[...document.querySelectorAll('input')].find(e=>/search/i.test(e.placeholder)||/search/i.test(e.dataset.testid||'')));for(const c of ['[','(','\\','[a','content']){if(!i.asElement()){say('no search input','');break}await i.asElement().click({clickCount:3});await i.asElement().type(c);await sleep(400);say('  search '+c,await crash())}
 }
 if(mode==='share'){
  await f.evaluate(()=>{window.open=u=>{window.opened=u}});await post('/slow',{query:'query Slow{a}'});await sleep(700);say('#117 while in flight',await rows());await clickRow('Slow');await sleep(500);say('#194/#170',await clickText('Export / Share'));await sleep(300)
  const u=await f.evaluate(()=>window.opened),id=new URL('http://x/'+u).searchParams.get('sessionId');const sw=await (await b.waitForTarget(t=>t.type()==='service_worker')).worker()
  const res=await sw.evaluate(id=>chrome.runtime.sendMessage({message:'ready',sessionId:id}),id);say('  exported response',JSON.parse(res.payload).response);await sleep(4500);say('#117 after finish',await rows())
  await post('/ftv1',{query:'query Ftv{a}'});await sleep(600);await clickRow('Ftv');await sleep(400);say('#144 ftv1 tabs',await f.evaluate(()=>[...document.querySelectorAll('[data-testid=network-tabs] [role=tab]')].map(e=>e.innerText)))
 }
 if(mode==='stream'){
  for(const k of ['old','new']){await post('/defer-'+k,{query:'query Defer'+k+'{a}'});await sleep(1500);await clickRow('Defer'+k);await sleep(300);await clickText('Response (Raw)');await clickText('Response');await sleep(500);say('#168 defer '+k,(await text()).slice(-330))}
  await clickText('Subscriptions');await sleep(1000)
  await p.evaluate(()=>{fetch('/sse',{method:'POST',headers:{accept:'text/event-stream','content-type':'application/json'},body:JSON.stringify({query:'subscription Sse{tick}'})}).then(async r=>{const x=r.body.getReader();while(!(await x.read()).done);})});await sleep(3000);say('#196 fetch SSE mid-stream',await rows());await sleep(6500);say('#196 fetch SSE after end',await rows())
  await p.evaluate(()=>{window.es=new EventSource('/sse?query='+encodeURIComponent('subscription Es{tick}'));es.addEventListener('next',()=>window.got=1)});await sleep(2500);say('#196 EventSource mid-stream',await rows())
 }
 if(mode==='ws'){
  say('subs',await clickText('Subscriptions'));await sleep(1000)
  await p.evaluate(()=>{const w=window.w=new WebSocket('ws://'+location.host+'/graphql','graphql-transport-ws');w.onopen=()=>w.send('{"type":"connection_init"}');w.onmessage=e=>{if(/ack/.test(e.data))for(const i of ['A','B'])w.send(JSON.stringify({id:i,type:'subscribe',payload:{query:'subscription '+i+'{x}'}}))}});await sleep(1500);say('#182 websocket',await rows())
  await f.evaluate(()=>document.querySelector('[data-testid=column-operation]').click());await sleep(700);say('#195 two subs, one socket',(await text()).slice(-420));say('  ',await crash())
  await p.evaluate(()=>{const w=window.r=new WebSocket('ws://'+location.host+'/rails');w.onopen=()=>w.send('{"command":"x"}')});await sleep(1000);say('rows with rails',await rows())
  await f.evaluate(()=>[...document.querySelectorAll('[data-testid=column-operation]')].pop().click());await sleep(700);say('#200 open Rails message',await crash())
 }
 if(mode==='soak'){
  const mem=()=>f.evaluate(()=>Math.round(performance.memory.usedJSHeapSize/1e6)+'MB');say('#132 heap start',await mem())
  for(let n=0;n<8;n++){await p.evaluate(async n=>{for(let j=0;j<10;j++)await Promise.all([...Array(10)].map((_,i)=>fetch('/big',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:'query Q'+(n*100+j*10+i)+'{a}'})}).then(r=>r.text())))},n);await sleep(500);say('#132 after '+(n+1)*100+' x 100KB',await mem()+' '+await crash())}
 }

 const tid=t=>f.evaluate(t=>{const e=document.querySelector('[data-testid="'+t+'"]');if(!e)return 'MISSING '+t;(e.querySelector('input')||e).click();return 'clicked '+t},t)
 if(mode==='rails2'){
  await clickText('Subscriptions');await sleep(1000)
  await p.evaluate(()=>{const w=window.r=new WebSocket('ws://'+location.host+'/rails');w.onopen=()=>w.send('{"command":"x"}')});await sleep(1000)
  await f.evaluate(()=>document.querySelector('[data-testid=column-operation]').click());await sleep(600);say('#200 full message on',await crash());say(' ',await tid('show-full-websocket-message-checkbox'));await sleep(700);say('#200 full message off',await crash())
 }
 if(mode==='search'){
  await post('/graphql',{query:'query Find{a}'});await sleep(600);say('#179',await tid('search-button'));await sleep(500)
  const i=await f.$('[data-testid="search-input"]');say(' input found',!!i);const n=await f.$('input[placeholder="Search full request"]')
  for(const c of ['[','(','\\','[a','*','Find']){await f.evaluate(c=>{const e=document.querySelector('input[placeholder="Search full request"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,c);e.dispatchEvent(new Event('input',{bubbles:true}))},c);await sleep(900);say('  search '+c,await crash()+' results='+await f.evaluate(()=>document.querySelectorAll('[data-testid^=search-results]').length))}
 }
 if(mode==='mem'){
  const mem=()=>f.evaluate(async()=>{gc();await new Promise(r=>setTimeout(r,300));gc();return Math.round(performance.memory.usedJSHeapSize/1e6)+'MB'})
  const batch=k=>p.evaluate(async k=>{for(let j=0;j<10;j++)await Promise.all([...Array(20)].map((_,i)=>fetch('/big',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:'query Q'+k+'_'+j+'_'+i+'{a}'})}).then(r=>r.text())))},k)
  say('#132 after GC, start',await mem());for(let k=1;k<=3;k++){await batch(k);await sleep(1500);say('#132 after GC, '+k*20+'MB of responses',await mem())}
  say(' ',await tid('clear-network-table'));await sleep(1000);say('#132 after GC, cleared',await mem())
 }
 }catch(e){console.log(mode,'ERROR',e.message.slice(0,300))}
 clearTimeout(kill);await b.close();process.exit(0)
})()
