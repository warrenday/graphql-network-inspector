// find class-like tokens in src which produce no rule in the built css
const fs=require('fs'),path=require('path'),cp=require('child_process')
const css=fs.readFileSync(__dirname+'/../ext-chrome/static/css/main.26922c8e.css','utf8')
const files=cp.execSync("find ../clean/src/components ../clean/src/containers ../clean/src/hooks ../clean/src/theme.ts -name '*.ts*' | grep -v test",{cwd:__dirname}).toString().trim().split('\n')
const esc=t=>t.replace(/[^a-zA-Z0-9_-]/g,c=>'\\'+c)
for(const f of files){const s=fs.readFileSync(path.resolve(__dirname,f),'utf8');s.split('\n').forEach((l,i)=>{
 if(/import /.test(l)||!/(className|["'`].*(-|flex|hidden|relative|border).*["'`]|hover:|px-)/.test(l))return
 for(const m of l.matchAll(/["'`]([^"'`]*)["'`]|^\s+([a-z][^{}<>()=;]*)$/g)){for(const t of (m[1]||m[2]||'').split(/\s+/)){if(/^-?[a-z][a-z0-9:\/\[\]#.%-]*$/.test(t)&&(/-|:/.test(t)||/className/.test(l))&&!css.includes('.'+esc(t)))console.log(f.replace('../clean/src/','')+':'+(i+1),t)}}})}
