// Boîte à outils des scènes. Tout dépend de t (secondes) : jamais de Math.random, Date ni requestAnimationFrame.
export const S = window.SCENE, L = S.L, H = S.H
export const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k
export const E = {
  lin: x => x, sortie: x => 1 - (1 - x) ** 4, entree: x => x ** 4, deux: x => x < .5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2,
  expo: x => x >= 1 ? 1 : 1 - 2 ** (-10 * x), depasse: x => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2,
  ressort: x => x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(11 * x)
}
export const prog = (t, a, b, e = E.sortie) => e(borne((t - a) / (b - a)))      // avancement 0..1 entre deux instants
export const hasard = (n, g = 1) => { const x = Math.sin(n * 127.1 + g * 311.7) * 43758.5453; return x - Math.floor(x) }
export const el = (html, css = '', parent = document.body) => { const d = document.createElement('div'); d.innerHTML = html; d.style.cssText = 'position:absolute;' + css; parent.append(d); return d }
// Texte découpé en mots, chacun dans un masque : mots(noeud) puis anime(t, instants)
export function mots(noeud) {
  const txt = noeud.textContent.trim().split(/ +/); noeud.innerHTML = txt.map(m => `<span style="display:inline-block;overflow:hidden;padding:.12em .05em;margin:-.12em -.05em;vertical-align:top"><span style="display:inline-block">${m}</span></span>`).join(' ')
  const sp = [...noeud.querySelectorAll('span>span')]
  return (t, entree, pas = .08, sortie = 1e9) => sp.forEach((s, i) => { const a = Array.isArray(entree) ? entree[i] : entree + i * pas
    const k = prog(t, a, a + .5, E.expo), o = prog(t, sortie + i * .03, sortie + i * .03 + .25, E.entree); s.style.transform = `translateY(${(1 - k) * 115 - o * 115}%) rotate(${(1 - k) * 6}deg)`; s.style.visibility = k <= 0 || o >= 1 ? 'hidden' : 'visible' })
}
// Vidéo incrustée (préparée par « cli.mjs clip ») : await clip.image(img, tempsDansLeClip)
export async function ouvrirClip(nom) {
  const base = `../medias/${nom}/`, info = await (await fetch(base + 'clip.json')).json(); let der = -1
  return {...info, async image(img, t) { const n = borne(Math.floor(t * info.fps + 1e-3) + 1, 1, info.images); if (n === der) return; der = n; img.src = base + String(n).padStart(6, '0') + '.jpg'; await img.decode() }}
}
