// Serves a build statically (default ext-chrome, CSS override possible) and opens it with a controllable fake chrome.* API
const pp=require('puppeteer-core'),fs=require('fs'),http=require('http'),path=require('path'),os=require('os')
const S=path.resolve(__dirname,'..'),SHOTS=process.env.SHOTS||__dirname+'/shots'
const exe=S+'/browsers/chrome/mac_arm-159.0.8154.112/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.json':'application/json'}
const missing=new Set()
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html'
 let f=S+'/ext-chrome'+u;if(process.env.CSS&&/static\/css\/main/.test(u))f=process.env.CSS
 if(!fs.existsSync(f)){missing.add(u);r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':T[path.extname(f)]||'text/plain'});let b=fs.readFileSync(f);if(process.env.CSS&&/js/.test(f))b=b.toString().replace(/shadow-sm"/g,'shadow-xs"').replace(/ rounded (hover|text-xs|p-3)/g,' rounded-sm $1').replace(/purple-200 rounded"/g,'purple-200 rounded-sm"');r.end(b)})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const fake=(cfg)=>{
 const ev=()=>{const l=[];return{l,addListener:f=>l.push(f),removeListener:f=>{const i=l.indexOf(f);if(i>=0)l.splice(i,1)},hasListener:()=>false}}
 const mk=e=>({startedDateTime:new Date().toISOString(),time:e.time??42.5,cache:{},timings:{},
  request:{url:e.url||'https://api.example.com/graphql',method:'POST',httpVersion:'h2',queryString:[],cookies:[],headersSize:100,bodySize:100,headers:e.reqHeaders||[{name:'content-type',value:'application/json'},{name:'authorization',value:'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'},{name:'x-request-id',value:'f94bd6d9-8d7a'}],postData:{mimeType:'application/json',text:JSON.stringify(e.body)}},
  response:{status:e.status??200,statusText:'OK',httpVersion:'h2',cookies:[],headersSize:100,bodySize:e.size??(e.raw||JSON.stringify(e.res)||'').length,redirectURL:'',content:{size:1,mimeType:'application/json'},headers:e.resHeaders||[{name:'content-type',value:'application/json'},{name:'cache-control',value:'no-store'}]},
  getContent:cb=>cb(e.raw||JSON.stringify(e.res),'')})
 const entries=(cfg.entries||[]).map(mk)
 const store=cfg.storage||{}
 const c={devtools:{inspectedWindow:{tabId:1},panels:{themeName:cfg.theme==='light'?'default':'dark'},network:{getHAR:cb=>cb({entries}),onRequestFinished:ev(),onNavigated:ev()}},
  webRequest:{onBeforeRequest:ev(),onBeforeSendHeaders:ev(),onCompleted:ev(),onErrorOccurred:ev()},
  runtime:{lastError:undefined,getPlatformInfo:cb=>cb({os:'mac'}),onMessage:ev(),getURL:x=>x},
  storage:{local:{get:(k,cb)=>{const r={...store};return cb?cb(r):Promise.resolve(r)},set:(o,cb)=>{Object.assign(store,o);cb&&cb();return Promise.resolve()}},onChanged:ev()},
  debugger:{attach:(t,v,cb)=>cb&&cb(),detach:(t,cb)=>cb&&cb(),sendCommand:(t,m,p,cb)=>cb&&cb(),onEvent:ev(),onDetach:ev()}}
 Object.defineProperty(window,'chrome',{value:c,configurable:true,writable:true})
 window.__store=store
 window.__finish=e=>c.devtools.network.onRequestFinished.l.forEach(f=>f(mk(e)))
 window.__dbg=(m,p)=>c.debugger.onEvent.l.slice().forEach(f=>f({tabId:1},m,p))
 window.__pending=(id,body)=>{const d={requestId:id,url:'https://api.example.com/graphql',method:'POST',tabId:1,type:'xmlhttprequest',timeStamp:1,requestBody:{raw:[{bytes:new TextEncoder().encode(JSON.stringify(body)).buffer}]}};c.webRequest.onBeforeRequest.l.forEach(f=>f(d));setTimeout(()=>c.webRequest.onBeforeSendHeaders.l.forEach(f=>f({...d,requestHeaders:[{name:'content-type',value:'application/json'}]})),50)}
 const open=window.open;window.open=u=>{window.__opened=u}
}
let b,port
exports.start=async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));port=srv.address().port;b=await pp.launch({executablePath:exe,headless:true,args:['--no-first-run','--hide-scrollbars=false']});return b}
exports.stop=async()=>{await b.close();srv.close()}
exports.missing=missing;exports.sleep=sleep;exports.SHOTS=SHOTS
exports.open=async(o={})=>{const p=await b.newPage();await p.setViewport({width:o.w||1400,height:o.h||500,deviceScaleFactor:2});if(o.media)await p.emulateMediaFeatures([{name:'prefers-color-scheme',value:o.media}]);p.on('pageerror',e=>console.log('PAGEERROR',e.message.slice(0,200)));if(!o.nofake)await p.evaluateOnNewDocument(fake,o)
 await p.goto('http://127.0.0.1:'+port+'/');await sleep(o.wait||700)
 p.shot=async n=>{await p.screenshot({path:SHOTS+'/'+n+'.png'})}
 p.row=async n=>{const ok=await p.evaluate(n=>{const e=[...document.querySelectorAll('[data-testid=column-operation]')].find(e=>e.innerText.includes(n));if(!e)return false;e.closest('td').click();return true},n);await sleep(450);if(!ok)console.log('NO ROW',n)}
 p.tab=async n=>{await p.evaluate(n=>{const e=document.querySelector('[data-testid="tab-button-'+n+'"]');e?e.click():0},n);await sleep(450)}
 p.tid=async n=>{const h=await p.$('[data-testid="'+n+'"]');if(!h)return console.log('NO',n);await h.evaluate(e=>e.click());await sleep(450)}
 return p}
