import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
rmSync('dist',{recursive:true,force:true});mkdirSync('dist');
for(const f of readdirSync('.'))if(f.endsWith('.html')||['_headers','_redirects','robots.txt','sitemap.xml','favicon.ico'].includes(f))cpSync(f,'dist/'+f);
for(const d of ['images','css','js','videos'])if(existsSync(d))cpSync(d,'dist/'+d,{recursive:true});
