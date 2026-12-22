// Moteur de montage : chaque scène est une page HTML pilotée image par image (window.seek), filmée puis encodée.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'
import crypto from 'node:crypto'; import {spawn, spawnSync} from 'node:child_process'; import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright-core'
import {lireProjet, infosScene, coucheScene} from './projet.mjs'
const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let FF = 'ffmpeg'
if (spawnSync('ffmpeg', ['-version']).status !== 0) FF = (await import('ffmpeg-static')).default
const PY = process.platform === 'win32' ? 'python' : 'python3'
const [cmd, nom, ...reste] = process.argv.slice(2)
const opt = k => { const i = reste.indexOf('--' + k); return i < 0 ? null : reste[i + 1] }
const mort = m => { console.error('ERREUR : ' + m); process.exit(1) }
const AIDE = `Commandes :
  node moteur/cli.mjs apercu  <projet> [--t 1,2.5,4]        images fixes aux instants donnés
  node moteur/cli.mjs rendu   <projet> [--scene id] [--echelle 2] [--fps 60] [--crf 17] [--prises 8] [--fichier nom.mp4]   rendu MP4 (seules les scènes modifiées sont refaites)
  node moteur/cli.mjs clip    <projet> <video> [--nom rush] découpe une vidéo en images pour l'incruster`
if (!cmd || !nom) { console.log(AIDE); process.exit(0) }
const DOS = path.join(RACINE, 'projets', nom), SORTIE = path.join(DOS, 'sortie')
if (!fs.existsSync(path.join(DOS, 'projet.json'))) mort(`projets/${nom}/projet.json introuvable`)
const {P, MOTS, TOTAL} = lireProjet(DOS), {largeur: W, hauteur: H} = P, fps = +opt('fps') || P.fps || 30, ECH = +opt('echelle') || 1, CRF = String(+opt('crf') || 17), PRISES = +opt('prises') || {rendu: 8, apercu: 4}[cmd] || 1, SCENES_ = path.join(SORTIE, 'scenes')
if (!P.scenes.length && cmd !== 'clip') mort('ce projet n\'a pas encore de scène')
fs.mkdirSync(path.join(SORTIE, 'scenes'), {recursive: true})

