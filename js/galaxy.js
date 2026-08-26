import { Utils, Vector2 } from './utils.js';
import { Star, Planet, CelestialBody } from './physics.js';

export const STAR_NAMES = [
    '阿尔法', '贝塔', '伽马', '德尔塔', '厄普西隆', '泽塔', '艾塔', '西塔',
    '织女', '牛郎', '北极', '天狼', '参宿', '心宿', '角宿', '亢宿',
    '天枢', '天璇', '天玑', '天权', '玉衡', '开阳', '摇光', '鹤一',
    '老人', '南门', '水委', '马腹', '孔雀', '三角形', '凤凰', '时钟'
];

export const PLANET_PREFIXES = ['新', '远', '暗', '光', '炎', '冰', '风', '雷', '土', '水'];
export const PLANET_SUFFIXES = ['星', '界', '域', '境', '球', '洲', '原', '海'];

export class GalaxyGenerator {
    constructor(seed = Date.now()) {
        this.seed = seed;
        this.random = Utils.seededRandom(seed);
    }

    generateGalaxy(name = '银河系', numSystems = 50) {
        const galaxy = new Galaxy(name);
        
        for (let i = 0; i < numSystems; i++) {
            const system = this.generateStarSystem(i);
            galaxy.addStarSystem(system);
        }
        
        return galaxy;
    }

    generateStarSystem(index) {
        const angle = this.random() * Math.PI * 2;
        const distance = this.random() * 5000 + 500;
        const x = Math.cos(angle) * distance;
        const y = Math.sin(angle) * distance;
        
        const spectralType = this.generateSpectralType();
        const star = this.generateStar(x, y, spectralType);
        
        const system = new StarSystem(star);
        system.position = new Vector2(x, y);
        
        const numPlanets = this.randomInt(2, 8);
        this.generatePlanets(system, star, numPlanets);
        
        this.generateAsteroidBelt(system, star);
        
        return system;
    }

    generateStar(x, y, spectralType) {
        const massMultiplier = { 'O': 30, 'B': 8, 'A': 2, 'F': 1.4, 'G': 1, 'K': 0.7, 'M': 0.3 };
        const radiusMultiplier = { 'O': 10, 'B': 5, 'A': 2, 'F': 1.3, 'G': 1, 'K': 0.8, 'M': 0.5 };
        
        const baseMass = 2000;
        const baseRadius = 50;
        
        const mass = baseMass * massMultiplier[spectralType] * (0.8 + this.random() * 0.4);
        const radius = baseRadius * radiusMultiplier[spectralType];
        
        const star = new Star(x, y, mass, radius, spectralType);
        star.name = this.generateStarName();
        
        return star;
    }

    generatePlanets(system, star, numPlanets) {
        const habitableZone = star.getHabitableZone();
        
        for (let i = 0; i < numPlanets; i++) {
            const orbitRadius = (i + 1) * 150 + this.random() * 50;
            const orbitSpeed = 0.0001 / Math.sqrt(orbitRadius / 100);
            
            const planetType = this.determinePlanetType(orbitRadius, habitableZone);
            const planet = this.createPlanet(planetType, star, orbitRadius);
            
            planet.setOrbit(star, orbitRadius * 3, orbitSpeed);
            planet.name = this.generatePlanetName(i + 1);
            
            this.generatePlanetResources(planet, planetType);
            
            if (planet.hasLife && this.random() > 0.7) {
                planet.civilization = this.generateCivilization(planet);
            }
            
            system.addPlanet(planet);
            
            if (this.random() > 0.6) {
                this.generateMoons(planet);
            }
        }
    }

    determinePlanetType(orbitRadius, habitableZone) {
        const normalizedRadius = orbitRadius / 500;
        
        if (normalizedRadius < 0.5) {
            return this.random() > 0.5 ? 'volcanic' : 'barren';
        } else if (normalizedRadius < 1.2) {
            const types = ['barren', 'desert', 'ocean', 'jungle'];
            return Utils.randomChoice(types);
        } else if (normalizedRadius < 2.0) {
            return this.random() > 0.5 ? 'gas' : 'ice';
        } else {
            return 'ice';
        }
    }

    createPlanet(type, star, orbitRadius) {
        const massMap = {
            barren: 40,
            desert: 30,
            ocean: 50,
            jungle: 45,
            ice: 25,
            volcanic: 60,
            gas: 200
        };
        
        const radiusMap = {
            barren: 25,
            desert: 22,
            ocean: 28,
            jungle: 26,
            ice: 20,
            volcanic: 30,
            gas: 60
        };
        
        const mass = massMap[type] * (0.8 + this.random() * 0.4);
        const radius = radiusMap[type] * (0.8 + this.random() * 0.4);
        
        const planet = new Planet(0, 0, mass, radius, type);
        planet.generateEcosystem();
        
        return planet;
    }

