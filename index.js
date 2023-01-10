// selectors:
const container = document.getElementById('container'),
      card = document.getElementById('pkmn-card'),
      submit = document.getElementById('btn'),
      input = document.getElementById('input'),
      pokedex = document.getElementById('pokedex');

// create async/await function:
const getPokemon = async () => {

    // clear card, input and console after each request:
    card.innerHTML = '';
    input.innerHTML = '';
    console.clear();
    pokedex.src = '';
    
    // get and store pokemon api inside a variable:
    const url = 'https://pokeapi.co/api/v2/pokemon';

    // initialize try/fetch:
    try {

        // input validation with throw and catch (115):
        if (input.value === '') {
            throw new Error("I need NAMES to work with, pal!");
        }
        
        const response = await fetch(`${url}/${input.value.toLowerCase()}`,
        {
            method: 'GET',
        },
        );

        // input validation with throw and catch (115):  
        if (response.status === 404) {
            throw new Error("No such pokemons EXIST, pal!");
        }
        
        // check response status for ok = true, only then execute the function (115):
        // this boosts performance!!!
        if (response.ok) { 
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
        names.innerText = `~ ${data.name.toUpperCase()} ~`;
        card.append(names);

        // include images from pokeapi.json:
        img.classList.add('sprite');
        img.src = data.sprites.front_default;
        img.style.cursor = 'pointer';
        card.append(img);
        
        // add event listeners for different images:
        img.addEventListener("mouseover", (e) => {
            e.target.src = data.sprites.back_default;
        })
        img.addEventListener("mouseout", (e) => {
            e.target.src = data.sprites.front_default;
        })
        img.addEventListener("click", (e) => {
            e.target.src = data.sprites.front_shiny;
        })
        
        // include stats from pokeapi.json:
        stats_title.classList.add('stats-title');
        stats_title.innerText = '~ STATS ~';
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
        ablts_title.innerText = '~ ABILITIES ~';
        card.append(ablts_title);

        // loop through abilities and include aswell:
        ablts.classList.add('ablts-content');
        data.abilities.map((ablt) => {
            ablts.innerHTML += `
                <li id="abilities">
                <span class="ability-list"> ${ablt.ability.name.toUpperCase()} </span>
                </li> 
            `
        });
        card.append(ablts);

    } else {

        // throws a new error, if problem occurs with fetched data after successful response:
        throw new Error ('Something went wrong internally, pal. 😥')
    }

        } catch (error) {
            // create and style element for error throws from (24, 35, 41, 114):
            let errorMsg = document.createElement("h3");
            errorMsg.style.marginTop = '17px';
            errorMsg.style.fontSize = '1.4rem';
            errorMsg.innerText = error.message;
            card.append(errorMsg);
            pokedex.src = 'pokedex.jpg';

            console.log(error, error.message);
        }
};

// implement 2 pokedex pics: one closed and the other open.

// the closed one is visible when nothing is searched.
// the open one should have the searched pokemons sprite inside.

// achieve this by adding a custom animation in css.
// also put an empty div over the pokedex display.
// the animation parent (div) is assigned a class upon submit.

// this should initialize the animation upon submit.

// make - replace with space!