const TYPES = {'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.wav':'audio/wav','.glb':'model/gltf-binary'}
const serveur = http.createServer((q, r) => {
  const f = path.normalize(path.join(RACINE, decodeURIComponent(new URL(q.url, 'http://x').pathname)))
  if (!f.startsWith(RACINE + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end() }
  r.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store'}); fs.createReadStream(f).pipe(r)
})
await new Promise(r => serveur.listen(0, '127.0.0.1', r))
const BASE = `http://127.0.0.1:${serveur.address().port}`
const urlScene = s => `${BASE}/projets/${encodeURIComponent(nom)}/scenes/${s.fichier}`
const infos = s => infosScene(P, MOTS, s, fps), couche = s => coucheScene(P, MOTS, s, `/projets/${encodeURIComponent(nom)}/medias/`)
const run = (b, a) => new Promise((ok, ko) => { const p = spawn(b, a, {stdio: ['ignore', 'ignore', 'pipe']}); let e = ''
  p.stderr.on('data', d => e += d); p.on('error', ko); p.on('close', x => x ? ko(new Error(e.slice(-1500))) : ok()) })

async function navigateur() {
  const args = process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-gpu', '--ignore-gpu-blocklist']
  for (const o of [process.env.CHROME && {executablePath: process.env.CHROME}, {channel: 'chrome'}, {channel: 'msedge'}].filter(Boolean))
    try { return await chromium.launch({...o, args}) } catch {}
  mort('ni Chrome ni Edge trouvé (sinon, donner le chemin dans la variable CHROME)')
}
async function ouvrir(nav, s) {
  const page = await nav.newPage({viewport: {width: W, height: H}, deviceScaleFactor: ECH}); const err = []
  page.on('pageerror', e => err.push(e.message)); page.on('console', m => m.type() === 'error' && /shader|WebGLProgram/i.test(m.text()) && err.push(m.text().slice(0, 900))); page.on('response', r => r.status() >= 400 && !r.url().endsWith('favicon.ico') && err.push(r.status() + ' ' + r.url()))
  await page.addInitScript(([i, c, p]) => { window.SCENE = i; window.COUCHE = c; window.PRISES = p }, [infos(s), couche(s), PRISES]); await page.addInitScript({path: path.join(RACINE, 'moteur', 'couche.js')})
  await page.goto(urlScene(s)); await page.waitForFunction(() => window.seek, null, {timeout: 20000}).catch(() => mort(`${s.id} : window.seek absent. ${err.join(' | ')}`))
  await page.evaluate(() => document.fonts.ready); if (err.length) mort(`${s.id} : ${err.join(' | ')}`)
  return {page, async photo(t) { await page.evaluate(async t => { await window.rendre(t); await new Promise(r => requestAnimationFrame(r)) }, t)
    if (err.length) mort(`${s.id} à ${t.toFixed(2)} s : ${err.join(' | ')}`)
    return page.screenshot({type: 'jpeg', quality: 92}) }}
}
function empreinte(s) { // une scène est refaite si elle, ses données ou un fichier partagé changent
  const h = crypto.createHash('sha1').update(JSON.stringify([infos(s), couche(s), ECH, CRF, PRISES]))
  h.update(fs.readFileSync(path.join(DOS, 'scenes', s.fichier)))
  for (const d of [path.join(DOS, 'commun'), path.join(RACINE, 'moteur')]) if (fs.existsSync(d))
    for (const f of fs.readdirSync(d).sort()) if (/\.(js|css)$/.test(f)) h.update(fs.readFileSync(path.join(d, f)))
  const a = path.join(DOS, 'medias'); if (fs.existsSync(a)) for (const f of fs.readdirSync(a, {recursive: true}).sort()) { const st = fs.statSync(path.join(a, f)); h.update(`${f}${st.size}${st.mtimeMs}`) }
  return h.digest('hex').slice(0, 12)
}
async function filmer(nav, s) {
  const fin = path.join(SORTIE, 'scenes', `${s.id}.mp4`), clef = fin + '.txt', emp = empreinte(s)
  if (fs.existsSync(fin) && fs.existsSync(clef) && fs.readFileSync(clef, 'utf8') === emp) return console.log(`  ${s.id} : inchangée`)
  const t0 = Date.now(), {page, photo} = await ouvrir(nav, s), n = Math.round(s.duree * fps), tmp = fin.replace('.mp4', '.tmp.mp4')
  const p = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-crf', CRF, '-preset', 'veryfast', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-video_track_timescale', '15360', tmp], {stdio: ['pipe', 'inherit', 'inherit']})
  const clos = new Promise(r => p.on('close', r))
  for (let i = 0; i < n; i++) { if (!p.stdin.write(await photo(i / fps))) await new Promise(r => p.stdin.once('drain', r)); if (process.env.MONTEUR_APPLI && i % 5 === 0) console.log(`@@${s.id} ${(i / n).toFixed(3)}`) }
  p.stdin.end(); if (await clos) mort('ffmpeg sur ' + s.id)
  await page.close(); fs.renameSync(tmp, fin); fs.writeFileSync(clef, emp); console.log(`  ${s.id} : ${n} images en ${((Date.now() - t0) / 1000).toFixed(0)} s`)
}

