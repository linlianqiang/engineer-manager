import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';

// Build the actual UI; hash routing also works when opening preview.html via file://.
const result=await build({
 entryPoints:['src/main.tsx'],bundle:true,write:false,outdir:'preview-output',
 charset:'utf8',format:'iife',platform:'browser',target:'es2020',minify:true,
 define:{'process.env.NODE_ENV':'"production"','import.meta.env.VITE_AUTH_MODE':'"demo"'},
 plugins:[{name:'preview-router',setup(builder){
  builder.onLoad({filter:/src\/main\.tsx$/},async args=>({
   contents:(await readFile(args.path,'utf8')).replaceAll('BrowserRouter','HashRouter'),
   loader:'tsx'
  }));
 }}]
});
const js=result.outputFiles.find(f=>f.path.endsWith('.js'))?.text;
const css=result.outputFiles.find(f=>f.path.endsWith('.css'))?.text||'';
if(!js)throw new Error('Preview bundle missing');
const html=`<!doctype html>
<!-- Generated from src/main.tsx by npm run build:preview. Do not edit manually. -->
<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>港安消防 · 管理系统预览</title><style>${css.replace(/<\/style/gi,'<\\/style')}</style></head><body><div id="root"></div><script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
await writeFile('preview.html',html);
console.log('Generated preview.html from current React source (standalone, offline).');
