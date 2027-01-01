const s=JSON.parse(require('fs').readFileSync(process.argv[2]));const m=s.snapshot.meta,nf=m.node_fields,ef=m.edge_fields,NS=nf.length,ES=ef.length,N=s.nodes,E=s.edges,T=m.node_types[0],ET=m.edge_types[0],st=s.strings
const [iT,iN,iS,iE]=['type','name','self_size','edge_count'].map(x=>nf.indexOf(x)),cnt=N.length/NS
const type=i=>T[N[i*NS+iT]],name=i=>(st[N[i*NS+iN]]||'').slice(0,70),size=i=>N[i*NS+iS]
const agg={};for(let i=0;i<cnt;i++){const k=type(i)+' '+(/string/.test(type(i))?'':name(i));(agg[k]=agg[k]||[0,0])[0]+=size(i);agg[k][1]++}
console.log(Object.entries(agg).sort((a,b)=>b[1][0]-a[1][0]).slice(0,25).map(([k,v])=>k+' '+(v[0]/1e6).toFixed(1)+'MB x'+v[1]).join('\n'))
const first=new Uint32Array(cnt+1);let e=0;for(let i=0;i<cnt;i++){first[i]=e;e+=N[i*NS+iE]}first[cnt]=e
const par=new Int32Array(cnt).fill(-1),pe=new Int32Array(cnt),q=[0];par[0]=0
for(let h=0;h<q.length;h++){const i=q[h];for(let k=first[i];k<first[i+1];k++){if(ET[E[k*ES]]==='weak')continue;const t=E[k*ES+2]/NS;if(par[t]<0){par[t]=i;pe[t]=k;q.push(t)}}}
const en=k=>{const t=ET[E[k*ES]],n=E[k*ES+1];return t==='element'||t==='hidden'?'['+n+']':st[n]}
const path=i=>{const r=[];while(i!==0&&r.length<60){r.push(en(pe[i])+'→'+name(i)+'('+type(i)+')');i=par[i]}return r.reverse().join('\n    ')}
const groups={};for(let i=0;i<cnt;i++)if(size(i)>=+(process.argv[3]||50000)&&par[i]>=0){const sig=path(i).replace(/\[\d+\]/g,'[#]').replace(/Q\d+_\d+_\d+/g,'Q');(groups[sig]=groups[sig]||[0,0,i]);groups[sig][0]+=size(i);groups[sig][1]++}
console.log(Object.values(groups).sort((a,b)=>b[0]-a[0]).slice(0,5).map(v=>'\n### '+(v[0]/1e6).toFixed(1)+'MB x'+v[1]+'\n    '+path(v[2])).join('\n'))
console.log('\n==== depth/dominating edges for small Objects')
// subtree counts by BFS tree: attribute sizes up
const sub=new Float64Array(cnt);for(let h=q.length-1;h>0;h--){const i=q[h];sub[i]+=size(i);sub[par[i]]+=sub[i]}
// walk heavy path
const kids=Array.from({length:0});const ch=new Map();for(const i of q)if(i&&sub[i]>1.5e6){const p=par[i];(ch.get(p)||ch.set(p,[]).get(p)).push(i)}
const seen=[];const walk=(i,d)=>{for(const k of (ch.get(i)||[]).sort((a,b)=>sub[b]-sub[a]).slice(0,4)){if(seen.length>140)return;seen.push(' '.repeat(d)+en(pe[k])+'→'+name(k)+' ('+type(k)+') '+(sub[k]/1e6).toFixed(1)+'MB');walk(k,d+1)}}
walk(0,0);console.log(seen.join('\n'))
console.log('\n==== tails after last fiber')
const F=process.argv[4]||'Vl';const tails={};for(const i of q){if(type(i)!=='object'&&type(i)!=='closure')continue;let k=i,r=[];while(k&&name(k)!==F&&r.length<9){r.push(en(pe[k]).replace(/^\[\d+\]$/,'[#]')+(type(k)==='closure'?'()':''));k=par[k]}if(r.length>=9)r.push('…');const s=r.reverse().join('.');(tails[s]=tails[s]||[0,0,i]);tails[s][0]++;tails[s][1]+=size(i)}
console.log(Object.entries(tails).sort((a,b)=>b[1][0]-a[1][0]).slice(0,25).map(([k,v])=>v[0]+' '+(v[1]/1e6).toFixed(2)+'MB '+k).join('\n'))
// longest chain example of top
const ex=Object.values(tails).sort((a,b)=>b[0]-a[0])[0][2];const full=[];let z=ex;while(z&&full.length<4000){full.push(en(pe[z])+'→'+name(z));z=par[z]}
console.log('\nexample depth',full.length);console.log(full.slice(0,45).join('\n'))