if (cmd === 'clip') {
  const n = opt('nom') || 'rush', d = path.join(DOS, 'medias', n); fs.rmSync(d, {recursive: true, force: true}); fs.mkdirSync(d, {recursive: true})
  await run(FF, ['-y', '-i', path.resolve(reste[0]), '-vf', `fps=${fps},scale='min(1920,iw)':-2`, '-q:v', '3', path.join(d, '%06d.jpg')])
  const nb = fs.readdirSync(d).length; fs.writeFileSync(path.join(d, 'clip.json'), JSON.stringify({images: nb, fps})); console.log(`${nb} images dans medias/${n}`); serveur.close()
} else if (cmd === 'apercu') {
  const ts = (opt('t') || P.scenes.map(s => s.debut + s.duree * .6).join(',')).split(',').map(Number), nav = await navigateur(), pages = {}
  fs.mkdirSync(path.join(SORTIE, 'apercus'), {recursive: true})
  for (const t of ts) { const s = P.scenes.findLast(s => t >= s.debut) || P.scenes[0]; pages[s.id] ??= await ouvrir(nav, s)
    fs.writeFileSync(path.join(SORTIE, 'apercus', `${t.toFixed(2).padStart(6, '0')}.jpg`), await pages[s.id].photo(t - s.debut)) }
  await nav.close(); serveur.close(); console.log(`${ts.length} images dans projets/${nom}/sortie/apercus`)
} else if (cmd === 'vignettes') { // une image par scène pour la timeline, et contrôle que la scène s'ouvre sans erreur
  const nav = await navigateur(), d = path.join(SORTIE, 'vignettes'); fs.mkdirSync(d, {recursive: true})
  const ids = opt('scenes')?.split(',')
  for (const s of P.scenes) if (!ids || ids.includes(s.id)) { const o = await ouvrir(nav, s); await o.photo(0); await o.photo(Math.max(0, s.duree - .04)); await o.photo(s.duree * .6)
    await o.page.setViewportSize({width: W, height: H}); fs.writeFileSync(path.join(d, s.id + '.jpg'), await o.page.screenshot({type: 'jpeg', quality: 70, scale: 'css'})); await o.page.close() }
  await nav.close(); serveur.close()
} else if (cmd === 'son') {
  serveur.close(); const r = spawnSync(PY, [path.join(RACINE, 'moteur', 'son.py'), DOS, String(TOTAL), FF], {stdio: 'inherit'}); process.exitCode = r.status ?? 1
} else if (cmd === 'rendu') {
  const file = P.scenes.filter(s => !opt('scene') || s.id === opt('scene')); if (!file.length) mort('scène inconnue')
  const paral = Math.max(1, Math.min(4, Math.floor(os.cpus().length / 2) || 1, file.length))
  await Promise.all(Array.from({length: Math.max(paral, os.cpus().length >= 2 ? Math.min(2, file.length) : 1)}, async () => { // un navigateur par file : dans un même navigateur, les scènes 3D attendent leur tour
    const nav = await navigateur(); while (file.length) await filmer(nav, file.shift()); await nav.close() }))
  serveur.close()
  if (opt('scene')) { const f = opt('fichier'); if (f) fs.copyFileSync(path.join(SORTIE, 'scenes', opt('scene') + '.mp4'), path.join(SORTIE, path.basename(f))); process.exit(0) }
  const liste = path.join(SORTIE, 'liste.txt'); fs.writeFileSync(liste, P.scenes.map(s => `file 'scenes/${s.id}.mp4'`).join('\n'))
  const muet = path.join(SORTIE, 'muet.mp4'), final = path.join(SORTIE, path.basename(opt('fichier') || `${nom}.mp4`))
  await run(FF, ['-y', '-f', 'concat', '-safe', '0', '-i', liste, '-c', 'copy', muet])
  if (P.son || P.scenes.some(s => s.bruitages?.length)) { const r = spawnSync(PY, [path.join(RACINE, 'moteur', 'son.py'), DOS, String(TOTAL), FF], {stdio: 'inherit'}); if (r.status) mort('son.py')
    await run(FF, ['-y', '-i', muet, '-i', path.join(SORTIE, 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', final])
  } else fs.copyFileSync(muet, final)
  console.log(`Vidéo : projets/${nom}/sortie/${path.basename(final)} (${TOTAL.toFixed(1)} s, ${Math.round(W * ECH)}x${Math.round(H * ECH)})`)
} else { console.log(AIDE); serveur.close() }