    generatePlanetResources(planet, type) {
        const resourceTypes = {
            barren: ['铁矿', '铜矿', '钛矿', '硅石'],
            desert: ['铁矿', '金矿', '稀土', '硅石'],
            ocean: ['水冰', '有机物', '稀土', '盐类'],
            jungle: ['有机物', '稀有金属', '水冰', '生物材料'],
            ice: ['水冰', '甲烷', '氨', '稀有气体'],
            volcanic: ['铁矿', '稀有金属', '宝石', '硫磺'],
            gas: ['氢', '氦', '甲烷', '稀有气体']
        };
        
        const resources = resourceTypes[type] || resourceTypes.barren;
        planet.resources = {};
        
        resources.forEach(res => {
            planet.resources[res] = {
                amount: this.random() * 10000 + 1000,
                maxAmount: this.random() * 100000 + 10000,
                regeneration: this.random() * 0.1
            };
        });
    }

    generateMoons(planet) {
        const numMoons = this.randomInt(1, 4);
        
        for (let i = 0; i < numMoons; i++) {
            const moon = new CelestialBody(0, 0, 10 + this.random() * 40, 8 + this.random() * 8, 'moon');
            moon.name = `${planet.name}-${i + 1}`;
            moon.color = '#aaa';
            moon.setOrbit(planet, planet.radius * (2 + i * 1.5), 0.001 + this.random() * 0.001);
            moon.resources = {
                '水冰': { amount: this.random() * 500, maxAmount: 1000, regeneration: 0.01 },
                '铁矿': { amount: this.random() * 200, maxAmount: 500, regeneration: 0.005 }
            };
            planet.satellites.push(moon);
        }
    }

    generateAsteroidBelt(system, star) {
        if (this.random() > 0.4) return;
        
        const beltRadius = this.random() * 300 + 400;
        const numAsteroids = this.randomInt(20, 50);
        
        for (let i = 0; i < numAsteroids; i++) {
            const angle = this.random() * Math.PI * 2;
            const radius = beltRadius + this.random() * 100 - 50;
            const size = 3 + this.random() * 10;
            
            const asteroid = new CelestialBody(0, 0, size * 2, size, 'asteroid');
            asteroid.name = `小行星-${system.planets.length + i}`;
            asteroid.color = '#8b7355';
            asteroid.setOrbit(star, radius * 3, 0.00005 + this.random() * 0.00005);
            asteroid.resources = {
                '铁矿': { amount: this.random() * 100, maxAmount: 500, regeneration: 0 },
                '稀有金属': { amount: this.random() * 20, maxAmount: 100, regeneration: 0 }
            };
            
            system.addAsteroid(asteroid);
        }
    }

    generateCivilization(planet) {
        const types = ['部落文明', '封建文明', '工业文明', '信息文明', '太空文明'];
        const typeIndex = Math.floor(this.random() * this.random() * types.length);
        
        return {
            type: types[typeIndex],
            level: typeIndex + 1,
            population: Math.floor(this.random() * 1e9),
            technology: this.random() * 100,
            culture: this.generateCulture(),
            hostility: this.random(),
            tradeValue: this.random() * 100
        };
    }

    generateCulture() {
        const traits = ['和平主义', '军国主义', '重商主义', '神秘主义', '科技至上', '自然崇拜'];
        const numTraits = this.randomInt(1, 3);
        const selectedTraits = [];
        
        for (let i = 0; i < numTraits; i++) {
            const trait = Utils.randomChoice(traits);
            if (!selectedTraits.includes(trait)) {
                selectedTraits.push(trait);
            }
        }
        
        return selectedTraits;
    }

    generateStarName() {
        const name = Utils.randomChoice(STAR_NAMES);
        const suffix = this.randomInt(1, 999);
        return `${name}-${suffix}`;
    }

    generatePlanetName(index) {
        const prefix = Utils.randomChoice(PLANET_PREFIXES);
        const suffix = Utils.randomChoice(PLANET_SUFFIXES);
        return `${prefix}${suffix}-${index}`;
    }

    randomInt(min, max) {
        return Math.floor(this.random() * (max - min + 1)) + min;
    }

    generateSpectralType() {
        const roll = this.random();
        if (roll < 0.00003) return 'O';
        if (roll < 0.0013) return 'B';
        if (roll < 0.006) return 'A';
        if (roll < 0.03) return 'F';
        if (roll < 0.076) return 'G';
        if (roll < 0.121) return 'K';
        return 'M';
    }
}

