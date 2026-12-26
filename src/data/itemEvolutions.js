/*
 * Evolution items -> popular [fromSlug, toSlug] pairs for the "Evolves Pokémon"
 * section on Itemdex cards. Slugs match src/data/pokemonIndex.json, which
 * supplies localized names and sprite ids without extra API calls.
 */
export const ITEM_EVOLUTIONS = {
  'fire-stone': [
    ['vulpix', 'ninetales'],
    ['growlithe', 'arcanine'],
    ['eevee', 'flareon'],
  ],
  'water-stone': [
    ['poliwhirl', 'poliwrath'],
    ['shellder', 'cloyster'],
    ['staryu', 'starmie'],
    ['eevee', 'vaporeon'],
    ['lombre', 'ludicolo'],
  ],
  'thunder-stone': [
    ['pikachu', 'raichu'],
    ['eevee', 'jolteon'],
    ['eelektrik', 'eelektross'],
  ],
  'leaf-stone': [
    ['gloom', 'vileplume'],
    ['weepinbell', 'victreebel'],
    ['exeggcute', 'exeggutor'],
    ['nuzleaf', 'shiftry'],
  ],
  'moon-stone': [
    ['nidorina', 'nidoqueen'],
    ['nidorino', 'nidoking'],
    ['clefairy', 'clefable'],
    ['jigglypuff', 'wigglytuff'],
    ['skitty', 'delcatty'],
  ],
  'sun-stone': [
    ['gloom', 'bellossom'],
    ['sunkern', 'sunflora'],
    ['cottonee', 'whimsicott'],
    ['petilil', 'lilligant'],
  ],
  'shiny-stone': [
    ['togetic', 'togekiss'],
    ['roselia', 'roserade'],
    ['minccino', 'cinccino'],
    ['floette', 'florges'],
  ],
  'dusk-stone': [
    ['murkrow', 'honchkrow'],
    ['misdreavus', 'mismagius'],
    ['lampent', 'chandelure'],
    ['doublade', 'aegislash-shield'],
  ],
  'dawn-stone': [
    ['kirlia', 'gallade'],
    ['snorunt', 'froslass'],
  ],
  'ice-stone': [
    ['eevee', 'glaceon'],
    ['sandshrew-alola', 'sandslash-alola'],
    ['darumaka-galar', 'darmanitan-galar-standard'],
    ['crabrawler', 'crabominable'],
  ],
  'kings-rock': [
    ['poliwhirl', 'politoed'],
    ['slowpoke', 'slowking'],
  ],
  'metal-coat': [
    ['onix', 'steelix'],
    ['scyther', 'scizor'],
  ],
  'dragon-scale': [['seadra', 'kingdra']],
  'up-grade': [['porygon', 'porygon2']],
  'dubious-disc': [['porygon2', 'porygon-z']],
  protector: [['rhydon', 'rhyperior']],
  electirizer: [['electabuzz', 'electivire']],
  magmarizer: [['magmar', 'magmortar']],
  'razor-claw': [['sneasel', 'weavile']],
  'razor-fang': [['gligar', 'gliscor']],
  'prism-scale': [['feebas', 'milotic']],
  'oval-stone': [['happiny', 'chansey']],
  'whipped-dream': [['swirlix', 'slurpuff']],
  sachet: [['spritzee', 'aromatisse']],
  'reaper-cloth': [['dusclops', 'dusknoir']],
  'deep-sea-tooth': [['clamperl', 'huntail']],
  'deep-sea-scale': [['clamperl', 'gorebyss']],
  'sweet-apple': [['applin', 'flapple']],
  'tart-apple': [['applin', 'appletun']],
  'syrupy-apple': [['dipplin', 'hydrapple']],
  'cracked-pot': [['sinistea', 'polteageist']],
  'chipped-pot': [['sinistea', 'polteageist']],
  'auspicious-armor': [['charcadet', 'armarouge']],
  'malicious-armor': [['charcadet', 'ceruledge']],
  'metal-alloy': [['duraludon', 'archaludon']],
  'black-augurite': [['scyther', 'kleavor']],
  'peat-block': [['ursaring', 'ursaluna']],
  'linking-cord': [
    ['kadabra', 'alakazam'],
    ['machoke', 'machamp'],
    ['graveler', 'golem'],
    ['haunter', 'gengar'],
  ],
}

// Evolution pairs for an item slug, or an empty list
export function getItemEvolutions(slug) {
  return ITEM_EVOLUTIONS[slug] ?? []
}
