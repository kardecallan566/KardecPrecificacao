import {mkdir,copyFile,cp,rm} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});await mkdir('dist',{recursive:true});
await copyFile('index.html','dist/index.html');await cp('assets','dist/assets',{recursive:true});await cp('admin','dist/admin',{recursive:true});await copyFile('server/pricing.js','dist/assets/pricing.js');await copyFile('_headers','dist/_headers');await copyFile('_redirects','dist/_redirects');await copyFile('404.html','dist/404.html');await copyFile('manifest.webmanifest','dist/manifest.webmanifest');
console.log('Static Pages assets built to dist/');
