# Questions pour un Zobustron

Jeu de quiz entre amis : l'animateur lit les questions, les candidats buzzent depuis leur téléphone ou leur ordinateur.

- Manche 1 : premier à 9 points.
- Manche 2 : « 4 à la suite » (120 thèmes, dont 30 mystères).
- Finale : face-à-face, échelle 4-3-2-1 avec prise de main.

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
