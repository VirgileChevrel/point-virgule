// Lecture et écriture de .zip sans dépendance (méthodes « stocké » et « deflate »).
import zlib from 'node:zlib'; import fs from 'node:fs'
const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0 }
export function lireZip(b, {max = 3e9, nbMax = 20000} = {}) { // renvoie [{nom, lire()}], refuse les chemins qui sortent du dossier
  let f = b.length - 22; while (f >= 0 && b.readUInt32LE(f) !== 0x06054b50) f--; if (f < 0) throw new Error('Ce fichier n\'est pas un zip lisible')
  const n = b.readUInt16LE(f + 10); let p = b.readUInt32LE(f + 16), total = 0; const out = []; if (n > nbMax) throw new Error('Trop de fichiers dans ce zip')
  for (let i = 0; i < n; i++) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('Zip abîmé')
    const m = b.readUInt16LE(p + 10), tc = b.readUInt32LE(p + 20), t = b.readUInt32LE(p + 24), ln = b.readUInt16LE(p + 28), lx = b.readUInt16LE(p + 30), lc = b.readUInt16LE(p + 32), loc = b.readUInt32LE(p + 42), attr = b.readUInt32LE(p + 38) >>> 16
    const nom = b.toString('utf8', p + 46, p + 46 + ln).replace(/\\/g, '/'); p += 46 + ln + lx + lc; if (nom.endsWith('/')) continue; total += t
    if (total > max) throw new Error('Ce zip est trop volumineux'); if (nom.startsWith('/') || /(^|\/)\.\.(\/|$)|^[a-z]:|\0/i.test(nom) || (attr & 0xF000) === 0xA000) throw new Error('Ce zip contient un chemin interdit')
    if (m !== 0 && m !== 8) throw new Error('Compression non prise en charge')
    out.push({nom, taille: t, lire() { const d = loc + 30 + b.readUInt16LE(loc + 26) + b.readUInt16LE(loc + 28), s = b.subarray(d, d + tc); return m ? zlib.inflateRawSync(s, {maxOutputLength: Math.max(1, t)}) : s }})
  }
  return out
}
export function ecrireZip(flux, fichiers) { // [{nom, chemin}] ; un fichier à la fois en mémoire
  const cd = []; let pos = 0; const w = b => { flux.write(b); pos += b.length }
  for (const f of fichiers) { const d = fs.readFileSync(f.chemin), n = Buffer.from(f.nom), dense = /\.(jpe?g|png|webp|mp4|mov|mp3|m4a|woff2|zip)$/i.test(f.nom), c = dense ? d : zlib.deflateRawSync(d), h = Buffer.alloc(30), e = Buffer.alloc(46), k = crc(d), deb = pos
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(dense ? 0 : 8, 8); h.writeUInt16LE(0x5A21, 12); h.writeUInt32LE(k, 14); h.writeUInt32LE(c.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26); w(h); w(n); w(c)
    e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 4); h.copy(e, 6, 4, 30); e.writeUInt32LE(deb, 42); cd.push(e, n) }
  const deb = pos; cd.forEach(w); const f = Buffer.alloc(22); f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(fichiers.length, 8); f.writeUInt16LE(fichiers.length, 10); f.writeUInt32LE(pos - deb, 12); f.writeUInt32LE(deb, 16); flux.end(f)
}
