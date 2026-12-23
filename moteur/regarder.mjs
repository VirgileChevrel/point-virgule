// Regarde une vidéo publique (TikTok, YouTube) ou un fichier local, comme un spectateur : elle est lue dans le lecteur
// officiel du site, des images sont notées au passage. Rien n'est téléchargé, le son n'est pas analysé.
// Usage : node moteur/regarder.mjs <dossier de sortie> <lien ou fichier>   →   planche-1.jpg…, infos.json
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {spawnSync} from 'node:child_process'; import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'

const HOTES = /^(?:www\.|m\.|vm\.|vt\.|music\.)?(?:tiktok\.com|youtube\.com|youtu\.be|youtube-nocookie\.com)$/
export function liens(texte) { // les liens de vidéos présents dans un texte, sans doublon
  return [...new Set((String(texte || '').match(/https?:\/\/[^\s<>"'«»]+/g) || []).map(l => l.replace(/[).,;!?…]+$/, '')).filter(l => { try { const u = new URL(l); return HOTES.test(u.hostname) && u.pathname.length > 1 } catch { return false } }))]
}
export function reconnaitre(l) {
  const u = new URL(l), h = u.hostname.replace(/^(www|m|music)\./, ''); let m
  if (h === 'youtu.be' && (m = u.pathname.match(/^\/([\w-]{11})/))) return {site: 'YouTube', id: m[1]}
  if (/^youtube(-nocookie)?\.com$/.test(h)) { if (/^[\w-]{11}$/.test(u.searchParams.get('v') || '')) return {site: 'YouTube', id: u.searchParams.get('v')}; if (m = u.pathname.match(/^\/(shorts|embed|live|v)\/([\w-]{11})/)) return {site: 'YouTube', id: m[2], vertical: m[1] === 'shorts'} }
  if (h === 'tiktok.com' && (m = u.pathname.match(/\/(?:video|photo|v1)\/(\d{8,25})/))) return {site: 'TikTok', id: m[1], photo: u.pathname.includes('/photo/')}
  return null
}
const dire = m => console.log(m), avance = a => console.log(`@@video ${a.toFixed(3)}`)
const mort = m => { throw new Error(m) }
const attendre = ms => new Promise(r => setTimeout(r, ms))
async function chercher(l) { // liens courts : on suit la redirection, sans jamais sortir des sites connus
  for (let i = 0; i < 5; i++) { const v = reconnaitre(l); if (v) return {...v, lien: v.site === 'YouTube' ? `https://www.youtube.com/watch?v=${v.id}` : l.split('?')[0]}
    const r = await fetch(l, {redirect: 'manual', signal: AbortSignal.timeout(15000)}).catch(() => mort('Pas de connexion au site de la vidéo')); const s = r.headers.get('location'); if (!s) break; l = new URL(s, l).href; if (!HOTES.test(new URL(l).hostname)) break }
  mort('Ce lien ne mène pas à une vidéo TikTok ou YouTube')
}
async function fiche(v) { try { const r = await fetch(`https://www.${v.site.toLowerCase()}.com/oembed?format=json&url=${encodeURIComponent(v.lien)}`, {signal: AbortSignal.timeout(12000)}); if (r.ok) return await r.json(); return {code: r.status} } catch { return {} } }

const LECTEUR = v => `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe,video{position:fixed;inset:0;width:100%;height:100%;border:0;object-fit:contain}</style><div id="l"></div><script>
const L = window.L = {pret: false, etat: -1, erreur: null, t: 0, d: 0, vu: 0}
L.temps = () => L.lire ? L.lire() : L.t + (L.etat === 1 && L.vu ? Math.min(1, (performance.now() - L.vu) / 1000) : 0)
${v.site === 'YouTube' ? `
window.onYouTubeIframeAPIReady = () => { const p = new YT.Player('l', {width: '100%', height: '100%', videoId: '${v.id}', playerVars: {autoplay: 1, mute: 1, controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, disablekb: 1, fs: 0, cc_load_policy: 0, origin: location.origin}, events: {onReady() { p.mute(); p.playVideo(); L.pret = true }, onStateChange: e => L.etat = e.data, onError: e => L.erreur = e.data}}); L.lire = () => p.getCurrentTime?.() || 0; L.duree = () => p.getDuration?.() || 0; L.jouer = () => p.playVideo(); L.aller = t => { p.seekTo(t, true); p.playVideo() } }
document.write('<script src="https://www.youtube.com/iframe_api"><\\/script>')` : v.site === 'TikTok' ? `
const f = document.createElement('iframe'); f.allow = 'autoplay; fullscreen'; f.src = 'https://www.tiktok.com/player/v1/${v.id}?autoplay=1&force_muted=1&controls=0&loop=0&rel=0&native_context_menu=0&closed_caption=0'; document.getElementById('l').append(f)
const dis = (type, value) => f.contentWindow.postMessage({type, value, 'x-tiktok-player': true}, '*')
addEventListener('message', e => { if (e.origin !== 'https://www.tiktok.com') return; let m = e.data; try { if (typeof m === 'string') m = JSON.parse(m) } catch { return } if (!m?.type) return; const x = m.value
  if (m.type === 'onPlayerReady') { L.pret = true; dis('mute'); dis('play') } if (m.type === 'onStateChange') L.etat = x; if (m.type === 'onCurrentTime') { L.t = x.currentTime; L.d = x.duration; L.vu = performance.now() } if (m.type === 'onPlayerError') L.erreur = x?.errorCode ?? 'inconnue' })
L.duree = () => L.d; L.jouer = () => dis('play'); L.aller = t => { dis('seekTo', t); dis('play') }` : `
const m = document.createElement('video'); m.muted = true; m.playsInline = true; m.src = '/fichier'; document.getElementById('l').append(m); m.onloadedmetadata = () => { L.pret = true; m.play() }; m.onerror = () => L.erreur = 'format'
m.onplaying = () => L.etat = 1; m.onpause = () => L.etat = 2; m.onended = () => L.etat = 0; m.onwaiting = () => L.etat = 3; L.lire = () => m.currentTime; L.duree = () => m.duration || 0; L.jouer = () => m.play(); L.aller = t => { m.currentTime = t; m.play() }`}
</script>`

async function navigateur() {
  const args = ['--autoplay-policy=no-user-gesture-required', '--mute-audio'], proxy = process.env.HTTPS_PROXY ? {proxy: {server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost'}} : {}
  for (const o of [process.env.CHROME && {executablePath: process.env.CHROME}, {channel: 'chrome'}, {channel: 'msedge'}].filter(Boolean)) try { return await chromium.launch({...o, args, ...proxy}) } catch {}
  mort('Ni Chrome ni Edge trouvé')
}
const horloge = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`

export async function regarder(sortie, source, {ffmpeg = 'ffmpeg'} = {}) {
  const local = !/^https?:/i.test(source), v = local ? {site: 'fichier', id: path.basename(source), lien: path.basename(source)} : await chercher(source); if (v.photo) mort('C\'est un diaporama photo, pas une vidéo')
  if (local && !fs.existsSync(source)) mort('Fichier introuvable')
  dire(`Ouvre la vidéo ${local ? '' : v.site}`); const f = local ? {} : await fiche(v); if ([400, 401, 403, 404].includes(f.code)) mort(`Cette vidéo ${v.site} est privée, supprimée ou bloquée hors de ${v.site}`)
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-regard-')); let nav
  const serveur = http.createServer((q, r) => { if (q.url !== '/fichier') return r.writeHead(200, {'content-type': 'text/html; charset=utf-8', 'referrer-policy': 'strict-origin-when-cross-origin'}).end(LECTEUR(v)); const n = fs.statSync(source).size, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''), a = m ? +m[1] : 0, b = m?.[2] ? +m[2] : n - 1; r.writeHead(m ? 206 : 200, {'accept-ranges': 'bytes', 'content-length': b - a + 1, 'content-type': 'video/mp4', ...(m && {'content-range': `bytes ${a}-${b}/${n}`})}); fs.createReadStream(source, {start: a, end: b}).on('error', () => r.destroy()).pipe(r) })
  try {
    await new Promise(r => serveur.listen(0, '127.0.0.1', r)); nav = await navigateur()
    let debout = v.site === 'TikTok' || v.vertical || f.height > f.width, page = await nav.newPage({viewport: debout ? {width: 360, height: 640} : {width: 640, height: 360}, locale: 'fr-FR'}); await page.goto(`http://127.0.0.1:${serveur.address().port}/`)
    const etat = () => page.evaluate(() => ({pret: L.pret, etat: L.etat, erreur: L.erreur, t: L.pret ? L.temps() : 0, d: L.pret ? L.duree() : 0}))
    let motif = '', essais = 0; const refus = e => mort(v.site === 'fichier' ? 'Ce format de vidéo ne se lit pas, essaie un MP4' : [101, 150].includes(e) ? (/propriétaire|owner/i.test(motif) ? 'L\'auteur interdit de lire cette vidéo hors de YouTube' : /robot|\bbot\b/i.test(motif) ? 'YouTube demande de prouver que tu n\'es pas un robot. Réessaie plus tard, ou donne le fichier' : 'YouTube ne laisse pas lire cette vidéo pour le moment') : [100, 1001].includes(e) ? 'Vidéo introuvable, privée ou supprimée' : `Le lecteur ${v.site} refuse cette vidéo (erreur ${e})`)
    // départ : la publicité éventuelle passe, on attend que la vidéo elle-même avance
    let e, d0 = Date.now(), dernier = 0; for (;;) { e = await etat(); if (e.erreur != null) { await attendre(600); motif = (await Promise.all(page.frames().slice(1).map(f => f.evaluate(() => document.body?.innerText || '').catch(() => '')))).join(' '); if (v.site === 'YouTube' && [5, 101, 150].includes(e.erreur) && ++essais < 3 && !/propriétaire|owner|robot|\bbot\b/i.test(motif)) { dire('Recharge la vidéo'); await attendre(2500); await page.reload(); d0 = Date.now(); continue } refus(e.erreur) } if (e.etat === 1 && e.t > .05 && e.d > 0) break; if (Date.now() - d0 > 75000) mort(e.pret ? `${v.site} n'a pas lancé la lecture. Réessaie dans un moment` : `Le lecteur ${v.site} ne répond pas. Vérifie ta connexion`); if (e.pret && Date.now() - dernier > 4000) { dernier = Date.now(); await page.evaluate(() => L.jouer()) } await attendre(150) }
    if (local && await page.evaluate(() => { const m = document.querySelector('video'); return m.videoHeight > m.videoWidth })) { debout = true; await page.setViewportSize({width: 360, height: 640}) }
    const D = e.d, entier = D <= 180, parties = entier ? [[0, D]] : [[0, 40], ...[.25, .45, .65, .83].map(k => [D * k, D * k + 22]), [Math.max(0, D - 20), D]], total = parties.reduce((s, [a, b]) => s + b - a, 0), I = []
    dire(entier ? `Regarde la vidéo (${Math.round(D)} s)` : 'Regarde le début, la fin et quatre passages'); let fait = 0
    for (const [a, b] of parties) {
      if (a > 0 || e.t > 1) await page.evaluate(t => L.aller(t), a); let vu = -1, fige = Date.now(), relance = 0; const lim = Date.now() + (b - a) * 3000 + 30000
      while (Date.now() < lim) {
        const x = await etat(); if (x.erreur != null) refus(x.erreur); if (x.etat === 0 && x.t > a + .5 || x.t >= b - .05) break
        if (x.t < a - 3 || x.t > b + 3 || x.t <= vu + .02 || x.etat === 3) { if (Date.now() - fige > 20000) break; if (Date.now() - fige > 5000 && Date.now() - relance > 5000) { relance = Date.now(); await page.evaluate(() => L.jouer()) } await attendre(40); continue }
        const n = path.join(T, String(I.length + 1).padStart(5, '0') + '.jpg'); await page.screenshot({path: n, type: 'jpeg', quality: 72}); const y = await etat(); I.push({f: n, t: y.t >= x.t && y.t - x.t < 1 ? (x.t + y.t) / 2 : x.t}); vu = x.t; fige = Date.now(); avance(Math.min(.97, (fait + Math.max(0, x.t - a)) / total)); await attendre(60)
      } fait += b - a
    }
    if (I.length < 4) mort(`La vidéo ${v.site === 'fichier' ? '' : v.site + ' '}ne s'est pas laissé regarder. Réessaie dans un moment`)
    // coupes : un grand saut entre deux images voisines, nettement au-dessus du mouvement ambiant
    const N = 24 * 24 * 3, r = spawnSync(ffmpeg, ['-v', 'error', '-framerate', '1', '-i', path.join(T, '%05d.jpg'), '-vf', 'scale=24:24:flags=area', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], {maxBuffer: 1 << 28, windowsHide: true}); if (r.status !== 0) mort('Lecture des images impossible'); const B = r.stdout, ec = [0]
    for (let i = 1; i < I.length; i++) { let s = 0; for (let k = 0; k < N; k++) s += Math.abs(B[i * N + k] - B[(i - 1) * N + k]); ec.push(s / N) }
    const partie = t => parties.findIndex(([a, b]) => t >= a - 3 && t <= b + 3), med = i => { const z = ec.slice(Math.max(1, i - 6), i + 7).sort((a, b) => a - b); return z[z.length >> 1] }, plans = []
    let c = 0; for (let i = 1; i <= I.length; i++) if (i === I.length || partie(I[i].t) !== partie(I[i - 1].t) || ec[i] > 16 && ec[i] > 2.6 * med(i)) { plans.push([c, i - 1]); c = i }
    for (let i = 1; i < plans.length;) { const [a, b] = plans[i], [u, v2] = plans[i - 1], suite = partie(I[a].t) === partie(I[u].t); if (suite && (I[a].t - I[u].t < .3 || I[Math.min(b + 1, I.length - 1)].t - I[a].t < .3)) plans.splice(i - 1, 2, [u, b]); else i++ } // une transition rapide compte pour une seule coupe
    // images retenues : le milieu de chaque plan, plus l'entrée et la sortie des plans longs
    let G = plans.flatMap(([a, b]) => { const l = I[b].t - I[a].t, k = l > 6 ? [.08, .36, .64, .94] : l > 2 ? [.15, .85] : [.5]; return k.map(x => a + Math.round((b - a) * x)) }); G = [...new Set(G)]; const MAX = 56; if (G.length > MAX) G = Array.from({length: MAX}, (_, i) => G[Math.round(i * (G.length - 1) / (MAX - 1))]); const debuts = new Set(plans.map(([a]) => a)), no = i => plans.findIndex(([a, b]) => i >= a && i <= b) + 1
    fs.mkdirSync(sortie, {recursive: true}); for (const x of fs.readdirSync(sortie)) if (/^planche-\d+\.jpg$/.test(x)) fs.rmSync(path.join(sortie, x)); const parP = debout ? 14 : 16, col = debout ? 7 : 4, P2 = await nav.newPage({viewport: {width: 1600, height: 200}}), planches = []
    for (let i = 0; i * parP < G.length; i++) { await P2.setContent(`<style>body{margin:0;background:#111;font:600 15px sans-serif;color:#fff;display:grid;grid-template-columns:repeat(${col},1fr);gap:8px;padding:8px;width:1584px;align-content:start}img{width:100%;display:block}</style>${G.slice(i * parP, (i + 1) * parP).map(k => `<div><img src="data:image/jpeg;base64,${fs.readFileSync(I[k].f, 'base64')}">${horloge(I[k].t)} · plan ${no(k)}</div>`).join('')}`); const n = `planche-${i + 1}.jpg`; await P2.waitForFunction(() => [...document.images].every(x => x.complete)); await P2.screenshot({path: path.join(sortie, n), type: 'jpeg', quality: 82, fullPage: true}); planches.push(n) }
    const S = plans.map(([a, b], i) => { const fin = i + 1 < plans.length && partie(I[plans[i + 1][0]].t) === partie(I[a].t) ? I[plans[i + 1][0]].t : I[b].t; return {debut: +I[a].t.toFixed(1), fin: +fin.toFixed(1)} }), L = S.map(p => p.fin - p.debut).sort((a, b) => a - b)
    const infos = {lien: v.lien, site: v.site, titre: String(f.title || '').slice(0, 300), auteur: String(f.author_name || '').slice(0, 100), format: debout ? 'vertical' : 'paysage', duree: +D.toFixed(1), entier, vu: parties.map(([a, b]) => [+a.toFixed(1), +b.toFixed(1)]), images: I.length, nbPlans: S.length, planMedian: +(L[L.length >> 1] || 0).toFixed(1), plans: S.slice(0, 200), planches}
    fs.writeFileSync(path.join(sortie, 'infos.json'), JSON.stringify(infos, null, 1)); avance(1); return infos
  } finally { await nav?.close().catch(() => {}); serveur.close(); serveur.closeAllConnections?.(); fs.rmSync(T, {recursive: true, force: true}) }
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) { const [, , s, l] = process.argv; if (!s || !l) { console.error('Usage : node moteur/regarder.mjs <dossier> <lien ou fichier>'); process.exit(1) } regarder(s, l, {ffmpeg: process.env.FFMPEG || 'ffmpeg'}).then(i => { console.log(`Vu : ${i.nbPlans} plans, ${i.images} images`); process.exit(0) }, e => { console.error(e.message); process.exit(1) }) }
