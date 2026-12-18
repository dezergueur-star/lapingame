# Lapingame

Jeu de plateforme rétro original, jouable dans le navigateur.
Stack : TypeScript, Phaser 3, Vite. Déploiement automatique sur GitHub Pages.

## Les héros

| Héros | Qui | Capacité |
|---|---|---|
| Brutus | le catcheur moustachu | attrape un ennemi (X/J) puis le lance (X/J) |
| Turbo | le lapin énergique | saute le plus haut, court vite |
| Pétille | la bouteille de soda | maintenir Saut en l'air pour planer |
| Grisebarbe | le vieux magicien | lance une boule magique (X/J) |

## Commandes

- Flèches ou A/D : se déplacer
- Espace, Haut ou W : sauter (relâcher tôt pour un petit saut)
- X ou J : action du héros
- M : couper ou remettre le son
- Échap : revenir au choix du héros
- Sur téléphone (en paysage) : joystick à gauche, zone de saut à droite, bouton X pour l'action

## Développement

```bash
npm install
npm run dev      # serveur local
npm run build    # vérification TypeScript + build dans dist/
```

## Modifier les niveaux avec Tiled

Les niveaux sont des cartes [Tiled](https://www.mapeditor.org/) (gratuit) dans `public/assets/maps/`.
Ouvrez `marais.tmj` dans Tiled. Calques :

- `eau` : l'eau du marais (tomber dedans fait perdre un cœur)
- `decor` : roseaux, totems, champignons (sans collision)
- `terrain` : sol et ruines (solides)
- `plateformes` : nénuphars et planches (on les traverse par dessous)
- `objets` : points avec le champ « Class » : `spawn`, `frog`, `dragonfly`, `checkpoint`, `flag`

Le jeu de tuiles est `public/assets/tiles/marais.png` (tuiles de 16 × 16).

## Feuille de route

1. Socle et sélection de héros (fait : formes provisoires)
2. Niveau 1, le Marais sacré, conçu dans Tiled (fait)
3. Habillage rétro : pixel art, sons 8 bits, écrans titre et fin
4. Niveaux 2 et 3 (Désert, Lave), boss final, vies et score
