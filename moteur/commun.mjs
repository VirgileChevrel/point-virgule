// Calculs partagés par l'interface (navigateur), le serveur et le rendu. Aucune dépendance.
export const FPS = 30
export function placer(P) { let c = 0; for (const s of P.scenes) { s.debut = c; c += s.duree } return c }
export const temps = s => ({vitesse: s.vitesse || 1, decalage: s.decalage || 0})
// ce que la scène reçoit : son temps à elle, sans tenir compte de la coupe ni de la vitesse
export function infosScene(P, MOTS, s, fps) {
  const {vitesse, decalage} = temps(s), nat = g => +(decalage + (g - s.debut) * vitesse).toFixed(4)
  return {L: P.largeur, H: P.hauteur, fps: fps || P.fps || FPS, duree: +(decalage + s.duree * vitesse).toFixed(4), debut: +(s.debut - decalage).toFixed(4), donnees: s.donnees || {},
    mots: MOTS.filter(m => m.fin > s.debut && m.debut < s.debut + s.duree).map(m => ({...m, debut: nat(m.debut), fin: nat(m.fin)}))}
}
// ce qui est posé par-dessus : temps relatifs au début de la scène dans le montage
export function coucheScene(P, MOTS, s, medias) {
  const loc = x => +(x - s.debut).toFixed(4), dedans = (a, b) => b > s.debut && a < s.debut + s.duree, st = P.sousTitres
  return {L: P.largeur, H: P.hauteur, duree: s.duree, ...temps(s), entree: s.entree || null, sortie: s.sortie || null, look: {...P.look, ...s.look}, medias,
    calques: (P.calques || []).filter(c => !c.masque && dedans(c.debut, c.debut + c.duree)).map(c => ({...c, debut: loc(c.debut)})),
    sousTitres: st?.actif ? st : null, mots: st?.actif ? MOTS.filter(m => dedans(m.debut, m.fin + .6)).map(m => ({mot: m.mot, debut: loc(m.debut), fin: loc(m.fin)})) : []}
}
export const bruitagesPlaces = P => P.scenes.flatMap(s => { const {vitesse, decalage} = temps(s); return (s.bruitages || []).map((b, i) => ({...b, i, scene: s.id, g: s.debut + (b.t - decalage) / vitesse, visible: b.t >= decalage - 1e-6 && (b.t - decalage) / vitesse < s.duree})) })
export const LOOKS = {neutre: {}, dore: {temperature: 34, saturation: 108, contraste: 104, vignette: 25}, froid: {temperature: -36, saturation: 92, contraste: 108}, argentique: {contraste: 92, saturation: 84, temperature: 12, grain: 42, vignette: 34}, noir: {saturation: 0, contraste: 122, grain: 24, vignette: 38}, contraste: {contraste: 124, saturation: 114, vignette: 18}, fane: {contraste: 82, saturation: 70, expo: 108, temperature: 10}, nuit: {expo: 84, temperature: -28, contraste: 112, saturation: 88, vignette: 45}}
