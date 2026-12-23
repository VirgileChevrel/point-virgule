// Optique : des écrans, des photos détourées et des titres posés dans un vrai espace 3D, filmés par une vraie caméra.
// Rendu : prises accumulées (flou de mouvement + profondeur de champ), halo, écran bombé, franges, grain, vignette.
import * as THREE from 'three'
import {RoundedBoxGeometry} from '/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {EXRLoader} from '/node_modules/three/examples/jsm/loaders/EXRLoader.js'
export {THREE}
const V = (x, y, z) => new THREE.Vector3(x, y, z)
export const image = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('image introuvable : ' + src)); i.src = src })

export function creerOptique({L, H}) {
  const r = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}); r.setPixelRatio((window.devicePixelRatio || 1) * (window.APERCU || 1)); r.setSize(L, H); r.domElement.style.cssText = 'position:absolute;inset:0'; document.body.prepend(r.domElement)
  r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, L / H, .05, 400), k = window.devicePixelRatio || 1, w = Math.round(L * k), h = Math.round(H * k)
  s.background = new THREE.Color(0)
  const rt = (a, b, o = {}) => new THREE.WebGLRenderTarget(a, b, {type: THREE.HalfFloatType, ...o}), prise = rt(w, h, {samples: 4}), somme = rt(w, h, {type: THREE.FloatType, depthBuffer: false}), b1 = rt(w >> 2, h >> 2), b2 = rt(w >> 2, h >> 2), c1 = rt(w >> 4, h >> 4), c2 = rt(w >> 4, h >> 4)
  const ec = new THREE.Scene(), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; ec.add(q)
  const passe = (f, u, x = {}) => new THREE.ShaderMaterial({uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + f, ...x})
  const pS = passe('uniform sampler2D a;uniform float k;void main(){gl_FragColor=vec4(min(texture2D(a,v).rgb,vec3(24.))*k,1.);}', {a: {value: null}, k: {value: 1}}, {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true})
  const pL = passe('uniform sampler2D a;uniform float s;void main(){vec3 c=texture2D(a,v).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(s,s+.7,l),1.);}', {a: {value: null}, s: {value: .75}})
  const pF = passe('uniform sampler2D a;uniform vec2 d;void main(){vec3 c=vec3(0.);float n=0.;for(int i=-7;i<=7;i++){float g=exp(-float(i*i)/18.);c+=texture2D(a,v+d*float(i)).rgb*g;n+=g;}gl_FragColor=vec4(c/n,1.);}', {a: {value: null}, d: {value: new THREE.Vector2()}})
  const pZ = passe(`uniform sampler2D a,b,c;uniform float bombe,frange,grain,vign,halo,expo,fondu,t,flash,lignes,asp;uniform vec3 teinte,voile;
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec2 p=(v-.5)*vec2(asp,1.);float r2=dot(p,p);float z=1.+bombe*(asp*asp+1.)*.25;vec2 q=p*(1.+bombe*r2)/z;vec2 dir=q*frange*r2;vec2 u=q/vec2(asp,1.)+.5;vec2 e=dir/vec2(asp,1.);
      vec3 k=vec3(texture2D(a,u+e).r,texture2D(a,u).g,texture2D(a,u-e).b);k+=(texture2D(b,u).rgb*.55+texture2D(c,u).rgb*.5)*halo;k=k*expo*teinte+voile;k=aces(k);
      k=pow(k,vec3(1./2.2));float l=dot(k,vec3(.3,.59,.11));k=mix(k,k*k*(3.-2.*k),.22);k*=1.-lignes*(.5+.5*sin((u.y+.012*sin(u.x*3.))*1500.))*.16;
      k*=mix(1.,smoothstep(.86,.3,length(v-.5)),vign);float g=h(floor(v*vec2(1920.,1080.))+fract(t*7.31)*917.)-.5;k+=g*grain*(1.15-l);vec2 m=smoothstep(vec2(0.),vec2(.002),u)*smoothstep(vec2(1.),vec2(.998),u);k*=m.x*m.y;k=mix(k,vec3(1.),flash);gl_FragColor=vec4(k*fondu,1.);}`,
    {a: {value: somme.texture}, b: {value: b1.texture}, c: {value: c1.texture}, bombe: {value: .1}, frange: {value: .006}, grain: {value: .07}, vign: {value: 1}, halo: {value: 1}, expo: {value: 1}, fondu: {value: 1}, t: {value: 0}, flash: {value: 0}, lignes: {value: 0}, asp: {value: L / H}, teinte: {value: new THREE.Color(1, 1, 1)}, voile: {value: new THREE.Color(0, 0, 0)}})
  const tirer = (m, cible) => { q.material = m; r.setRenderTarget(cible); r.render(ec, oc) }, flou = (de, x, y, n) => { for (let i = 0; i < n; i++) { pF.uniforms.a.value = i ? x.texture : de; pF.uniforms.d.value.set((1 + i) / x.width, 0); tirer(pF, y); pF.uniforms.a.value = y.texture; pF.uniforms.d.value.set(0, (1 + i) / x.height); tirer(pF, x) } }
  const tex = c => { const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = r.capabilities.getMaxAnisotropy(); return x }

  // Écran ou étiquette : dessine(ctx, t, l, h) redessine à chaque image. Lumineux : il ne dépend pas des lampes.
  function ecran({ombre = false, l, h: hh, px = 200, rayon = 0, dessine, lum = 1, fixe = false, courbe = 0, pixel = false}) {
    const c = document.createElement('canvas'); c.width = Math.round(l * px); c.height = Math.round(hh * px); const x = c.getContext('2d'), tx = tex(c); if (pixel) tx.magFilter = THREE.NearestFilter
    const g = new THREE.PlaneGeometry(l, hh, courbe ? 40 : 1, 1); if (courbe) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getX(i) ** 2 * courbe) }
    const m = new THREE.ShaderMaterial({transparent: true, side: THREE.DoubleSide, uniforms: {a: {value: tx}, d: {value: new THREE.Vector2(l, hh)}, ray: {value: rayon}, lum: {value: lum}, o: {value: 1}}, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 v;uniform sampler2D a;uniform vec2 d;uniform float ray,lum,o;void main(){vec4 c=texture2D(a,v);vec2 p=abs((v-.5)*d)-d*.5+ray;float s=length(max(p,0.))+min(max(p.x,p.y),0.)-ray;float w=max(fwidth(s),1e-5);c.a*=1.-smoothstep(-w,w*.2,s);gl_FragColor=vec4(c.rgb*lum,c.a*o);if(gl_FragColor.a<.004)discard;}'})
    const o = new THREE.Mesh(g, m); let der = null; o.lum = m.uniforms.lum; o.opacite = m.uniforms.o; o.toile = c
    o.maj = t => { if (!dessine || (fixe && der !== null) || der === t) return; der = t; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); dessine(x, t, c.width, c.height); tx.needsUpdate = true }
    if (ombre) { m.depthWrite = false; o.renderOrder = 2 } s.add(o); objets.push(o); return o
  }
  // Image détourée (png avec transparence) posée dans la scène ; ombre : elle reçoit la lumière si eclaire vaut vrai
  function photo(img, {l, lum = 1, pixel = false, rayon = 0} = {}) { const hh = l * img.height / img.width; return ecran({l, h: hh, px: Math.max(pixel ? 1 : 0, img.width / l), rayon, lum, pixel, fixe: true, dessine: (x, t, a, b) => { x.imageSmoothingEnabled = !pixel; x.drawImage(img, 0, 0, a, b) }}) }
  const objets = []

  // Téléphone : corps en métal, vitre et écran. ecran : options de ecran() sans l ni h (l'écran fait 1.46 x 3.16)
  function telephone(o = {}) {
    const g = new THREE.Group(), corps = new THREE.Mesh(new RoundedBoxGeometry(1.6, 3.3, .17, 8, .085), new THREE.MeshStandardMaterial({color: '#23252a', metalness: 1, roughness: .28})); const f = coinsRonds(1.6, 3.3, .25, .17, .035); corps.geometry.dispose(); corps.geometry = f; corps.castShadow = corps.receiveShadow = true
    const vitre = new THREE.Mesh(new THREE.ShapeGeometry(forme(1.53, 3.23, .215), 24), new THREE.MeshStandardMaterial({color: '#050506', metalness: .1, roughness: .08})); vitre.position.z = .0862
    const e = ecran({l: 1.46, h: 3.16, px: 500, rayon: .18, ...o}); s.remove(e); e.position.z = .0885; g.add(corps, vitre, e)
    for (const [y, l] of [[.75, .3], [.35, .3], [1.1, .14]]) { const b = new THREE.Mesh(new RoundedBoxGeometry(.03, l, .06, 3, .012), corps.material); b.position.set(-.805, y, 0); g.add(b) } const b = new THREE.Mesh(new RoundedBoxGeometry(.03, .48, .06, 3, .012), corps.material); b.position.set(.805, .5, 0); g.add(b)
    g.ecran = e; g.corps = corps; s.add(g); return g
  }
  const forme = (l, hh, a) => { const x = -l / 2, y = -hh / 2, f = new THREE.Shape(); f.moveTo(x + a, y); f.lineTo(x + l - a, y); f.absarc(x + l - a, y + a, a, -Math.PI / 2, 0); f.lineTo(x + l, y + hh - a); f.absarc(x + l - a, y + hh - a, a, 0, Math.PI / 2); f.lineTo(x + a, y + hh); f.absarc(x + a, y + hh - a, a, Math.PI / 2, Math.PI); f.lineTo(x, y + a); f.absarc(x + a, y + a, a, Math.PI, Math.PI * 1.5); return f }
  const coinsRonds = (l, hh, a, p, b) => { const g = new THREE.ExtrudeGeometry(forme(l - b * 2, hh - b * 2, a - b), {depth: p - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 6, curveSegments: 20}); g.translate(0, 0, -(p - b * 2) / 2); return g }

  // Décor : une photo à 360 degrés donne le fond flou et les reflets ; sol : une vraie matière
  async function ambiance(src, {force = 1, fond = 0, flouFond = .25, tourne = 0} = {}) { const x = await new EXRLoader().loadAsync(src); x.mapping = THREE.EquirectangularReflectionMapping; const p = new THREE.PMREMGenerator(r); s.environment = p.fromEquirectangular(x).texture; s.environmentIntensity = force; s.environmentRotation.y = s.backgroundRotation.y = tourne; if (fond) { s.background = x; s.backgroundIntensity = fond; s.backgroundBlurriness = flouFond } return x }
  async function matiere(couleur, {relief, rugosite, repete = [1, 1], teinte = '#fff', rug = 1, bosse = 1} = {}) { const ch = new THREE.TextureLoader(), l = async (f, srgb) => { if (!f) return null; const x = await ch.loadAsync(f); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(...repete); x.anisotropy = 16; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x }; return new THREE.MeshStandardMaterial({map: await l(couleur, true), bumpMap: await l(relief), roughnessMap: await l(rugosite), bumpScale: bosse, color: teinte, roughness: rug}) }
  function lampe(couleur, force, pos, vers = [0, 0, 0], {angle = .6, douceur = .9, ombre = true} = {}) { const l = new THREE.SpotLight(couleur, force, 0, angle, douceur, 2); l.position.set(...pos); l.target.position.set(...vers); l.castShadow = ombre; l.shadow.mapSize.set(2048, 2048); l.shadow.radius = 6; l.shadow.bias = -.0004; l.shadow.camera.near = .5; s.add(l, l.target); return l }

  // Une image du film. plan(t) place les objets et renvoie la caméra :
  // {pos, cible, fov, roulis, ouverture, nettete, obturateur, bombe, frange, grain, vign, halo, seuil, expo, teinte, fondu, flash, lignes}
  function filmer(t, plan, n = window.PRISES || 1) {
    n = Math.max(1, Math.round(n)); const p0 = plan(t), obt = (p0.obturateur ?? .5) / (window.SCENE?.fps || 30); r.setRenderTarget(somme); r.setClearColor(0, 1); r.clear()
    for (const o of objets) if (o.visible) o.maj(t)
    for (let e = 0; e < n; e++) { const p = n > 1 ? plan(t + ((e + .5) / n - .5) * obt) : p0; cam.fov = p.fov ?? 30; cam.position.set(...p.pos); cam.up.set(0, 1, 0); if (p.haut) cam.up.set(...p.haut); cam.lookAt(...p.cible); cam.rotateZ(p.roulis || 0)
      if (n > 1 && p.ouverture) { const d = p.nettete ?? cam.position.distanceTo(V(...p.cible)), a = e * 2.39996 + 1, y = Math.sqrt((e + .5) / n) * p.ouverture, dx = Math.cos(a) * y, dy = Math.sin(a) * y, hx = d * Math.tan(cam.fov * Math.PI / 360); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.position.add(V(dx, dy, 0).applyQuaternion(cam.quaternion)); cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] -= dx / (hx * cam.aspect); cam.projectionMatrix.elements[9] -= dy / hx; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert() } else cam.updateProjectionMatrix()
      r.autoClear = true; r.setRenderTarget(prise); r.render(s, cam); r.autoClear = false; pS.uniforms.a.value = prise.texture; pS.uniforms.k.value = 1 / n; tirer(pS, somme) }
    r.autoClear = true; pL.uniforms.a.value = somme.texture; pL.uniforms.s.value = p0.seuil ?? .8; tirer(pL, b1); flou(b1.texture, b1, b2, 2); pL.uniforms.a.value = b1.texture; pL.uniforms.s.value = -1; tirer(pL, c1); flou(c1.texture, c1, c2, 3)
    const u = pZ.uniforms; for (const [c, d] of Object.entries({bombe: .1, frange: .006, grain: .07, vign: 1, halo: 1, expo: 1, fondu: 1, flash: 0, lignes: 0})) u[c].value = p0[c] ?? d; u.t.value = t; u.teinte.value.set(...(p0.teinte || [1, 1, 1])); u.voile.value.set(...(p0.voile || [0, 0, 0])); tirer(pZ, null)
  }
  return {THREE, scene: s, cam, r, ecran, photo, telephone, ambiance, matiere, lampe, filmer, V}
}
// Caméra par étapes : chemin([[t, {pos, cible, ...}], ...]) renvoie plan(t), avec un passage doux à chaque étape
export function chemin(E, douceur = 1) {
  const lire = (a, b, k) => typeof a === 'number' ? a + (b - a) * k : Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : k < .5 ? a : b
  return t => { let i = 0; while (i < E.length - 2 && t > E[i + 1][0]) i++; const [a, A] = E[i], [b, B, f] = E[i + 1], x = Math.min(1, Math.max(0, (t - a) / (b - a))), k = f ? f(x) : x * x * x * (x * (x * 6 - 15) + 10) * douceur + x * (1 - douceur), o = {}; for (const c of new Set([...Object.keys(A), ...Object.keys(B)])) o[c] = A[c] === undefined ? B[c] : B[c] === undefined ? A[c] : lire(A[c], B[c], k); return o }
}
