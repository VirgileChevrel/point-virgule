# Développer Point-Virgule

## Première fois
Il faut Node.js 22, Python 3.12, Git, Chrome ou Edge, et Claude Code connecté.
```
git clone https://github.com/VirgileChevrel/point-virgule.git point-virgule-dev
cd point-virgule-dev
npm install
pip install -r requirements.txt
```
Garde cette copie **séparée de l'appli installée**. Elle ne se met jamais à jour toute seule : c'est `git pull` qui le fait.

Lancer la copie de dev à côté de l'appli installée (PowerShell) : `$env:PORT=4400; node appli/serveur.mjs`

## Faire une modif
1. `git switch main`, `git pull`, puis `git switch -c ma-modif`
2. Lance `claude` dans le dossier et décris ce que tu veux changer.
3. Teste dans l'appli, puis `node outils/verifier.mjs`.
4. Enregistre, `git push -u origin ma-modif`, et ouvre une pull request. L'autre la relit et l'accepte.

## Publier une mise à jour
Dans la pull request, change deux choses :
- le numéro dans `package.json` (2.5.0 devient 2.5.1 pour une correction, 2.6.0 pour une nouveauté)
- une section du même numéro en haut de `NOUVEAUTES.md`

Une fois acceptée, GitHub teste, fabrique le zip et le met en ligne. Tout le monde voit la mise à jour au prochain lancement. Sans changement de numéro, rien n'est publié.

**Retirer une version ratée** : supprime-la dans Releases, l'appli proposera de nouveau la précédente aux autres. Pour ceux qui l'ont déjà installée, publie une correction avec un numéro plus haut.

## Règles
- Ce qu'on publie s'exécute sur les PC des autres : on relit vraiment, et double authentification sur GitHub pour tout le monde.
- Jamais de clé, de mot de passe, ni de visuels ou musiques sans droits. Tes projets dans `projets/` sont ignorés par git, sauf les trois exemples.
- Une nouvelle dépendance dans `package.json` bloque la mise à jour en un clic de la version installée avec le .exe : à éviter, ou prévoir un nouvel installateur.

## Où est quoi
- `appli/` : interface (`app.js`, `style.css`) et serveur local (`serveur.mjs`)
- `moteur/` : rendu, son, ville 3D, caméra
- `CLAUDE.md` : consignes que Claude suit pour **monter une vidéo**. L'améliorer améliore toutes les vidéos.
- `bureau/` : la fenêtre Windows (Electron) et l'installateur, fabriqué à la main pour l'instant
- `appli/equipe.mjs` : comptes, copie locale de la bibliothèque, temps réel et envois (Supabase). `appli/recettes.mjs` : Claude écrit et fusionne les recettes. `appli/equipe.js` : les écrans.
- `bureau/supabase.sql` : tables et droits d'accès. Les adresses des membres se mettent dans Supabase, jamais dans ce dépôt.
- La clé `sb_publishable_…` est publique. Une clé `sb_secret_…` ou `service_role` ne doit jamais arriver ici.
- `appli/imports.mjs` et `appli/importer.js` : faire entrer une vidéo finie ou un dossier fait ailleurs.
