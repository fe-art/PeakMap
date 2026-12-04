const calendarDays = 7;
const calendarAmulets = ["AMULET_INFINITESTAM", "AMULET_DOUBLEJUMP", "AMULET_CLONE", "AMULET_HEALING"];
const calendarAreas = { Shore: "Beach", Swamp: "Gloom", Volcano: "Caldera" };
const calendarSecondAmulet = 0.4;
const calendarSecondLuggage = 0.5;
const calendarAmuletWeight = 0.65;
const calendarFullLuggage = 4;
const calendarStorageKey = "calendar-wishes";
const calendarMarkers = new Map();
let calendarWishes = loadCalendarWishes();
let calendarWeek = 0;

function loadCalendarWishes() {
    const fallback = { amulets: [] };
    try {
        return { ...fallback, ...JSON.parse(localStorage.getItem(calendarStorageKey)) };
    } catch {
        return fallback;
    }
}

function saveCalendarWishes() {
    try {
        localStorage.setItem(calendarStorageKey, JSON.stringify(calendarWishes));
    } catch (error) {
        console.warn("Calendar choices not saved", error);
    }
}

function loadCalendarMarkers(level) {
    if (!calendarMarkers.has(level)) {
        const request = fetch("./3d/data/" + level + "/markers.json" + getURLAddition()).then(function (response) {
            if (!response.ok) throw new Error(response.status + " " + level);
            return response.json();
        });
        request.catch(() => calendarMarkers.delete(level));
        calendarMarkers.set(level, request);
    }
    return calendarMarkers.get(level);
}

function summarizeBiomes(biomes, markers) {
    return biomes.map(function (biome) {
        const area = calendarAreas[biome] ?? biome;
        return {
            biome: biome,
            ancient: (markers.LuggageCursed ?? []).filter(m => m.group === area).length,
            amulet: (markers.Amulet ?? []).find(m => m.group === area)?.item
        };
    });
}

function calendarFit(summary) {
    const points = summary[0].ancient + summary[1].ancient * calendarSecondLuggage;
    const luggage = Math.min(points / calendarFullLuggage, 1);
    if (!calendarWishes.amulets.length) return luggage;
    const wanted = index => calendarWishes.amulets.includes(summary[index].amulet);
    const amulet = wanted(0) ? 1 : wanted(1) ? calendarSecondAmulet : 0;
    return amulet * calendarAmuletWeight + luggage * (1 - calendarAmuletWeight);
}

function calendarCell(className, title) {
    const cell = document.createElement("div");
    cell.className = "calendar-cell " + className;
    cell.title = title;
    return cell;
}

function calendarIcon(name, title) {
    const image = document.createElement("img");
    image.src = "3d/icons/" + name + ".png";
    image.alt = title;
    return image;
}

function fillCalendarTile(tile, summary) {
    const grid = tile.querySelector(".calendar-grid");
    const biomes = summary.map(s => calendarCell("biome-" + s.biome, s.biome));
    const luggage = summary.map(function (s) {
        const cell = calendarCell(s.ancient ? "cal-luggage" : "cal-luggage cal-none", s.ancient + " Ancient Luggage in " + s.biome);
        const count = document.createElement("b");
        count.innerText = s.ancient;
        cell.append(calendarIcon("LuggageAncient", "Ancient Luggage"), count);
        return cell;
    });
    const amulets = summary.map(function (s) {
        const name = s.amulet ? s.amulet.replace("AMULET_", "") : "no";
        const wanted = calendarWishes.amulets.includes(s.amulet) ? " cal-wanted" : "";
        const cell = calendarCell("cal-amulet" + wanted, name + " amulet in " + s.biome);
        if (s.amulet) cell.append(calendarIcon(s.amulet, name));
        return cell;
    });
    grid.replaceChildren(...biomes, ...luggage, ...amulets);
    tile.style.setProperty("--fit-hue", Math.round(calendarFit(summary) * 120));
    tile.classList.add("rated");
}

function createCalendarTile(offset) {
    const level = levelNameForDay(offset);
    const date = new Date((todayUtcDay + offset) * dayMs + nextMapUtcHour * 60 * 60 * 1000);
    const tile = document.createElement("button");
    tile.className = "calendar-day";
    const title = document.createElement("span");
    const format = { weekday: "short", day: "numeric", month: calendarWeek === 0 ? undefined : "short" };
    title.innerText = offset === 0 ? "Today" : date.toLocaleDateString(undefined, format);
    const grid = document.createElement("div");
    grid.className = "calendar-grid";
    tile.append(title, grid);
    tile.addEventListener("click", function () {
        toggleCalendar();
        switchDay(offset);
    });
    loadCalendarMarkers(level)
        .then(markers => fillCalendarTile(tile, summarizeBiomes(dayLevels[level], markers)))
        .catch(function (error) {
            console.error("Calendar day failed to load", error);
            grid.innerText = "No data";
        });
    return tile;
}

function renderCalendar() {
    const first = calendarWeek * calendarDays;
    const offsets = Array.from({ length: calendarDays }, (_, day) => first + day).filter(hasDataForDay);
    document.getElementById("calendar-previous-week").style.visibility = calendarWeek === 0 ? "hidden" : "visible";
    document.getElementById("calendar-next-week").style.visibility = hasDataForDay(first + calendarDays) ? "visible" : "hidden";
    document.getElementById("calendar-days").replaceChildren(...offsets.map(createCalendarTile));
    for (const button of document.querySelectorAll("#calendar-amulets button")) {
        button.classList.toggle("wanted", calendarWishes.amulets.includes(button.dataset.amulet));
    }
}

function createAmuletChoice(amulet) {
    const button = document.createElement("button");
    button.dataset.amulet = amulet;
    button.title = "I want " + amulet.replace("AMULET_", "");
    button.append(calendarIcon(amulet, button.title));
    button.addEventListener("click", function () {
        const wanted = calendarWishes.amulets;
        calendarWishes.amulets = wanted.includes(amulet) ? wanted.filter(a => a !== amulet) : [...wanted, amulet];
        saveCalendarWishes();
        renderCalendar();
    });
    return button;
}

function stepCalendarWeek(delta) {
    calendarWeek = Math.max(calendarWeek + delta, 0);
    renderCalendar();
}

function toggleCalendar() {
    const overlay = document.getElementById("calendar");
    overlay.hidden = !overlay.hidden;
    if (overlay.hidden || !dayLevels) return;
    calendarWeek = Math.floor(Math.max(dayOffset, 0) / calendarDays);
    const choices = document.getElementById("calendar-amulets");
    if (!choices.childElementCount) choices.replaceChildren(...calendarAmulets.map(createAmuletChoice));
    renderCalendar();
}
