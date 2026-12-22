// Point-Virgule, appli de bureau : ouvre la fenêtre et fait tourner le serveur local derrière.
const {app, BrowserWindow, ipcMain, dialog, shell, Menu, session} = require('electron')
const path = require('node:path'), fs = require('node:fs'), net = require('node:net'), {spawn, spawnSync} = require('node:child_process')
const WIN = process.platform === 'win32', RES = app.isPackaged ? process.resourcesPath : path.join(__dirname, '..', 'ressources'), OUTILS = path.join(RES, 'outils'), SOURCE = path.join(RES, 'atelier'), DOSSIER = process.env.PV_DOSSIER || path.join(app.getPath('home'), 'Point-Virgule'), VERSION = app.getVersion()
let fen = null, serveur = null, port = 0, fermeture = false, occupe = false, err = ''
if (WIN) app.setAppUserModelId('fr.virgule.pointvirgule')
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (fen) { if (fen.isMinimized()) fen.restore(); fen.focus() } })
  app.whenReady().then(demarrer).catch(e => { dialog.showErrorBox('Point-Virgule ne démarre pas', String(e?.message || e)); app.exit(1) })
}
const plusRecent = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false }
// Le code et les projets vivent dans le dossier de l'utilisateur ; les projets ne sont jamais écrasés
function preparer() {
  fs.mkdirSync(DOSSIER, {recursive: true}); const f = path.join(DOSSIER, '.version'), avant = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : null
  if (!avant || plusRecent(VERSION, avant)) { for (const n of fs.readdirSync(SOURCE)) { if (n === 'node_modules') continue; const de = path.join(SOURCE, n), vers = path.join(DOSSIER, n); if (n !== 'projets') { fs.cpSync(de, vers, {recursive: true, force: true}); continue } if (avant) continue; fs.mkdirSync(vers, {recursive: true}); for (const p of fs.readdirSync(de)) if (!fs.existsSync(path.join(vers, p))) fs.cpSync(path.join(de, p), path.join(vers, p), {recursive: true}) } fs.writeFileSync(f, VERSION) }
  const nm = path.join(DOSSIER, 'node_modules'), cible = path.join(SOURCE, 'node_modules'); let st = null; try { st = fs.lstatSync(nm) } catch {}
  if (st?.isSymbolicLink()) { try { fs.unlinkSync(nm) } catch { fs.rmdirSync(nm) } st = null } if (!st) fs.symlinkSync(cible, nm, 'junction')
}
const libre = p => new Promise(r => { const s = net.createServer().once('error', () => r(false)).once('listening', () => s.close(() => r(true))).listen(p, '127.0.0.1') })
async function choisirPort() { for (let p = 4320; p < 4420; p += 2) if (await libre(p) && await libre(p + 1)) return p; throw new Error('Aucun port local disponible') }
function environnement() {
  const e = {...process.env}, cle = Object.keys(e).find(k => k.toUpperCase() === 'PATH') || 'PATH', maison = app.getPath('home'), avant = [path.join(OUTILS, 'python'), OUTILS], apres = [path.join(maison, '.local', 'bin'), e.APPDATA && path.join(e.APPDATA, 'npm'), path.join(OUTILS, 'noeud')]; const chemin = [...(WIN ? avant : []), e[cle], ...apres].filter(Boolean).join(path.delimiter); for (const k of Object.keys(e)) if (k.toUpperCase() === 'PATH') delete e[k]
  return {...e, [WIN ? 'Path' : 'PATH']: chemin, PV_EXE: process.execPath, PV_BUREAU: '1', PV_MODULES: path.join(DOSSIER, 'modules-python'), PYTHONPATH: path.join(DOSSIER, 'modules-python'), PYTHONDONTWRITEBYTECODE: '1', ELECTRON_RUN_AS_NODE: '1', SANS_NAVIGATEUR: '1', PORT: String(port)}
}
function lancerServeur() { return new Promise((ok, ko) => {
  err = ''; const s = serveur = spawn(process.execPath, [path.join(DOSSIER, 'appli', 'serveur.mjs')], {cwd: DOSSIER, env: environnement(), windowsHide: true, detached: !WIN, stdio: ['ignore', 'pipe', 'pipe']}); let pret = false
  s.stdout.on('data', d => { if (!pret && String(d).includes('127.0.0.1')) { pret = true; ok() } }); s.stderr.on('data', d => { err = (err + d).slice(-1500) }); s.on('error', ko)
  s.on('exit', async c => { if (fermeture || serveur !== s) return; if (!pret) return ko(new Error(err || `Le moteur s'est arrêté (code ${c})`)); if (c === 42) { await lancerServeur(); return fen?.reload() } const r = await dialog.showMessageBox(fen, {type: 'error', title: 'Point-Virgule', message: 'Le moteur s\'est arrêté', detail: err.slice(-600) || `Code ${c}`, buttons: ['Redémarrer', 'Quitter'], cancelId: 1}); if (r.response === 0) { await lancerServeur(); fen?.reload() } else quitter() }) }) }
