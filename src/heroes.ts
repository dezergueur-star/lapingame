// Les 4 héros originaux de Lapingame. Chaque héros a ses stats et une capacité spéciale.

export type Ability = 'grab' | 'highJump' | 'glide' | 'spell';

export interface Hero {
  id: string;
  name: string;
  title: string;
  color: number;
  accent: number;
  speed: number;      // vitesse de course (px/s)
  jump: number;       // impulsion de saut (px/s)
  ability: Ability;
  abilityText: string;
}

export const HEROES: Hero[] = [
  {
    id: 'brutus',
    name: 'Brutus',
    title: 'le catcheur moustachu',
    color: 0xd94a3a,
    accent: 0x3b2314,
    speed: 150,
    jump: 430,
    ability: 'grab',
    abilityText: 'Action : attrape un ennemi, puis le lance'
  },
  {
    id: 'turbo',
    name: 'Turbo',
    title: 'le lapin énergique',
    color: 0xf2f2f2,
    accent: 0xff8fb1,
    speed: 210,
    jump: 600,
    ability: 'highJump',
    abilityText: 'Saute le plus haut et court vite'
  },
  {
    id: 'petille',
    name: 'Pétille',
    title: 'la bouteille de soda',
    color: 0xff9a1f,
    accent: 0xfff27a,
    speed: 180,
    jump: 460,
    ability: 'glide',
    abilityText: 'Maintenir Saut en l\'air : plane en pétillant'
  },
  {
    id: 'grisebarbe',
    name: 'Grisebarbe',
    title: 'le vieux magicien',
    color: 0x6f5bd6,
    accent: 0xdddddd,
    speed: 165,
    jump: 450,
    ability: 'spell',
    abilityText: 'Action : lance une boule magique'
  }
];
