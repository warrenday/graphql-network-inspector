const http=require('http'),fs=require('fs'),path=require('path')
const nm=path.join(__dirname,'node_modules')
const page=`<!doctype html><title>t</title><script type="module">
import ky from '/ky/index.js'
const Q=n=>JSON.stringify({query:'query '+n+' { a }',operationName:n,variables:{}})
const H={'content-type':'application/json'}
window.go={
 plain:n=>fetch('/graphql',{method:'POST',headers:H,body:Q(n)}).then(r=>r.text()),
 request:n=>fetch(new Request(location.origin+'/graphql',{method:'POST',headers:H,body:Q(n)})).then(r=>r.text()),
 ky:n=>ky.create({hooks:{beforeRequest:[a=>{(a.request||a).headers.set('Authorization','Bearer x')}]}})(location.origin+'/graphql',{method:'POST',headers:H,body:Q(n)}).text(),
 doc:n=>fetch('/graphql?operationName='+n,{method:'POST',headers:H,body:JSON.stringify({documentId:'app~1',operationName:n,variables:{}})}).then(r=>r.text()),
 frag:n=>fetch('/graphql?query='+encodeURIComponent('query '+n+'($u:String!){route(url:$u){type ...on A{id} ...on B{uid}}}')+'&operationName='+n+'&variables='+encodeURIComponent('{"u":"/x.html"}')).then(r=>r.text()),
 push:()=>history.pushState({},'','?x='+Date.now()),
 sw:async(f)=>{await navigator.serviceWorker.register(f);await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}))},
}
window.ready=true</script>`
const sw=mock=>`self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(clients.claim()));self.addEventListener('fetch',e=>{if(!e.request.url.includes('/graphql'))return;e.respondWith(${mock?`new Response('{"data":{"a":"mock"}}',{headers:{'content-type':'application/json'}})`:'fetch(e.request)'})})`
http.createServer((q,r)=>{const u=q.url.split('?')[0]
 const send=(t,b)=>{r.setHeader('content-type',t);r.end(b)}
 if(u==='/graphql'){q.resume();return q.on('end',()=>send('application/json','{"data":{"a":1}}'))}
 if(u==='/sw-mock.js')return send('text/javascript',sw(true))
 if(u==='/sw-pass.js')return send('text/javascript',sw(false))
 if(u.startsWith('/ky/'))return send('text/javascript',fs.readFileSync(path.join(nm,'ky/distribution',path.normalize(u.slice(3)))))
 send('text/html',page)}).listen(+process.env.PORT||4977,'127.0.0.1')
