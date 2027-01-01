const L=require('./lib'),{sleep}=L
;(async()=>{await L.start()
for(const theme of ['dark','light'])for(const w of [400,700,1400]){const t=theme+'-'+w,base={theme,w,h:560}
 let p=await L.open(base);await p.shot('empty-'+t);await p.close()
 p=await L.open({...base,entries:L.entries()});await p.shot('table-'+t)
 await p.row('GetUser');for(const k of ['headers','request','response','response-raw']){await p.tab(k);await p.shot('tab-'+k+'-'+t)}
 await p.keyboard.down('MetaLeft');await p.keyboard.press('KeyF');await p.keyboard.up('MetaLeft');await sleep(200);await p.keyboard.type('post');await sleep(700);await p.shot('localsearch-'+t);await p.keyboard.press('Escape')
 await p.row('TracedQuery');await p.tab('tracing');await p.shot('tracing-'+t)
 await p.row('UpdateProfile');await p.shot('blank-after-tracing-'+t)
 await p.tab('request');await p.row('BatchOne');await p.shot('batch-'+t)
 await p.row('PersistedThing');await p.shot('persisted-'+t)
 await p.row('GetUserWithErrors');await p.tab('response');await p.shot('errors-'+t)
 await p.row('Incremental');await p.shot('incremental-'+t);await p.evaluate(()=>[...document.querySelectorAll('button')].find(b=>/Timeline/.test(b.innerText))?.click());await sleep(300);await p.shot('timeline-'+t)
 await p.row('TooLarge');await p.tab('response-raw');await p.shot('toolarge-'+t);await p.tab('request')
 await p.tid('close-side-panel')
 await p.evaluate(()=>[...document.querySelectorAll('[data-testid=search-button]')].pop().click());await sleep(500);await p.type('[data-testid=search-input]','ann');await sleep(700);await p.shot('search-'+t)
 await p.close()
 p=await L.open({...base,entries:L.entries().slice(0,2),storage:{operationFilters:{query:true,mutation:true,persisted:true,subscription:true}}});await L.sub(p);await p.shot('subs-table-'+t);await p.row('subscription');await p.shot('subs-messages-'+t);await p.close()
}
console.log('404s',[...L.missing]);await L.stop()})().catch(e=>{console.log(e);process.exit(1)})
