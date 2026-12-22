// Contrôle avant publication : syntaxe, paquet, puis une vraie mise à jour d'une ancienne version vers celle-ci.
// Usage : node outils/verifier.mjs   (après npm ci et pip install numpy)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'
import {spawn, spawnSync} from 'node:child_process'; import {fileURLToPath} from 'node:url'
import {lireZip} from '../appli/zip.mjs'
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PY = process.platform === 'win32' ? 'python' : 'python3'
const ok = m => console.log('ok   ' + m), non = m => { console.error('NON  ' + m); process.exit(1) }
const lancer = (c, a, o = {}) => { const r = spawnSync(c, a, {cwd: R, encoding: 'utf8', ...o}); if (r.status !== 0) non(`${c} ${a.join(' ')}\n${r.stderr || r.error || ''}`); return r.stdout }
for (const d of ['appli', 'moteur', 'outils', 'bureau/src']) for (const f of fs.readdirSync(path.join(R, d))) if (/\.m?js$/.test(f)) lancer(process.execPath, ['--check', path.join(d, f)])
for (const d of ['moteur', 'outils']) for (const f of fs.readdirSync(path.join(R, d))) if (f.endsWith('.py')) lancer(PY, ['-c', 'import ast,sys;ast.parse(open(sys.argv[1],encoding="utf-8").read())', path.join(d, f)])
ok('syntaxe')
console.log('     ' + lancer(PY, ['outils/emballer.py'], {env: {...process.env, PYTHONIOENCODING: 'utf-8'}}).trim()); const V = JSON.parse(fs.readFileSync(path.join(R, 'construit/version.json'), 'utf8')); ok('paquet')
// ancienne version factice, installée dans un dossier à part, qui se met à jour depuis un petit serveur local
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-')), I = path.join(T, 'Point-Virgule')
for (const f of lireZip(fs.readFileSync(path.join(R, 'construit/Point-Virgule.zip')))) { const c = path.join(T, f.nom); fs.mkdirSync(path.dirname(c), {recursive: true}); fs.writeFileSync(c, f.lire()) }
fs.symlinkSync(path.join(R, 'node_modules'), path.join(I, 'node_modules'), 'junction')
const pj = path.join(I, 'package.json'); fs.writeFileSync(pj, fs.readFileSync(pj, 'utf8').replace(`"${V.version}"`, '"0.0.1"')); fs.rmSync(path.join(I, 'modeles'), {recursive: true, force: true})
const temoin = path.join(I, 'projets', 'temoin'); fs.cpSync(path.join(I, 'projets', 'buron'), temoin, {recursive: true}); const P0 = fs.readFileSync(path.join(temoin, 'projet.json'), 'utf8')
const depot = http.createServer((q, r) => { const f = path.join(R, 'construit', path.basename(q.url)); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.end(fs.readFileSync(f)) }); await new Promise(r => depot.listen(0, '127.0.0.1', r))
const port = 4700 + process.pid % 200 * 2, base = `http://127.0.0.1:${port}`; let code, journal = ''
const s = spawn(process.execPath, ['appli/serveur.mjs'], {cwd: I, env: {...process.env, PORT: port, SANS_NAVIGATEUR: '1', PV_MAJ: `http://127.0.0.1:${depot.address().port}/`, PV_TELECH: T}}); s.stdout.on('data', d => journal += d); s.stderr.on('data', d => journal += d); s.on('exit', c => code = c)
const fin = m => { s.kill(); non(m + '\n' + journal.slice(-1500)) }; const minuteur = setTimeout(() => fin('trop long'), 90000)
let page = ''; for (let i = 0; i < 80 && !page; i++) { await new Promise(r => setTimeout(r, 250)); page = await fetch(base).then(r => r.text()).catch(() => '') } if (!page.includes('Point-Virgule')) fin("l'appli ne démarre pas"); ok("l'appli démarre")
const jeton = (page.match(/data-jeton="([0-9a-f]{36})"/) || [])[1]; if (!jeton) fin('jeton introuvable dans la page')
const api = (u, o) => fetch(base + u, {method: o ? 'POST' : 'GET', headers: {'content-type': 'application/json', 'x-jeton': jeton, origin: base}, body: o && JSON.stringify(o)}).then(async r => ({s: r.status, t: await r.text()}))
const m = await api('/api/maj'); if (!m.t.includes(V.version)) fin('mise à jour non détectée : ' + m.t.slice(0, 300)); ok(`mise à jour détectée : ${V.version}`)
const g = await api('/api/majAuto', {}); if (g.s !== 200) fin('installation refusée : ' + g.t.slice(0, 300)); for (let i = 0; i < 40 && code === undefined; i++) await new Promise(r => setTimeout(r, 250))
if (code !== 42) fin(`redémarrage attendu (42), reçu ${code}`); if (JSON.parse(fs.readFileSync(pj)).version !== V.version || !fs.existsSync(path.join(I, 'modeles'))) fin('fichiers non remplacés'); if (fs.readFileSync(path.join(temoin, 'projet.json'), 'utf8') !== P0) fin('un projet a été modifié'); ok('mise à jour installée, projets intacts')
clearTimeout(minuteur); depot.close(); depot.closeAllConnections?.(); fs.rmSync(path.join(I, 'node_modules')); fs.rmSync(T, {recursive: true, force: true}); console.log('Tout est bon.'); process.exit(0)
