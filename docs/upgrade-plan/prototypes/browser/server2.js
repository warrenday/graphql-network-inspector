const http=require('http'),{WebSocketServer}=require('ws')
const H=(r,t)=>r.writeHead(200,{'content-type':t}),J=JSON.stringify,sleep=ms=>new Promise(r=>setTimeout(r,ms))
const s=http.createServer(async(q,r)=>{const u=q.url.split('?')[0];let b='';for await(const c of q)b+=c
 if(u==='/slow'){await sleep(5000);H(r,'application/json');return r.end('{"data":{"a":1}}')}
 if(u==='/batch'){H(r,'application/json');return r.end('[{"data":{"a":1}},{"data":null,"errors":[{"message":"second failed"}]}]')}
 if(u==='/ftv1'){H(r,'application/json');return r.end('{"data":{"a":1},"extensions":{"ftv1":"GgwIAA=="}}')}
 if(u==='/big'){H(r,'application/json');return r.end(J({data:{a:'x'.repeat(100000)}}))}
 if(u==='/defer-old'||u==='/defer-new'){H(r,'multipart/mixed; boundary="-"');const o=u==='/defer-old'
  const parts=o?[{data:{user:{id:'1'}},hasNext:true},{incremental:[{data:{name:'Ann'},path:['user']}],hasNext:false}]:[{data:{user:{id:'1'}},pending:[{id:'0',path:['user']}],hasNext:true},{incremental:[{id:'0',data:{name:'Ann'}}],completed:[{id:'0'}],hasNext:false}]
  for(const p of parts){r.write('\r\n---\r\ncontent-type: application/json\r\n\r\n'+J(p));await sleep(300)}return r.end('\r\n-----\r\n')}
 if(u==='/sse'){H(r,'text/event-stream');for(let i=0;i<20&&!r.destroyed;i++){r.write('event: next\ndata: '+J({data:{tick:i}})+'\n\n');await sleep(400)}return r.end()}
 if(u.startsWith('/graphql')){H(r,'application/json');return r.end('{"data":{"a":1}}')}
 H(r,'text/html');r.end('<!doctype html><title>t</title><script>window.ready=true</script>')})
new WebSocketServer({server:s}).on('connection',(w,q)=>{w.on('message',m=>{m=JSON.parse(m)
 if(q.url==='/rails')return w.send(J({identifier:'{"channel":"G"}',message:{data:{tick:1}}}))
 if(m.type==='connection_init')w.send(J({type:'connection_ack'}))
 if(m.type==='subscribe')w.send(J({id:m.id,type:'next',payload:{data:{['from_'+m.id]:1}}}))})})
s.listen(+process.env.PORT,'127.0.0.1')