const q=(name,vars={},kind='query')=>({query:`${kind} ${name}($id: ID!, $first: Int) { node(id: $id) { id ... on User { name email posts(first: $first) { edges { node { id title body } } } } } }`,operationName:name,variables:vars})
exports.q=q
const user={node:{id:'u_1',name:'Ann Example',email:'ann@example.com',active:true,score:4.2,manager:null,posts:{edges:Array.from({length:12},(_,i)=>({node:{id:'p_'+i,title:'Post number '+i,body:'Lorem ipsum dolor sit amet, consectetur adipiscing elit '+i}}))}}}
exports.user=user
const tracing={version:1,startTime:'2021-01-01T00:00:00Z',endTime:'2021-01-01T00:00:01Z',duration:100000000,execution:{resolvers:Array.from({length:30},(_,i)=>({path:['node','posts',i,'someFieldName'],parentType:i%5?'Post':'Query',fieldName:'x',returnType:'String',startOffset:i*3300000,duration:(30-i)*600000+100000}))}}
exports.entries=()=>[
 {body:q('GetUser',{id:'u_1',first:10}),res:{data:user}},
 {body:q('UpdateProfile',{id:'u_1'},'mutation'),res:{data:{ok:true}},status:201,time:1234},
 {body:q('NoContent',{},'mutation'),res:{data:null},status:204,time:9},
 {body:q('Cached',{id:'1'}),res:{data:{a:1}},status:304},
 {body:q('NotFound',{id:'1'}),res:{error:'nope'},status:404},
 {body:q('ServerError',{id:'1'}),res:{errors:[{message:'Internal server error'}]},status:502,time:30123},
 {body:q('GetUserWithErrors',{id:'u_2'}),res:{data:null,errors:Array.from({length:12},(_,i)=>({message:'Field error '+i,path:['node',i]}))}},
 {body:{operationName:'PersistedThing',variables:{a:1},extensions:{persistedQuery:{version:1,sha256Hash:'ecf4edb46db40b5132295c0291d62fb65d6759a9eedfa4d5d612dd5ec54a6b38'}}},res:{data:{a:1}}},
 {body:[q('BatchOne',{id:'1'}),q('BatchTwo',{id:'2'}),q('BatchThree')],res:[{data:{a:1}},{data:null,errors:[{message:'second failed'}]},{data:{b:2}}]},
 {body:q('TracedQuery',{id:'1'}),res:{data:user,extensions:{tracing}}},
 {body:q('AVeryLongOperationNameThatKeepsGoingBecauseSomeTeamsLoveDescriptiveOperationNamesForEverything',{id:'1'}),res:{data:{a:1}},url:'https://api.example.com/some/very/long/path/to/graphql?operation=AVeryLongOperationName&tenant=1234567890&region=eu-west-1'},
 {body:q('Incremental',{id:'1'}),raw:'\r\n---\r\ncontent-type: application/json\r\n\r\n{"data":{"user":{"id":"1"}},"hasNext":true}\r\n---\r\ncontent-type: application/json\r\n\r\n{"incremental":[{"data":{"name":"Ann"},"path":["user"]}],"hasNext":false}\r\n-----\r\n',resHeaders:[{name:'content-type',value:'multipart/mixed; boundary="-"'}]},
 {body:q('TooLarge',{id:'1'}),res:{data:{items:Array.from({length:12000},(_,i)=>({id:i,title:'Item number '+i,body:'x'.repeat(120)}))}}},
]
exports.sub=async p=>{await p.evaluate(()=>{const d=window.__dbg;d('Network.webSocketCreated',{requestId:'ws1',url:'wss://api.example.com/graphql'});d('Network.webSocketHandshakeResponseReceived',{requestId:'ws1',response:{status:101,headers:{upgrade:'websocket'},requestHeaders:{Host:'api.example.com'}}})
 d('Network.webSocketFrameSent',{requestId:'ws1',response:{payloadData:JSON.stringify({id:'1',type:'subscribe',payload:{query:'subscription OnTick($a: Int) { tick(a: $a) { id value } }',variables:{a:1}}})}})
 for(let i=0;i<8;i++)d('Network.webSocketFrameReceived',{requestId:'ws1',response:{payloadData:JSON.stringify({id:'1',type:'next',payload:{data:{tick:{id:i,value:'value '+i}}}})}})});await sleep(500)}
