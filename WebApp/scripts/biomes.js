const biomeAreas = { Shore: "Beach", Swamp: "Gloom", Volcano: "Caldera" };
const finalBiomes = { Swamp: "Citadel", Volcano: "Kiln" };

function islandBiomes() {
    const biomes = dayLevels?.[levelName];
    return biomes ? [...biomes, finalBiomes[biomes[3]] ?? "Kiln"] : [];
}

function selectedBiomeIndex(biomes) {
    if (!is3DActive()) return parseInt(currentBiome);
    return biomes.findIndex(biome => (biomeAreas[biome] ?? biome) === view3d.shownArea());
}

function chooseBiome(index) {
    if (!is3DActive()) {
        loadBiome(index);
        return;
    }
    const biome = islandBiomes()[index];
    view3d.showArea(biomeAreas[biome] ?? biome);
}

function createBiomeSquare(_, index) {
    const square = document.createElement("button");
    square.addEventListener("click", () => chooseBiome(index));
    return square;
}

function updateBiomeSwitcher() {
    const switcher = document.getElementById("biome-switcher");
    const biomes = islandBiomes();
    if (!switcher.childElementCount) switcher.replaceChildren(...biomes.map(createBiomeSquare));
    const selected = selectedBiomeIndex(biomes);
    biomes.forEach((biome, index) => {
        const square = switcher.children[index];
        const flatOnly = is3DActive() && index === 4;
        square.className = "biome-square biome-" + biome;
        square.title = flatOnly ? biome + " (2D only)" : biome;
        square.setAttribute("aria-label", square.title);
        square.setAttribute("aria-pressed", index === selected);
        if (is3DActive()) square.disabled = flatOnly;
    });
}

document.addEventListener("biome-shown", () => {
    if (is3DActive()) updateBiomeSwitcher();
});
