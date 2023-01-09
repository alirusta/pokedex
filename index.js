// selectors:
const container = document.getElementById('container'),
      card = document.getElementById('pkmn-card'),
      submit = document.getElementById('btn'),
      input = document.getElementById('input');

// create async/await function:
const getPokemon = async () => {
    
    // clear card, input field and console after each request:
    card.innerHTML = '';
    input.innerHTML = '';
    console.clear();
    
    // get and store pokemon api inside a variable:
    const url = 'https://pokeapi.co/api/v2/pokemon';

    // initialize try/fetch:
    try {
    const response = await fetch(`${url}/${input.value.toLowerCase()}`,
        {
            method: 'GET',
        },
    );

    console.log(response);
    const data = await response.json();
    console.log(data);

    // create necessary elements:
    const names = document.createElement('h2'),
          stats_title = document.createElement('h3'),
          stats = document.createElement('ul'),
          ablts_title = document.createElement('h3'),
          ablts = document.createElement('ul'),
          img = document.createElement('img');

    // include names from pokeapi.json:
    names.classList.add('name');
    names.innerText = data.name.toUpperCase();
    card.append(names);
    // include images from pokeapi.json:
    img.classList.add('sprite');
    img.src = data.sprites.front_default;
    card.append(img);

    // include stats from pokeapi.json:
    stats_title.classList.add('stats-title');
    stats_title.innerText = 'STATS';
    card.append(stats_title);
    // loop through stats and include aswell:
    stats.classList.add('stats-content');
    data.stats.map((stat) => {
        stats.innerHTML += `
            <li id="stats">
            <span class="left"> ${stat.stat.name.toUpperCase()} </span>
            <span class="right"> ${stat.base_stat} </span>
            </li> 
        `
    });
    card.append(stats);

    // include abilities from pokeapi.json:
    ablts_title.classList.add('ablts-title');
    ablts_title.innerText = 'ABILITIES';
    card.append(ablts_title);
    // loop through abilities and include aswell:
    ablts.classList.add('ablts-content');

    data.abilities.map((ablt) => {
        ablts.innerHTML += `
            <li id="abilities">
            <span class="ability-list"> ${ablt.ability.name.toUpperCase()} </span>
            </li> 
        `
        console.log(ablt.ability.name);
    });
    card.append(ablts);

    } catch (error) {
    console.log(error, error.message);
    }
};

// Implement 2 Pokedéx Pixelpics: One closed and the other open with the searched pokemon sprite inside.