export const VERSION_NAMES = Object.freeze({
    "0.2.0": "Tabby Sparrow",
    "0.2.1": "Sleepy Tabosaurus",
    "0.2.2": "Pajama Tapir",
    "0.2.3": "Sleepy Raccoon",
    "0.2.4": "Lilac Platypus",
    "0.2.5": "Curious Capybara",
    "0.2.6": "Cosmic Wombat",
    "0.2.7": "Dancing Red Panda",
    "0.2.8": "Wandering Otter",
    "0.2.9": "Bouncy Badger",
    "0.2.10": "Clever Quokka",
    "0.2.11": "Sunny Meerkat",
    "0.2.12": "Brave Gecko",
    "0.2.13": "Gentle Capybara",
    "0.2.14": "Merry Mole",
    "0.2.15": "Jolly Jerboa",
    "0.2.16": "Playful Pangolin",
    "0.3.0": "Clever Chameleon",
    "0.3.1": "Nomadic Narwhal",
    "0.3.2": "Faithful Beaver",
    "0.3.3": "Chummy Chinchilla",
    "0.3.4": "Nimble Nuthatch",
    "0.3.5": "Watchful Walrus",
});

export function versionLabel(version) {
    const name = VERSION_NAMES[version];

    return name ? `${version} · ${name}` : version;
}
