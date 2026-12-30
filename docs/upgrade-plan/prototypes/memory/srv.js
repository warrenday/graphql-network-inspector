const http=require('http'),{WebSocketServer}=require('ws')
const J=JSON.stringify,sleep=ms=>new Promise(r=>setTimeout(r,ms))
const s=http.createServer(async(q,r)=>{const u=q.url.split('?')[0];let b='';for await(const c of q)b+=c
 const send=(t,b,c=200,h={})=>{r.writeHead(c,{'content-type':t,...h});r.end(b)}
 if(u==='/redir')return send('text/plain','',307,{location:'/graphql'})
 if(u==='/str')return send('application/json','"Unauthorized"',401)
 if(u==='/html')return send('text/html','<h1>502 Bad Gateway</h1>',502)
 if(u==='/created')return send('application/json','{"data":{"a":1}}',201)
 if(u==='/slow'){await sleep(400);return send('application/json','{"data":{"a":1}}')}
 if(u==='/gqljson')return send('application/graphql-response+json; charset=utf-8','{"data":{"a":"é日本"}}')
 if(u==='/defer'){r.writeHead(200,{'content-type':'multipart/mixed; boundary="-"'});for(const p of [{data:{user:{id:'é日本'}},hasNext:true},{incremental:[{data:{name:'Ann'},path:['user']}],hasNext:false}]){r.write('\r\n---\r\ncontent-type: application/json\r\n\r\n'+J(p));await sleep(50)}return r.end('\r\n-----\r\n')}
 if(u==='/sw.js')return send('text/javascript',`self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(clients.claim()));self.addEventListener('fetch',e=>{const u=e.request.url;if(u.includes('/mockgraphql'))return e.respondWith(new Response('{"data":{"a":"mock"}}',{headers:{'content-type':'application/json'}}));if(u.includes('graphql')||u.includes('/slow'))e.respondWith(fetch(e.request))})`)
 if(u.includes('graphql')||u==='/v1.0/gq')return send('application/json','{"data":{"a":1}}')
 if(u==='/junk')return send('application/json','{}')
 send('text/html','<!doctype html><title>t</title><script>window.ready=true</script>')})
new WebSocketServer({server:s}).on('connection',(w,q)=>{let n=0;const t=setInterval(()=>w.send(J({id:'1',type:'next',payload:{data:{tick:n++}}})),400);w.on('close',()=>clearInterval(t));w.on('message',()=>{})})
s.listen(+process.env.PORT,'127.0.0.1')
