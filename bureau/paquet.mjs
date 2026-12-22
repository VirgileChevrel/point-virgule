import {packager} from '@electron/packager'
const [plat]=process.argv.slice(2),win=plat==='win32'
const r=await packager({dir:'src',out:'sortie',name:'Point-Virgule',platform:plat,arch:'x64',electronVersion:'45.8.2',overwrite:true,asar:true,icon:win?'ressources/atelier/appli/icone.ico':undefined,extraResource:['ressources/atelier','ressources/outils'],appCopyright:'Virgule',win32metadata:{CompanyName:'Virgule',FileDescription:'Point-Virgule',ProductName:'Point-Virgule'}});console.log(r)
