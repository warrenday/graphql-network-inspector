import socket,json,subprocess,tempfile,time,os,sys
S=os.environ['S'];prof=tempfile.mkdtemp(prefix='ffprof-',dir=S)
open(prof+'/user.js','w').write('user_pref("marionette.port",2899);user_pref("xpinstall.signatures.required",false);user_pref("browser.shell.checkDefaultBrowser",false);')
ff=subprocess.Popen([S+'/browsers/Firefox.app/Contents/MacOS/firefox','--headless','--marionette','--remote-allow-system-access','--no-remote','--profile',prof],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,env={**os.environ,'MOZ_REMOTE_ALLOW_SYSTEM_ACCESS':'1'})
srv=subprocess.Popen(['node','-e',"require('./ffserver.js')"],cwd=S+'/harness',env=os.environ.copy())
try:
    for _ in range(60):
        try: s=socket.create_connection(('127.0.0.1',2899),timeout=45);break
        except OSError: time.sleep(.3)
    f=s.makefile('rb');n=0
    def rd():
        l=b''
        while True:
            c=f.read(1)
            if c==b':':break
            l+=c
        return json.loads(f.read(int(l)))
    rd()
    def cmd(name,p={}):
        global n;n+=1;m=json.dumps([0,n,name,p]).encode();s.sendall(str(len(m)).encode()+b':'+m);r=rd()
        if r[2]:raise Exception(name+': '+r[2]['message'][:500])
        return r[3]
    cap=cmd('WebDriver:NewSession');print('Firefox',cap['capabilities']['browserVersion'])
    cmd('WebDriver:SetTimeouts',{'script':30000})
    cmd('Addon:Install',{'path':S+'/ffprobe.xpi','temporary':True})
    print('addon',cmd('Addon:Install',{'path':S+'/fftmp/ext.xpi','temporary':True}))
    cmd('WebDriver:Navigate',{'url':'http://127.0.0.1:4992/'})
    cmd('Marionette:SetContext',{'value':'chrome'})
    r=cmd('WebDriver:ExecuteAsyncScript',{'args':[],'newSandbox':True,'script':r'''
const done=arguments[arguments.length-1];(async()=>{
 const w=Services.wm.getMostRecentWindow("navigator:browser");
 const {require}=ChromeUtils.importESModule("resource://devtools/shared/loader/Loader.sys.mjs");
 const {gDevTools}=require("devtools/client/framework/devtools");
 const sleep=ms=>new Promise(r=>w.setTimeout(r,ms));
 const tb=await gDevTools.showToolboxForTab(w.gBrowser.selectedTab,{toolId:"webconsole"});
 await sleep(3000);
 const tools=tb.getAdditionalTools?tb.getAdditionalTools().map(t=>({id:t.id,label:t.label})):[];
 const t=tools.find(t=>/GraphQL/.test(t.label));
 if(t){await tb.selectTool(t.id);await sleep(5000)}
 const pr=tools.find(t=>/ProbePanel/.test(t.label));if(pr){await tb.selectTool(pr.id);await sleep(2500)} w.gBrowser.selectedBrowser.fixupAndLoadURIString('http://127.0.0.1:4992/#go',{triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()});await sleep(6000);
 const store=Cc["@mozilla.org/consoleAPI-storage;1"].getService(Ci.nsIConsoleAPIStorage);
 const api=store.getEvents().filter(e=>/moz-extension/.test(e.filename||"")).map(e=>e.level+": "+e.arguments.map(a=>{try{return String(a&&a.message||a).slice(0,300)}catch(x){return "?"}}).join(" "));
 const errs=Services.console.getMessageArray().map(m=>String(m.message||m)).filter(m=>/moz-extension|graphqlnetwork|manifest/i.test(m)).map(m=>m.slice(0,300));
 let lim;try{lim=Services.prefs.getIntPref("devtools.netmonitor.responseBodyLimit")}catch(e){lim=String(e)}
 done({tools,api,errs,responseBodyLimit:lim})
})().catch(e=>done({fail:String(e)+e.stack}))'''})
    print(json.dumps(r['value'],indent=1)[:5000])
except Exception as e: print('ERROR',e)
finally: ff.kill();srv.kill()
