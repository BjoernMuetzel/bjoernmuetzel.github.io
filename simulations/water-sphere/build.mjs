/** Build a dependency-free, file://-compatible single HTML distribution. */
import { readFile, writeFile } from 'node:fs/promises';
const files=['geometry','model','renderer','app'];
const parts=[];
for(const name of files){
  const source=await readFile(new URL(`src/${name}.js`,import.meta.url),'utf8');
  parts.push(`\n/* ===== ${name}.js ===== */\n`+source.replace(/^import .*;\s*$/gm,'').replace(/^export /gm,''));
}
const html=await readFile(new URL('index.html',import.meta.url),'utf8');
const css=await readFile(new URL('style.css',import.meta.url),'utf8');
const output=html.replace('<link rel="stylesheet" href="style.css">',`<style>\n${css}\n</style>`).replace('<script type="module" src="src/app.js"></script>',()=>`<script type="module">\n${parts.join('\n')}\n</script>`);
await writeFile(new URL('standalone.html',import.meta.url),output);
console.log('Built standalone.html');