export class Galaxy {
    constructor(name) {
        this.name = name;
        this.starSystems = [];
        this.factions = [];
        this.wormholes = [];
    }

    addStarSystem(system) {
        this.starSystems.push(system);
        return system;
    }

    removeStarSystem(system) {
        const index = this.starSystems.indexOf(system);
        if (index > -1) {
            this.starSystems.splice(index, 1);
        }
    }

    findNearestSystem(position) {
        let nearest = null;
        let minDist = Infinity;
        
        for (const system of this.starSystems) {
            const dist = system.position.distanceTo(position);
            if (dist < minDist) {
                minDist = dist;
                nearest = system;
            }
        }
        
        return nearest;
    }

    getSystemsInRange(position, range) {
        return this.starSystems.filter(system => 
            system.position.distanceTo(position) <= range
        );
    }

    update(deltaTime) {
        for (const system of this.starSystems) {
            system.update(deltaTime);
        }
    }
}

export class StarSystem {
    constructor(star) {
        this.id = Utils.uuid();
        this.star = star;
        this.planets = [];
        this.asteroids = [];
        this.stations = [];
        this.position = new Vector2();
        this.name = star ? star.name : '未知星系';
        this.controllingFaction = null;
        this.resources = {};
    }

    addPlanet(planet) {
        this.planets.push(planet);
        return planet;
    }

    addAsteroid(asteroid) {
        this.asteroids.push(asteroid);
        return asteroid;
    }

    addStation(station) {
        this.stations.push(station);
        return station;
    }

    getCelestialBodies() {
        const bodies = [this.star];
        bodies.push(...this.planets);
        bodies.push(...this.asteroids);
        
        for (const planet of this.planets) {
            bodies.push(...planet.satellites);
        }
        
        return bodies;
    }

    findNearestPlanet(position) {
        let nearest = null;
        let minDist = Infinity;
        
        for (const planet of this.planets) {
            const dist = planet.position.distanceTo(position);
            if (dist < minDist) {
                minDist = dist;
                nearest = planet;
            }
        }
        
        return nearest;
    }

    update(deltaTime) {
        for (const planet of this.planets) {
            planet.updateOrbitPosition(deltaTime);
            for (const moon of planet.satellites) {
                moon.updateOrbitPosition(deltaTime);
            }
        }
        
        for (const asteroid of this.asteroids) {
            asteroid.updateOrbitPosition(deltaTime);
        }
    }

    getTotalResources() {
        const total = {};
        
        for (const planet of this.planets) {
            for (const [name, data] of Object.entries(planet.resources)) {
                if (!total[name]) total[name] = 0;
                total[name] += data.amount;
            }
        }
        
        for (const asteroid of this.asteroids) {
            for (const [name, data] of Object.entries(asteroid.resources)) {
                if (!total[name]) total[name] = 0;
                total[name] += data.amount;
            }
        }
        
        return total;
    }
}

export class SpaceStation {
    constructor(x, y, name, faction = null) {
        this.id = Utils.uuid();
        this.position = new Vector2(x, y);
        this.name = name;
        this.faction = faction;
        this.type = 'trade';
        this.services = ['repair', 'trade', 'refuel'];
        this.inventory = {};
        this.prices = {};
        this.dockRadius = 50;
    }

    canDock(ship) {
        const distance = ship.position.distanceTo(this.position);
        return distance < this.dockRadius && ship.getSpeed() < 20;
    }

    updatePrices() {
        for (const [item, data] of Object.entries(this.inventory)) {
            const basePrice = data.basePrice || 100;
            const supply = data.amount;
            const demand = data.demand || 50;
            this.prices[item] = basePrice * (demand / Math.max(supply, 10));
        }
    }

    buyItem(ship, itemName, amount) {
        if (!this.inventory[itemName]) return false;
        if (this.inventory[itemName].amount < amount) return false;
        
        const price = this.prices[itemName] * amount;
        if (ship.credits < price) return false;
        
        ship.credits -= price;
        this.inventory[itemName].amount -= amount;
        ship.addCargo(itemName, amount);
        
        return true;
    }

    sellItem(ship, itemName, amount) {
        if (!ship.cargo[itemName] || ship.cargo[itemName] < amount) return false;
        
        const price = this.prices[itemName] * amount * 0.8;
        ship.credits += price;
        ship.removeCargo(itemName, amount);
        
        if (!this.inventory[itemName]) {
            this.inventory[itemName] = { amount: 0, basePrice: 100 };
        }
        this.inventory[itemName].amount += amount;
        
        return true;
    }
}
