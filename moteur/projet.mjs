import fs from 'node:fs'; import path from 'node:path'
import {placer} from './commun.mjs'
export {infosScene, coucheScene} from './commun.mjs'
const lire = f => JSON.parse(fs.readFileSync(f, 'utf8'))
export function verifier(P, dos) {
  const vus = new Set(), nb = (x, a, b) => Number.isFinite(x) && x >= a && x <= b
  if (!nb(P.largeur, 64, 8192) || !nb(P.hauteur, 64, 8192) || !Array.isArray(P.scenes)) throw new Error('projet.json : largeur, hauteur ou scenes manquant')
  for (const s of P.scenes) {
    if (!/^[\w-]+$/.test(s.id) || vus.has(s.id)) throw new Error(`projet.json : identifiant de scène invalide ou en double (${s.id})`)
    if (!nb(s.duree, .03, 3600)) throw new Error(`projet.json : durée invalide pour ${s.id}`)
    if (s.vitesse != null && !nb(s.vitesse, .1, 10) || s.decalage != null && !nb(s.decalage, 0, 3600)) throw new Error(`projet.json : vitesse ou décalage invalide pour ${s.id}`)
    if (!/^[\w.-]+\.html$/.test(s.fichier) || !fs.existsSync(path.join(dos, 'scenes', s.fichier))) throw new Error(`scène ${s.id} : fichier ${s.fichier} introuvable`)
    vus.add(s.id)
  }
  for (const c of P.calques || []) if (!nb(c.debut, -1, 1e5) || !nb(c.duree, .03, 1e5) || !/^\w+$/.test(c.id)) throw new Error('projet.json : un calque est invalide')
}
export function lireProjet(dos) { const P = lire(path.join(dos, 'projet.json')), f = path.join(dos, 'mots.json'); verifier(P, dos); return {TOTAL: placer(P), P, MOTS: fs.existsSync(f) ? lire(f) : []} }
// Sous Windows, l'antivirus, ffmpeg ou Chrome gardent parfois un fichier une fraction de seconde : on insiste avant d'abandonner
const VERROUS = ['EPERM', 'EBUSY', 'EACCES', 'ENOTEMPTY'], pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
export function insister(f, n = 12) { for (let i = 0; ; i++) try { return f() } catch (e) { if (i >= n || !VERROUS.includes(e.code)) throw e; pause(15 + i * 20) } }
export const renommer = (a, b) => insister(() => fs.renameSync(a, b)), effacer = f => fs.rmSync(f, {recursive: true, force: true, maxRetries: 8, retryDelay: 60}), copierFichier = (a, b) => insister(() => fs.copyFileSync(a, b))
