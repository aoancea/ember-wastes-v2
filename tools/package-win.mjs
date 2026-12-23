// Builds the Windows download: release/EmberWastes2-v<version>-windows-x64.zip. Needs Windows and an internet connection.
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process'; import sharp from 'sharp';
const ELECTRON = '45.8.2', PACKAGER = '20.3.1', pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')), out = path.resolve('release'), app = path.join(out, 'app'), run = c => execSync(c, { stdio: 'inherit' });
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(app, { recursive: true });
run(`npx vite build --outDir "${path.join(app, 'dist')}" --emptyOutDir`);
for (const f of ['main.cjs', 'preload.cjs']) fs.copyFileSync('desktop/' + f, path.join(app, f));
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: 'ember-wastes-2', productName: 'Ember Wastes 2', version: pkg.version, main: 'main.cjs', license: pkg.license }));

// An .ico is a small directory followed by PNG images.
const sizes = [16, 32, 48, 64, 128, 256], png = await Promise.all(sizes.map(s => sharp('desktop/icon.svg', { density: 288 }).resize(s, s).png().toBuffer())), head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let at = head.length;
sizes.forEach((s, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = s & 255; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(png[i].length, o + 8); head.writeUInt32LE(at, o + 12); at += png[i].length; }); const ico = path.join(out, 'icon.ico'); fs.writeFileSync(ico, Buffer.concat([head, ...png]));

run(`npx --yes @electron/packager@${PACKAGER} "${app}" EmberWastes2 --platform=win32 --arch=x64 --electron-version=${ELECTRON} --asar --icon="${ico}" --out="${out}" --overwrite --win32metadata.ProductName="Ember Wastes 2" --win32metadata.FileDescription="Ember Wastes 2" --win32metadata.CompanyName="Ember Wastes"`);
const dir = path.join(out, 'EmberWastes2'); fs.renameSync(path.join(out, 'EmberWastes2-win32-x64'), dir);
for (const f of fs.readdirSync(path.join(dir, 'locales'))) if (f !== 'en-US.pak') fs.rmSync(path.join(dir, 'locales', f)); // the game is in English

fs.renameSync(path.join(dir, 'LICENSE'), path.join(dir, 'LICENSE.electron.txt')); fs.copyFileSync('LICENSE', path.join(dir, 'LICENSE.txt'));
const libs = ['three', 'postprocessing', 'n8ao', 'meshoptimizer', '@fontsource/cinzel', '@fontsource/alegreya-sans'];
fs.writeFileSync(path.join(dir, 'THIRD-PARTY-NOTICES.txt'), 'Textures and scanned models: Poly Haven (https://polyhaven.com), CC0.\n\n' + libs.map(l => { const d = path.join('node_modules', l), f = fs.readdirSync(d).find(n => /^licen[sc]e/i.test(n)), j = JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')); if (!f) console.warn('no license file:', l); return `${'='.repeat(70)}\n${l} ${j.version} (${j.license})\n${'='.repeat(70)}\n${f ? fs.readFileSync(path.join(d, f), 'utf8') : 'License: ' + j.license}\n`; }).join('\n'));
fs.writeFileSync(path.join(dir, 'README.txt'), `Ember Wastes 2 v${pkg.version}\n\nRun EmberWastes2.exe to play. Keep all the files in this folder together.\nFull screen: Settings, F11 or Alt+Enter. Lower Settings > Graphics quality if the game is slow.\nSaves are kept in %APPDATA%\\Ember Wastes 2.\n\nhttps://github.com/aoancea/ember-wastes-v2\n`.replace(/\n/g, '\r\n'));
const zip = `EmberWastes2-v${pkg.version}-windows-x64.zip`; run(`C:\\Windows\\System32\\tar.exe -a -c -f "${path.join(out, zip)}" -C "${out}" EmberWastes2`);
console.log(zip, (fs.statSync(path.join(out, zip)).size / 1e6).toFixed(1) + ' MB');
