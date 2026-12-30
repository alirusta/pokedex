// Evolution methods PokéAPI leaves out or only partly describes, keyed by evolved species.
// Checked against Bulbapedia. Each language holds [short badge, full explanation].
const walk = {
  en: [
    '1,000 steps',
    'Walk 1,000 steps outside its Poké Ball in Let’s Go! mode, then level up.',
  ],
  de: [
    '1.000 Schritte',
    '1.000 Schritte außerhalb des Pokéballs laufen lassen, dann ein Level aufsteigen.',
  ],
  ja: [
    '1000歩',
    'モンスターボールの外を1000歩歩かせてから、レベルアップすると進化する。',
  ],
}

export const EVOLUTION_OVERRIDES = {
  annihilape: {
    en: ['Rage Fist ×20', 'Level up after using Rage Fist 20 times.'],
    de: [
      'Zornesfaust ×20',
      'Nach 20-maligem Einsatz von Zornesfaust ein Level aufsteigen.',
    ],
    ja: [
      'ふんどのこぶし ×20',
      'ふんどのこぶしを20回使ってから、レベルアップすると進化する。',
    ],
  },
  kingambit: {
    itemSlug: 'leaders-crest',
    en: [
      '3 Bisharp with Leader’s Crest',
      'Level up after defeating three Bisharp holding a Leader’s Crest. Your own Bisharp does not need to hold one.',
    ],
    de: [
      '3 Caesurio mit Anführersymbol',
      'Drei Caesurio besiegen, die ein Anführersymbol tragen, dann ein Level aufsteigen. Das eigene Caesurio muss keines tragen.',
    ],
    ja: [
      'かしらのしるし ×3',
      'かしらのしるしを持ったキリキザンを3体倒してから、レベルアップすると進化する。自分のキリキザンに持たせる必要はない。',
    ],
  },
  gholdengo: {
    itemSlug: 'gimmighoul-coin',
    en: [
      '999 Gimmighoul Coins',
      'Level up while carrying at least 999 Gimmighoul Coins. 999 coins are used up.',
    ],
    de: [
      '999 Gierspenst-Münzen',
      'Mit mindestens 999 Gierspenst-Münzen ein Level aufsteigen. Dabei werden 999 Münzen verbraucht.',
    ],
    ja: [
      'コレクレーのコイン ×999',
      'コレクレーのコインを999枚以上集めた状態でレベルアップすると、999枚消費して進化する。',
    ],
  },
  pawmot: walk,
  rabsca: walk,
  brambleghast: walk,
  ursaluna: {
    itemSlug: 'peat-block',
    en: [
      'Peat Block + Full Moon',
      'Use a Peat Block on Ursaring during a full moon.',
    ],
    de: [
      'Torfblock + Vollmond',
      'Bei Vollmond einen Torfblock bei Ursaring einsetzen.',
    ],
    ja: [
      'ピートブロック + 満月',
      '満月の夜にリングマにピートブロックを使うと進化する。',
    ],
  },
  // Kubfu evolves into one Urshifu species; the chosen scroll decides its form
  urshifu: {
    incomplete: true,
    alternatives: [
      {
        itemSlug: 'scroll-of-darkness',
        badge: {
          en: 'Scroll of Darkness',
          de: 'Unlicht-Schriftrolle',
          ja: 'あくのかけじく',
        },
      },
      {
        itemSlug: 'scroll-of-waters',
        badge: {
          en: 'Scroll of Waters',
          de: 'Wasser-Schriftrolle',
          ja: 'みずのかけじく',
        },
      },
    ],
    en: [
      'Scroll of Darkness / Waters',
      'Use the Scroll of Darkness for Single Strike Style, or the Scroll of Waters for Rapid Strike Style.',
    ],
    de: [
      'Unlicht-/Wasser-Schriftrolle',
      'Unlicht-Schriftrolle für den Fokussierten Stil oder Wasser-Schriftrolle für den Fließenden Stil verwenden.',
    ],
    ja: [
      'あく／みずのかけじく',
      'あくのかけじくを使うといちげきのかた、みずのかけじくを使うとれんげきのかたに進化する。',
    ],
  },
  maushold: {
    incomplete: true,
    en: [
      'Lv. 25 in battle',
      'Level up in battle at level 25 or higher. Usually becomes a Family of Four; rarely a Family of Three (1%).',
    ],
    de: [
      'Kampf: Lv. 25',
      'Ab Level 25 in einem Kampf ein Level aufsteigen. Meist entsteht eine vierköpfige Familie, selten eine dreiköpfige (1 %).',
    ],
    ja: [
      'バトルで Lv. 25',
      'レベル25以上でバトル中にレベルアップすると進化する。ほとんどは4ひきかぞくになり、まれに3びきかぞくになる（1%）。',
    ],
  },
  dudunsparce: {
    incomplete: true,
    en: [
      'Level up + Hyper Drill',
      'Level up while knowing Hyper Drill. Usually has two segments; rarely three (1%).',
    ],
    de: [
      'Level-up + Hyperbohrer',
      'Ein Level aufsteigen, wenn es Hyperbohrer beherrscht. Meist hat es zwei Segmente, selten drei (1 %).',
    ],
    ja: [
      'ハイパードリル',
      'ハイパードリルを覚えた状態でレベルアップすると進化する。ほとんどはふたふしフォルムになり、まれにみつふしフォルムになる（1%）。',
    ],
  },
  melmetal: {
    en: [
      '400 Meltan Candy (GO)',
      'In Pokémon GO, evolve Meltan using 400 Meltan Candy.',
    ],
    de: [
      '400 Meltan-Bonbons (GO)',
      'In Pokémon GO Meltan mit 400 Meltan-Bonbons entwickeln.',
    ],
    ja: [
      'メルタンのアメ ×400 (GO)',
      'Pokémon GOでメルタンのアメを400個使うと進化する。',
    ],
  },
}
