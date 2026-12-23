# Point-Virgule

Décris ta vidéo, Claude la monte, tu reprends chaque scène à la main. Tout tourne sur ton PC.

## Installation (Windows)
1. Installer Node.js 22, Python 3.12 (cocher « Add to PATH »), Chrome ou Edge, et Git pour Windows.
2. Installer Claude Code, lancer `claude` une fois dans un terminal et se connecter avec son abonnement.
3. Double-cliquer sur `Point-Virgule.bat`. La première fois, il installe le reste et crée un raccourci sur le Bureau.

## Partir d'une idée
Écris ton idée en haut de l'accueil, ajoute tes images si tu en as, puis « C'est parti ». Claude pose 3 à 5 questions à choix. Réponds à ce que tu veux, il décide du reste. La vidéo se fabrique toute seule, puis tu la télécharges ou tu la retouches dans le montage.

## S'inspirer d'une vidéo
Colle un lien TikTok ou YouTube sous ton idée, ou dans une demande à Claude. L'appli lit la vidéo dans le lecteur officiel, sans la télécharger, et Claude en reprend le rythme, les cadrages et l'ambiance avec tes images à toi. Il n'entend pas le son. Compte le temps de la vidéo, jusqu'à 3 minutes ; au-delà, il regarde le début, la fin et quatre passages.

## Importer une vidéo faite ailleurs
« Importer » sur l'accueil, ou glisse le fichier ou le dossier sur la fenêtre.
- **Une vidéo** (5 minutes au maximum) : elle est coupée en plans. Tu coupes, déplaces, accélères, recadres, ajoutes des textes. Le son suit chaque plan. Ce qui est dessiné dans l'image ne se change pas.
- **Un dossier** : l'appli prend la vidéo finie, le code et les visuels. Soit tu gardes la vidéo finie, soit Claude relit le code et la recrée en scènes modifiables. C'est plus long, compare avec l'original.
- **Un projet Point-Virgule** : en zip ou en dossier.

## L'équipe
« Rejoindre l'équipe » sur l'accueil, avec le compte créé par Virgile. Une seule connexion suffit.
- **Retenir pour l'équipe** (menu d'un projet, ou à la fin d'une vidéo) : Claude écrit une recette avec les règles du style, le code réutilisable et un petit aperçu. Tout le monde la reçoit. La vidéo complète et tes fichiers restent sur ton PC, mais l'aperçu montre les images de la vidéo.
- **Choisir un style de l'équipe** sous ton idée : Claude reprend la technique avec ton sujet. Sans choix, il prend ce qui ressemble le plus à ta demande.
- **J'aime / Bof** et **Leçons** : Claude en tient compte dans les vidéos suivantes.
- **Envoyer à un membre de l'équipe** : une copie du projet, vos versions restent séparées.

Hors ligne, tu gardes la dernière copie reçue.

## Projets
- **Ajouter un projet** : glisse son .zip sur la fenêtre, ou « Importer un projet ».
- **Partager un projet** : menu « ... », « Exporter le projet (.zip) ». L'autre le glisse dans son appli.
- **Mettre à jour l'appli** : clique sur « Mettre à jour » quand le bouton apparaît. Tes projets ne bougent pas. L'ancienne version est gardée dans `cache/ancienne-version`.
- Des images déposées sur l'accueil créent un nouveau projet avec elles.

## Montage
- Clique sur une scène, puis écris ta demande dans l'onglet Claude. Jusqu'à trois demandes avancent en même temps, et tu peux continuer à monter.
- Tire les bords d'une scène pour la rogner, glisse-la pour la déplacer, S pour couper, Ctrl + Z pour annuler.
- Textes, logos, transitions, étalonnage, musique, bruitages et sous-titres se règlent sans Claude, donc sans consommer de quota.
- La liste des raccourcis est derrière le « ? » en haut à droite.

Les projets sont dans `projets/`, les vidéos exportées dans `projets/<nom>/sortie/`, les éléments supprimés dans `corbeille/`.
