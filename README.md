# Questions pour un Zobustron

Jeu de quiz entre amis : l'animateur lit les questions, les candidats buzzent depuis leur téléphone ou leur ordinateur.

- Manche 1 : premier à 9 points.
- Manche 2 : « 4 à la suite » (120 thèmes, dont 30 mystères).
- Finale : face-à-face, échelle 4-3-2-1 avec prise de main.

Deux façons de répondre, au choix de l'animateur dans la salle d'attente :

- **À voix haute** : le candidat qui buzze répond à l'oral, l'animateur valide juste ou faux.
- **Réponse écrite** : le candidat tape sa réponse sur son écran et le jeu la valide tout seul (`public/reponse.js` : majuscules, accents, articles, petites fautes de frappe, nom de famille seul, chiffres romains). L'animateur peut toujours corriger avec « Valider quand même ».

## Lancer en local

```bash
npm install
npm start
```

Puis ouvrir http://localhost:3000.

## Déployer sur Render

1. Sur [render.com](https://render.com), cliquer sur **New → Blueprint** et choisir ce dépôt : `render.yaml` configure tout.
   Ou bien **New → Web Service**, avec Build Command `npm install` et Start Command `npm start`.
2. Une fois déployé, ouvrir l'adresse `https://….onrender.com`. L'animateur crée la salle et partage le lien affiché aux candidats.

Sur le plan gratuit, le serveur s'endort après une période d'inactivité : le premier chargement peut prendre une trentaine de secondes.
