// Builds build/bookmarklet.txt (for Safari) and build/demo.js (UI + simulated cluster for the installer page)
const fs = require('fs');
const { minify } = require('terser');
const core = fs.readFileSync('src/core.js', 'utf8');
const real = fs.readFileSync('src/real.js', 'utf8');
const mock = fs.readFileSync('src/mock.js', 'utf8');
const params = fs.readFileSync('test/params.json', 'utf8');
const dp = JSON.parse(params);
const setv = (n, v) => { const x = dp.params.find(p => p.name === n); if (x) x.value = v; };
const demoParams = JSON.stringify(dp);

(async () => {
  fs.mkdirSync('build', { recursive: true });
  const launch = fs.readFileSync('src/launch.js', 'utf8');
  const stop = "for(var i=setInterval(function(){},1e9);i>0;i--){clearInterval(i);clearTimeout(i)}";
  const bm = `(function(){${core}${real}${launch}launch(function(){${stop}DR(realEnv())})})()`;
  const m = await minify(bm, { compress: { passes: 2 }, mangle: true, format: { ascii_only: true, comments: false } });
  let code = m.code.replace(/\n/g, ' ');
  const url = 'javascript:' + code.replace(/%/g, '%25').replace(/#/g, '%23');
  fs.writeFileSync('build/bookmarklet.txt', url);
  fs.writeFileSync('build/bookmarklet.min.js', code);
  // Built-in page for the firmware: same UI, no bookmark wrapper; the original page moves to /classic
  const nat = await minify(`(function(){${core}${real}window.__drOn=1;DR(realEnv({portal:'/classic'}))})()`, { compress: { passes: 2 }, mangle: true, format: { ascii_only: true, comments: false } });
  fs.mkdirSync('build/native', { recursive: true });
  fs.writeFileSync('build/native/remote.html', '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Digifiz Remote</title></head><body><script>' + nat.code + '</script></body></html>\n');
  const demo = await minify(`${core}${mock}`, { compress: { passes: 2 }, mangle: { reserved: ['DR', 'mockDevice', 'mockEnv'] }, format: { ascii_only: true }, toplevel: false });
  fs.writeFileSync('build/demo.js', demo.code + `\nDR(mockEnv(mockDevice(${demoParams}),function(){var t=document.getElementById('toast');t.textContent='On the cluster this opens the original page';t.className='on';setTimeout(function(){t.className=''},2400)}));`);
  console.log('bookmarklet chars:', url.length, ' demo chars:', fs.statSync('build/demo.js').size);
})();