function quitter() { fermeture = true; if (serveur?.pid && serveur.exitCode == null) WIN ? spawnSync('taskkill', ['/pid', String(serveur.pid), '/T', '/F'], {windowsHide: true}) : (() => { try { process.kill(serveur.pid, 'SIGTERM') } catch {} })(); app.exit(0) }
const ETAT = () => path.join(app.getPath('userData'), 'fenetre.json')
async function demarrer() {
  Menu.setApplicationMenu(null); preparer(); port = await choisirPort(); await lancerServeur(); const base = `http://127.0.0.1:${port}`
  let g = {width: 1500, height: 940}; try { g = {...g, ...JSON.parse(fs.readFileSync(ETAT(), 'utf8'))} } catch {}
  session.defaultSession.setPermissionRequestHandler((w, p, f, d) => f(['notifications', 'fullscreen', 'clipboard-sanitized-write'].includes(p) && String(d.requestingUrl || w.getURL()).startsWith(base + '/'))); session.defaultSession.setSpellCheckerLanguages?.(['fr'])
  fen = new BrowserWindow({width: g.width, height: g.height, minWidth: 980, minHeight: 640, show: false, backgroundColor: '#1d1929', title: 'Point-Virgule', icon: path.join(DOSSIER, 'appli', WIN ? 'icone.ico' : 'icone.svg'), titleBarStyle: 'hidden', titleBarOverlay: {color: '#1d1929', symbolColor: '#f3f0fa', height: 34}, webPreferences: {preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false}})
  if (g.max) fen.maximize(); fen.once('ready-to-show', () => fen.show()); const w = fen.webContents
  w.setWindowOpenHandler(({url}) => { if (url.startsWith('https://code.claude.com/')) shell.openExternal(url); return {action: 'deny'} }); w.on('will-navigate', (e, u) => { if (!u.startsWith(base + '/')) e.preventDefault() })
  w.on('will-prevent-unload', e => e.preventDefault()) // une sauvegarde est en route : on lui laisse le temps dans « close »
  w.on('context-menu', (e, p) => { const m = p.isEditable ? [...p.dictionarySuggestions.slice(0, 4).map(s => ({label: s, click: () => w.replaceMisspelling(s)})), ...(p.dictionarySuggestions.length ? [{type: 'separator'}] : []), {role: 'cut', label: 'Couper'}, {role: 'copy', label: 'Copier'}, {role: 'paste', label: 'Coller'}, {role: 'selectAll', label: 'Tout sélectionner'}] : p.selectionText ? [{role: 'copy', label: 'Copier'}] : null; if (m) Menu.buildFromTemplate(m).popup({window: fen}) })
  fen.on('close', async e => { if (fermeture) return; e.preventDefault(); if (occupe && !process.env.PV_TEST) { const r = await dialog.showMessageBox(fen, {type: 'question', title: 'Point-Virgule', message: 'Claude ou un export travaille encore', detail: 'Fermer maintenant arrête ce travail. Tes projets restent tels quels.', buttons: ['Laisser finir', 'Fermer quand même'], defaultId: 0, cancelId: 0}); if (r.response === 0) return } try { fs.writeFileSync(ETAT(), JSON.stringify({...(fen.isMaximized() ? fen.getNormalBounds() : fen.getBounds()), max: fen.isMaximized()})) } catch {} setTimeout(quitter, 700) })
  await fen.loadURL(base)
}
const duFen = e => fen && e.senderFrame === fen.webContents.mainFrame
ipcMain.on('couleurs', (e, f, t) => { if (duFen(e) && WIN && /^#\w{3,8}$/.test(f) && /^#\w{3,8}$/.test(t)) fen.setTitleBarOverlay({color: f, symbolColor: t, height: 34}) })
ipcMain.on('etat', (e, o, a) => { if (!duFen(e)) return; occupe = o; fen.setProgressBar(a >= 0 && a < 1 ? a : -1) })
app.on('window-all-closed', quitter)
