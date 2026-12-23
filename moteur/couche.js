// Habillage posé sur chaque scène, identique dans l'aperçu et au rendu : textes, images, sous-titres, transitions, étalonnage.
(() => {
  if (window.APERCU) addEventListener('pagehide', () => document.querySelectorAll('canvas').forEach(c => { try { (c.getContext('webgl2') || c.getContext('webgl'))?.getExtension('WEBGL_lose_context')?.loseContext() } catch {} })) // rend la mémoire de la carte graphique tout de suite
  let C = window.COUCHE, racine, pret, der = 0
  const F = '/node_modules/@fontsource', POLICES = {grotesque: ['PV Grotesque', F + '-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2', '200 800'], sobre: ['PV Sobre', F + '-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2', '400 700'], serif: ['PV Serif', F + '/young-serif/files/young-serif-latin-400-normal.woff2', '400'], affiche: ['PV Affiche', F + '/anton/files/anton-latin-400-normal.woff2', '400'], manuscrite: ['PV Main', F + '-variable/caveat/files/caveat-latin-wght-normal.woff2', '400 700'], pixel: ['PV Pixel', F + '-variable/pixelify-sans/files/pixelify-sans-latin-wght-normal.woff2', '400 700']}
  const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sort = x => x >= 1 ? 1 : 1 - 2 ** (-10 * x), deux = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, ressort = x => x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(11 * x)
  const div = (css, p) => { const d = document.createElement('div'); d.style.cssText = css; p.append(d); return d }
  function grain() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), i = g.createImageData(256, 256); let n = 1234567; for (let k = 0; k < i.data.length; k += 4) { n = (n * 1103515245 + 12345) & 0x7fffffff; const v = (n >> 12) & 255; i.data[k] = i.data[k + 1] = i.data[k + 2] = v; i.data[k + 3] = 255 } g.putImageData(i, 0, 0); return c.toDataURL() }
  let bruit, N = {}, optique = []
  function monter() {
    optique.forEach(x => x.remove()); optique = []; racine?.remove(); racine = document.createElement('div'); racine.style.cssText = `position:fixed;inset:0;z-index:2147483000;pointer-events:none;font-kerning:normal`; document.documentElement.append(racine); N = {}
    const k = C.look || {}, v = (n, d) => k[n] ?? d, f = []
    if (v('expo', 100) !== 100) f.push(`brightness(${v('expo', 100) / 100})`); if (v('contraste', 100) !== 100) f.push(`contrast(${v('contraste', 100) / 100})`); if (v('saturation', 100) !== 100) f.push(`saturate(${v('saturation', 100) / 100})`); if (v('flou', 0)) f.push(`blur(${v('flou', 0) / 100 * C.L * .02}px)`)
    const plan = (css, z) => { const d = div(`position:fixed;inset:-3px;pointer-events:none;z-index:${2147482900 + z};${css}`, document.documentElement); optique.push(d); return d }
    if (f.length) plan(`backdrop-filter:${f.join(' ')}`, 0)
    const te = v('temperature', 0); if (te) plan(`background:${te > 0 ? '#ff9a2e' : '#2e7bff'};opacity:${Math.abs(te) / 100 * .7};mix-blend-mode:soft-light`, 1)
    if (v('vignette', 0)) plan(`background:radial-gradient(ellipse at center,transparent 45%,rgba(0,0,0,${v('vignette', 0) / 100 * .85}) 115%)`, 2)
    if (v('grain', 0)) N.grain = plan(`background:url(${bruit ??= grain()});opacity:${v('grain', 0) / 100 * .4};mix-blend-mode:overlay`, 3)
    const b = +v('bandes', 0); if (b) { const h = (C.H - C.L / b) / 2, l = (C.L - C.H * b) / 2; for (const c of h > 0 ? ['top', 'bottom'] : ['left', 'right']) div(`position:absolute;background:#000;${c}:0;${h > 0 ? `left:-4px;right:-4px;height:${h}px;box-shadow:0 ${c === 'top' ? -4 : 4}px 0 #000` : `top:-4px;bottom:-4px;width:${l}px;box-shadow:${c === 'left' ? -4 : 4}px 0 0 #000`}`, racine) }
    N.calques = (C.calques || []).map(calque); if (C.sousTitres) N.st = sousTitres()
    N.trans = div('position:absolute;inset:0;visibility:hidden', racine)
  }
  function calque(c) {
    const al = c.alignement || 'center', d = div(`position:absolute;left:${c.x ?? 50}%;top:${c.y ?? 50}%;transform-origin:50% 50%;visibility:hidden;opacity:1`, racine), o = {c, d}
    if (c.type === 'image') { const i = new Image(); i.src = C.medias + encodeURIComponent(c.fichier); i.style.cssText = `display:block;width:${(c.taille ?? 20) / 100 * C.L}px;border-radius:${(c.arrondi || 0) / 100 * (c.taille ?? 20) / 100 * C.L}px`; d.append(i); o.img = i; return o }
    const p = POLICES[c.police] || POLICES.grotesque, px = (c.taille ?? 8) / 100 * C.L
    d.style.cssText += `;font:${c.graisse || 700} ${px}px/1.08 "${p[0]}",sans-serif;color:${c.couleur || '#fff'};text-align:${al};letter-spacing:${c.police === 'pixel' || c.police === 'manuscrite' ? 0 : -.015}em;width:max-content;max-width:${c.largeur || 90}vw;white-space:pre-wrap;${c.ombre === false ? '' : 'text-shadow:0 .04em .3em rgba(0,0,0,.45);'}${c.fond ? `background:${c.fond};padding:.18em .42em .22em;border-radius:.14em;text-shadow:none;` : ''}`
    o.morceaux = []; const an = c.anim || 'mots'; String(c.texte ?? '').split('\n').forEach((l, i) => { if (i) d.append(document.createElement('br')); const morc = an === 'machine' ? [...l] : l.split(/( +)/); morc.forEach(m => { if (!m) return; if (/^ +$/.test(m) && an !== 'machine') return d.append(' '); const s = document.createElement('span'); if (an === 'mots') { s.style.cssText = 'display:inline-block;overflow:hidden;vertical-align:top;padding:.12em .06em .16em;margin:-.12em -.06em -.16em'; const n = document.createElement('span'); n.style.display = 'inline-block'; n.textContent = m; s.append(n); o.morceaux.push(n) } else { s.textContent = m; if (an === 'rebond') s.style.display = 'inline-block'; o.morceaux.push(s) } d.append(s) }) }); return o
  }
  function animer(o, t) {
    const {c, d} = o, u = t - c.debut, r = c.duree - u, on = u >= 0 && r > 0; d.style.visibility = on ? 'visible' : 'hidden'; if (!on) return
    const an = c.anim || 'mots', so = c.sortieAnim === 'aucune' ? 1 : borne(r / .3), op = (c.opacite ?? 100) / 100; let e = 1, sc = 1, dy = 0
    if (c.type === 'image' || an === 'fondu') { e = an === 'aucune' ? 1 : borne(u / .45); if (an === 'rebond') { sc = ressort(borne(u / .7)); e = 1 } if (an === 'mots') { e = 1; dy = (1 - sort(borne(u / .6))) * C.H * .12; e = borne(u / .2) } }
    else if (an === 'mots') o.morceaux.forEach((m, i) => { const k = sort(borne((u - i * .07) / .55)); m.style.transform = `translateY(${(1 - k) * 118}%)` })
    else if (an === 'machine') { const n = Math.floor(u * (c.cadence || 22)); o.morceaux.forEach((m, i) => m.style.visibility = i < n ? 'inherit' : 'hidden') }
    else if (an === 'rebond') o.morceaux.forEach((m, i) => { const k = borne((u - i * .08) / .7); m.style.transform = `scale(${k <= 0 ? 0 : ressort(k)})` })
    if (c.derive) sc *= 1 + u * .012
    d.style.opacity = op * e * so; d.style.transform = `translate(-50%,-50%) translateY(${dy}px) rotate(${c.rotation || 0}deg) scale(${sc})`
  }
  function sousTitres() {
    const s = C.sousTitres, g = [], p = POLICES[s.police] || POLICES.grotesque; for (const m of C.mots) { const q = g.at(-1), d = q?.at(-1); if (!q || q.length >= (s.parLigne || 4) || m.debut - d.fin > .4 || /[.!?;:]$/.test(d.mot)) g.push([m]); else q.push(m) }
    const px = (s.taille || 7) / 100 * Math.min(C.L, C.H * 1.1), d = div(`position:absolute;left:5%;right:5%;top:${s.y ?? 78}%;transform:translateY(-50%);text-align:center;font:800 ${px}px/1.12 "${p[0]}",sans-serif;color:${s.couleur || '#fff'};letter-spacing:-.01em;visibility:hidden`, racine)
    const bo = div(`display:inline-block;${s.style === 'boite' ? 'background:rgba(0,0,0,.72);padding:.2em .5em .26em;border-radius:.2em' : 'text-shadow:0 .05em .28em rgba(0,0,0,.65),0 0 .06em rgba(0,0,0,.6)'}`, d); return {g, d, bo, vu: -1, s}
  }
  function animerST(o, t) {
    const {g, d, bo, s} = o, i = g.findLastIndex(q => t >= q[0].debut - .04), q = g[i], on = q && t < Math.min(g[i + 1]?.[0].debut ?? 1e9, q.at(-1).fin + .5); d.style.visibility = on ? 'visible' : 'hidden'; if (!on) return
    if (o.vu !== i) { o.vu = i; bo.replaceChildren(...q.flatMap((m, j) => { const e = document.createElement('span'); e.textContent = m.mot; e.style.cssText = 'display:inline-block;padding:0 .14em;margin:0 -.04em;border-radius:.14em'; return j ? [' ', e] : [e] })) }
    const act = q.findLastIndex(m => t >= m.debut - .02), ac = s.accent || '#f7e463'; [...bo.children].forEach((e, j) => { const a = j === act; if (s.style === 'surligne' || !s.style) { e.style.background = a ? ac : 'transparent'; e.style.color = a ? '#1d1830' : ''; e.style.textShadow = a ? 'none' : '' } else if (s.style === 'colore') e.style.color = a ? ac : ''; else e.style.opacity = s.style === 'boite' ? 1 : 1 }); const k = borne((t - q[0].debut + .04) / .16); bo.style.transform = `scale(${.9 + .1 * sort(k)})`
  }
  function transition(t) {
    const n = N.trans, b = document.body; let q = null, x = 0 // x : 0 = image pleine, 1 = tout caché
    if (C.entree?.type && t < C.entree.duree) { q = C.entree; x = 1 - t / q.duree } else if (C.sortie?.type && C.duree - t < C.sortie.duree) { q = C.sortie; x = 1 - (C.duree - t) / q.duree }
    const ouvre = q === C.entree; b.style.transform = ''; n.style.cssText = 'position:absolute;inset:-4px;visibility:hidden'; if (!q) return; x = borne(x); const col = q.couleur || '#000', k = deux(x)
    if (q.type === 'fondu') n.style.cssText += `;visibility:visible;background:${col};opacity:${x}`
    if (q.type === 'flash') n.style.cssText += `;visibility:visible;background:#fff;opacity:${x ** 2}`
    if (q.type === 'volet') n.style.cssText += `;visibility:visible;background:${col};transform:translateX(${(ouvre ? 1 : -1) * (1 - k) * 101}%)`
    if (q.type === 'iris') { const D = Math.hypot(C.L, C.H) * (1 - k); n.style.cssText += `;visibility:visible;inset:auto;left:50%;top:50%;width:${D}px;height:${D}px;margin:${-D / 2}px;border-radius:50%;box-shadow:0 0 0 ${C.L + C.H}px ${col}` }
    if (q.type === 'zoom') { b.style.transformOrigin = '50% 50%'; b.style.transform = `scale(${1 + (ouvre ? .5 : .5) * k ** 2})`; n.style.cssText += `;visibility:visible;background:${col};opacity:${x ** 3}` }
  }
  async function preparer() { const st = document.createElement('style'); st.textContent = Object.values(POLICES).map(p => `@font-face{font-family:"${p[0]}";src:url(${p[1]});font-weight:${p[2]}}`).join(''); document.head.append(st); await charger() }
  async function charger() { const u = new Set((C.calques || []).filter(c => c.type !== 'image').map(c => c.police || 'grotesque')); if (C.sousTitres) u.add(C.sousTitres.police || 'grotesque'); await Promise.all([...u].map(k => document.fonts.load(`700 40px "${(POLICES[k] || POLICES.grotesque)[0]}"`, 'Aé'))); monter(); await Promise.all(N.calques.filter(o => o.img).map(o => o.img.decode().catch(() => {}))) }
  const attendre = () => pret ??= (async () => { for (let i = 0; !window.seek; i++) { if (i > 1200) throw new Error('window.seek absent'); await new Promise(r => setTimeout(r, 25)) } await preparer(); await document.fonts.ready })()
  window.rendre = async t => { await attendre(); der = t; await window.seek(C.decalage + t * C.vitesse); if (N.grain) { const i = Math.floor(t * 24); N.grain.style.backgroundPosition = `${(i * 97) % 256}px ${(i * 61) % 256}px` } N.calques.forEach(o => animer(o, t)); if (N.st) animerST(N.st, t); transition(t) }
  const boites = () => N.calques?.filter(o => o.d.style.visibility === 'visible').map(o => { const r = o.d.getBoundingClientRect(); return {id: o.c.id, x: r.left, y: r.top, l: r.width, h: r.height} })
  if (window.parent !== window) addEventListener('message', async e => { if (e.source !== parent) return; const m = e.data || {}
    try { if (m.infos) Object.assign(window.SCENE, m.infos); if (m.couche) { await attendre(); C = m.couche; await charger() } if (m.t != null) await window.rendre(m.t); parent.postMessage({fait: m.k, boites: boites()}, '*') } catch (x) { parent.postMessage({fait: m.k, erreur: String(x?.message || x)}, '*') } })
})()
