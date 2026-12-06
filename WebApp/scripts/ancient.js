const ancientImage = { width: 7680, height: 4320, margin: 320 };
const ancientCameras = [
    { position: [0, 100, -500], pitch: 0, yaw: 0, fov: 45, matchDistance: 80 },
    { position: [0, 105.25, 75.75], pitch: 30, yaw: 0, fov: 90, matchDistance: 80 },
    { position: [0, 4.25, 2.75], pitch: 23, yaw: 0, fov: 90, matchDistance: 80 },
    { position: [0, 74.5, 358.75], pitch: 89.9, yaw: -89.9, fov: 90, matchDistance: 400 }
];

function ancientCamera(biome, areas, markers) {
    const camera = ancientCameras[biome];
    if (!camera || biome === 0) return camera;
    const campfire = (markers.Campfire ?? []).find(m => m.go === "Campfire" && m.group === areas[biome - 1]);
    if (!campfire) return undefined;
    const [x, y, z] = camera.position;
    return { ...camera, position: [x, y + campfire.pos[1] + 100, z + campfire.pos[2] + 25] };
}

function projectToImage(camera, marker) {
    const pitch = camera.pitch * Math.PI / 180;
    const yaw = camera.yaw * Math.PI / 180;
    const offset = [-marker[0] - camera.position[0], marker[1] - camera.position[1], marker[2] - camera.position[2]];
    const dot = axis => axis[0] * offset[0] + axis[1] * offset[1] + axis[2] * offset[2];
    const depth = dot([Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]);
    const right = dot([Math.cos(yaw), 0, -Math.sin(yaw)]);
    const up = dot([Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch)]);
    const half = Math.abs(depth) * Math.tan(camera.fov * Math.PI / 360);
    return [
        (0.5 + right / (2 * half * ancientImage.width / ancientImage.height)) * ancientImage.width,
        (0.5 - up / (2 * half)) * ancientImage.height
    ];
}

function unpairedPoints(points, known, maxDistance) {
    const pairs = points
        .flatMap((point, i) => known.map((other, j) => ({ i, j, distance: Math.hypot(point[0] - other[0], point[1] - other[1]) })))
        .filter(pair => pair.distance < maxDistance)
        .sort((a, b) => a.distance - b.distance);
    const paired = new Set();
    const used = new Set();
    for (const { i, j } of pairs) {
        if (paired.has(i) || used.has(j)) continue;
        paired.add(i);
        used.add(j);
    }
    return points.filter((point, i) => !paired.has(i));
}

function missingAncientLuggage(biome, biomeNames, markers, shown) {
    const areas = biomeNames.map(name => calendarAreas[name] ?? name);
    const camera = ancientCamera(biome, areas, markers);
    if (!camera) return [];
    const known = shown.filter(entry => entry.Name === "LuggageAncient").map(entry => entry.PositionOnScreen);
    const clamp = (value, size) => Math.min(Math.max(value, ancientImage.margin), size - ancientImage.margin);
    const points = (markers.LuggageCursed ?? [])
        .filter(marker => marker.group === areas[biome])
        .map(marker => projectToImage(camera, marker.pos));
    return unpairedPoints(points, known, camera.matchDistance)
        .map(([x, y]) => {
            const position = [clamp(x, ancientImage.width), clamp(y, ancientImage.height)];
            const outside = x < 0 || x > ancientImage.width || y < 0 || y > ancientImage.height;
            return {
                Name: "LuggageAncient",
                DisplayName: "Ancient Luggage" + (outside ? " (outside the picture)" : ""),
                PositionOnScreen: position,
                Direction: outside ? Math.atan2(y - position[1], x - position[0]) * 180 / Math.PI : null
            };
        });
}
