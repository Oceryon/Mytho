<p align="center"><img src="app/icones/partage.png" width="640" alt="Mytho. Un téléphone, un mot, un menteur."></p>

# Mytho, le jeu de l'imposteur

Tout le monde regarde son mot en secret, et presque tout le monde a le même. Chacun donne un indice, puis on vote : qui ment ?

Un seul téléphone suffit, il passe de main en main. De 3 à 20 joueurs, sans compte, sans publicité, sans connexion.

**[Jouer tout de suite](https://oceryon.github.io/Mytho/)** ou **[télécharger l'application Android](https://github.com/Oceryon/Mytho/releases/latest/download/Mytho.apk)**

![L'accueil, le mot secret, le vote, un imposteur démasqué et le classement](docs/images/ecrans.png)

## Installer

- **iPhone et iPad** : ouvrir [oceryon.github.io/Mytho](https://oceryon.github.io/Mytho/) dans Safari, bouton Partager, puis « Sur l'écran d'accueil ».
- **Android, sans rien télécharger** : ouvrir la même adresse dans Chrome, puis « Installer l'application ».
- **Android, avec le fichier APK** : dans le navigateur du téléphone, télécharger [Mytho.apk](https://github.com/Oceryon/Mytho/releases/latest/download/Mytho.apk) et l'ouvrir. Android demande une fois l'autorisation d'installer une application qui ne vient pas du Play Store. Il faut Android 8 ou plus récent. Sur un Samsung récent, le « Bloqueur automatique » refuse les fichiers APK : préférer la méthode précédente.

Dans les trois cas, le jeu marche ensuite sans connexion. Un lien ouvert dans une autre application (messagerie, réseau social) ne permet souvent ni d'installer ni de télécharger : copier l'adresse dans son navigateur, ouvert à part. Si le téléchargement du fichier APK reste bloqué à la fin, c'est sans doute pour cette raison : l'annuler et recommencer ainsi.

**Mises à jour** : installé depuis le navigateur, le jeu se met à jour seul. L'application Android cherche une nouvelle version chaque fois qu'on ouvre le jeu, et propose de l'installer. On peut aussi le demander, ou couper cette recherche, dans les réglages.

## Deux façons de jouer

- **Mots proches** : les imposteurs reçoivent un mot voisin (« pingouin » quand les autres ont « manchot ») et ne savent pas qu'ils sont imposteurs, sauf si vous choisissez de les avertir. M. Blanc n'a aucun mot, et il le sait.
- **Mot secret** : tout le monde a le même mot, sauf l'imposteur, qui n'a rien. On peut lui souffler la catégorie.

Les citoyens gagnent quand tous leurs adversaires sont sortis. Les imposteurs gagnent s'il ne reste qu'un citoyen. Celui qui n'a pas de mot peut encore gagner seul, une fois éliminé, en devinant celui des autres.

## Ce qu'il y a dedans

- 717 paires de mots en quatorze catégories, dont une pour les petits. Un écran les montre toutes, avec celles qui se sont révélées trop faciles, pour trier ou proposer mieux. Une paire ratée s'écarte pour de bon. Aucune ne revient avant que toutes aient servi.
- « Mes mots » pour ajouter vos propres paires, et les envoyer à vos amis par un lien. L'application Android les reçoit aussi d'un message partagé vers elle.
- Vote à main levée, ou secret : le téléphone passe et compte les voix.
- Quelqu'un doit partir ? La partie continue sans lui.
- Partie courte au choix : un seul vote décide de tout.
- Deux rôles spéciaux facultatifs : le Juge tranche les égalités, le Vengeur emporte quelqu'un en sortant.
- Le récit de la partie à la fin : qui a dit quoi, et qui est sorti. Et le podium de la soirée, à envoyer aux joueurs.
- Une partie d'essai pour apprendre en une minute.
- Un, deux ou trois tours de parole avant le vote, et les indices de chacun notés pour les relire en votant.
- Joueurs déjà venus, avec leurs parties et leurs points, tables gardées avec leurs réglages, un palmarès qui dure d'une soirée à l'autre et le carnet des parties. Une sauvegarde les emporte sur un autre téléphone.
- Le mot ne s'affiche que tant qu'on appuie : personne ne le lit en passant le téléphone.
- Répartition des rôles conseillée selon le nombre de joueurs, et modifiable.
- Minuteur de discussion, temps de parole par joueur, classement d'une partie à l'autre, mot oublié à revoir ou mot inconnu à changer, partie reprise là où on l'avait laissée.
- Un écran de réglages : rôles, catégories, minuteur, apparence claire ou sombre, son, vibrations.
- Un code QR pour passer le jeu à ses voisins de table.
- Prénoms, mots et points restent dans le téléphone. L'application Android ne se connecte qu'à GitHub, pour chercher une nouvelle version, et l'on peut couper cette recherche.

## Pourquoi ce nom

Un mytho, c'est quelqu'un qui invente. En grec, *mythos* veut dire la parole, puis le récit : celui qu'on croit, ou pas.

Les personnages sont des idoles des Cyclades, ces figurines de marbre au visage lisse. La rose vient d'une fable de Phèdre : Prométhée modèle la statue de la Vérité, son apprenti Dolos, la Ruse, en fait une copie parfaite, mais l'argile lui manque pour les pieds. C'est tout le jeu : un mensonge qui ressemble à la vérité et qui ne tient pas debout.

## Pour les développeurs

Du JavaScript sans bibliothèque ni étape de construction : le dossier `app/` est servi tel quel.

| Dossier | Contenu |
| --- | --- |
| `app/moteur.js` | Les règles, sans affichage |
| `app/mots.js` | Les paires de mots |
| `app/partage.js` | L'échange de mots par lien ou par texte |
| `app/app.js`, `app/style.css`, `app/dessins.js` | Les écrans |
| `app/sw.js` | Le mode hors connexion |
| `android/` | L'application Android : une fenêtre sur `app/`, et la mise à jour |
| `tests/`, `essais/` | Essais des règles, puis vraies parties dans un navigateur, et contrôle de lisibilité de tous les écrans |

Il faut Node.js 24.

```
npm ci
npm run servir      # http://localhost:8123
npm test            # règles, mots, fichiers hors connexion
npm run essais      # parties complètes (Edge sous Windows, Chromium et WebKit chez GitHub)
npm run empreinte   # après tout changement dans app/
```

**Ajouter des mots** : une ligne `mot|mot voisin` dans `app/mots.js`, puis `npm run empreinte` et `npm test`.

**Publier une version** : changer le numéro dans `package.json`, `app/app.js` et `android/app/build.gradle` (avec `versionCode`), décrire la version dans `CHANGELOG.md`, puis pousser une étiquette `v1.2.3`. GitHub fabrique l'application, y joue une partie sur un téléphone simulé, y met à jour une version ancienne, et ne publie que si tout passe.

## Licence

[GPL-3.0 ou ultérieure](LICENSE). Police [Bricolage Grotesque](app/polices/LICENCE-bricolage.txt), sous licence OFL.

Mytho est un projet indépendant, sans lien avec les autres jeux du même genre.
