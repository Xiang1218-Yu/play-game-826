import { Utils } from './utils.js';

export const RESOURCE_PRICES = {
    '铁矿': { base: 10, volatility: 0.3 },
    '铜矿': { base: 15, volatility: 0.35 },
    '钛矿': { base: 35, volatility: 0.4 },
    '硅石': { base: 8, volatility: 0.25 },
    '金矿': { base: 100, volatility: 0.5 },
    '稀土': { base: 60, volatility: 0.45 },
    '水冰': { base: 5, volatility: 0.2 },
    '有机物': { base: 20, volatility: 0.35 },
    '盐类': { base: 8, volatility: 0.2 },
    '稀有金属': { base: 80, volatility: 0.5 },
    '生物材料': { base: 50, volatility: 0.4 },
    '甲烷': { base: 12, volatility: 0.3 },
    '氨': { base: 18, volatility: 0.35 },
    '稀有气体': { base: 40, volatility: 0.4 },
    '氢': { base: 3, volatility: 0.15 },
    '氦': { base: 25, volatility: 0.35 },
    '宝石': { base: 150, volatility: 0.6 },
    '硫磺': { base: 6, volatility: 0.2 }
};

export const BUILDING_TYPES = {
    mining_station: {
        name: '采矿站',
        description: '自动采集附近资源',
        cost: { credits: 5000, '铁矿': 100, '钛矿': 50 },
        buildTime: 60,
        effect: { miningRate: 2 }
    },
    refinery: {
        name: '精炼厂',
        description: '提升资源价值',
        cost: { credits: 8000, '铁矿': 150, '硅石': 100 },
        buildTime: 90,
        effect: { resourceValue: 1.2 }
    },
    shipyard: {
        name: '船坞',
        description: '建造和维修飞船',
        cost: { credits: 15000, '钛矿': 200, '稀有金属': 50 },
        buildTime: 120,
        effect: { shipRepair: true }
    },
    trading_post: {
        name: '贸易站',
        description: '降低交易手续费',
        cost: { credits: 10000, '硅石': 100, '有机物': 50 },
        buildTime: 80,
        effect: { tradeFeeReduction: 0.2 }
    },
    defense_platform: {
        name: '防御平台',
        description: '保护基地免受攻击',
        cost: { credits: 12000, '钛矿': 150, '稀有金属': 80 },
        buildTime: 100,
        effect: { defense: 100 }
    },
    research_lab: {
        name: '研究实验室',
        description: '解锁新技术',
        cost: { credits: 20000, '硅石': 200, '稀有金属': 100 },
        buildTime: 150,
        effect: { researchRate: 1.5 }
    },
    fuel_refinery: {
        name: '燃料精炼厂',
        description: '生产飞船燃料',
        cost: { credits: 6000, '铁矿': 80, '甲烷': 100 },
        buildTime: 70,
        effect: { fuelProduction: 5 }
    },
    warehouse: {
        name: '仓库',
        description: '增加存储容量',
        cost: { credits: 3000, '铁矿': 100 },
        buildTime: 40,
        effect: { storageBonus: 500 }
    }
};

export class EconomicSystem {
    constructor() {
        this.marketPrices = {};
        this.priceHistory = {};
        this.tradeRoutes = [];
        this.supplyDemand = new Map();
        this.initMarket();
    }

    reset() {
        this.tradeRoutes = [];
        this.initMarket();
    }

    initMarket() {
        for (const [resource, data] of Object.entries(RESOURCE_PRICES)) {
            this.marketPrices[resource] = data.base;
            this.priceHistory[resource] = [data.base];
            this.supplyDemand.set(resource, { supply: 100, demand: 100 });
        }
    }

    update(deltaTime) {
        this.updatePrices(deltaTime);
        this.updateTradeRoutes(deltaTime);
    }

    updatePrices(deltaTime) {
        for (const [resource, baseData] of Object.entries(RESOURCE_PRICES)) {
            const sd = this.supplyDemand.get(resource);
            if (!sd) continue;
            
            const basePrice = baseData.base;
            const volatility = baseData.volatility;
            
            const supplyDemandRatio = sd.demand / Math.max(sd.supply, 1);
            const trend = (supplyDemandRatio - 1) * 0.1;
            const randomChange = (Math.random() - 0.5) * volatility * 0.1;
            
            let newPrice = this.marketPrices[resource] * (1 + trend + randomChange);
            newPrice = Utils.clamp(newPrice, basePrice * 0.3, basePrice * 3);
            
            this.marketPrices[resource] = newPrice;
            this.priceHistory[resource].push(newPrice);
            
            if (this.priceHistory[resource].length > 100) {
                this.priceHistory[resource].shift();
            }
            
            sd.supply = Utils.lerp(sd.supply, 100, 0.01);
            sd.demand = Utils.lerp(sd.demand, 100, 0.01);
        }
    }

    updateTradeRoutes(deltaTime) {
        for (const route of this.tradeRoutes) {
            route.progress += deltaTime;
            if (route.progress >= route.travelTime) {
                this.completeTradeRoute(route);
            }
        }
    }

    completeTradeRoute(route) {
        const index = this.tradeRoutes.indexOf(route);
        if (index > -1) {
            this.tradeRoutes.splice(index, 1);
        }
        
        this.simulateTradeImpact(route);
    }

    simulateTradeImpact(route) {
        for (const [resource, amount] of Object.entries(route.cargo)) {
            const sd = this.supplyDemand.get(resource);
            if (sd) {
                sd.supply += amount * 0.1;
            }
        }
    }

    getBuyPrice(resource, station = null) {
        let price = this.marketPrices[resource] || 10;
        if (station) {
            price *= 1.1;
        }
        return price;
    }

    getSellPrice(resource, station = null) {
        let price = this.marketPrices[resource] || 10;
        if (station) {
            price *= 0.85;
        }
        return price;
    }

    buyResource(ship, resource, amount) {
        const price = this.getBuyPrice(resource) * amount;
        if (ship.credits < price) return false;
        if (ship.getCargoUsed() + amount > ship.maxCargo) return false;
        
        ship.credits -= price;
        ship.addCargo(resource, amount);
        
        const sd = this.supplyDemand.get(resource);
        if (sd) sd.demand += amount * 0.1;
        
        return true;
    }

    sellResource(ship, resource, amount) {
        if (!ship.cargo[resource] || ship.cargo[resource] < amount) return false;
        
        const price = this.getSellPrice(resource) * amount;
        ship.credits += price;
        ship.removeCargo(resource, amount);
        
        const sd = this.supplyDemand.get(resource);
        if (sd) sd.supply += amount * 0.1;
        
        return true;
    }

    createTradeRoute(fromStation, toStation, cargo) {
        const distance = fromStation.position.distanceTo(toStation.position);
        const travelTime = distance / 100;
        
        this.tradeRoutes.push({
            id: Utils.uuid(),
            from: fromStation,
            to: toStation,
            cargo: { ...cargo },
            progress: 0,
            travelTime
        });
    }

    getPriceTrend(resource) {
        const history = this.priceHistory[resource];
        if (!history || history.length < 2) return 0;
        
        const recent = history.slice(-10);
        const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
        return (history[history.length - 1] - avg) / avg;
    }
}

export class BaseBuildingSystem {
    constructor() {
        this.bases = [];
        this.constructionQueue = [];
    }

    reset() {
        this.bases = [];
        this.constructionQueue = [];
    }

    createBase(owner, position, name) {
        const base = {
            id: Utils.uuid(),
            ownerId: owner.id,
            position: position.clone(),
            name,
            buildings: [],
            storage: {},
            maxStorage: 500,
            level: 1,
            defense: 50,
            isPlayerOwned: owner.isPlayer || false
        };
        
        this.bases.push(base);
        return base;
    }

    canBuild(base, buildingType) {
        const building = BUILDING_TYPES[buildingType];
        if (!building) return false;
        
        for (const [resource, amount] of Object.entries(building.cost)) {
            if (resource === 'credits') {
                if (this.getAvailableCredits(base) < amount) return false;
            } else {
                if ((base.storage[resource] || 0) < amount) return false;
            }
        }
        
        return true;
    }

    startConstruction(base, buildingType) {
        if (!this.canBuild(base, buildingType)) return false;
        
        const building = BUILDING_TYPES[buildingType];
        
        for (const [resource, amount] of Object.entries(building.cost)) {
            if (resource === 'credits') {
                base.ownerCredits = (base.ownerCredits || 0) - amount;
            } else {
                base.storage[resource] -= amount;
            }
        }
        
        this.constructionQueue.push({
            baseId: base.id,
            type: buildingType,
            progress: 0,
            totalTime: building.buildTime
        });
        
        return true;
    }

    update(deltaTime) {
        for (const construction of [...this.constructionQueue]) {
            construction.progress += deltaTime;
            
            if (construction.progress >= construction.totalTime) {
                this.completeConstruction(construction);
            }
        }
    }

    completeConstruction(construction) {
        const base = this.bases.find(b => b.id === construction.baseId);
        if (!base) return;
        
        const building = BUILDING_TYPES[construction.type];
        base.buildings.push({
            type: construction.type,
            level: 1,
            ...building
        });
        
        this.applyBuildingEffects(base, building);
        
        const index = this.constructionQueue.indexOf(construction);
        if (index > -1) {
            this.constructionQueue.splice(index, 1);
        }
    }

    applyBuildingEffects(base, building) {
        if (building.effect.storageBonus) {
            base.maxStorage += building.effect.storageBonus;
        }
        if (building.effect.defense) {
            base.defense += building.effect.defense;
        }
    }

    getAvailableCredits(base) {
        return base.ownerCredits || 0;
    }

    addResource(base, resource, amount) {
        const currentTotal = this.getStorageUsed(base);
        const canAdd = Math.min(amount, base.maxStorage - currentTotal);
        
        if (!base.storage[resource]) base.storage[resource] = 0;
        base.storage[resource] += canAdd;
        
        return canAdd;
    }

    removeResource(base, resource, amount) {
        if (!base.storage[resource]) return 0;
        
        const removed = Math.min(base.storage[resource], amount);
        base.storage[resource] -= removed;
        
        if (base.storage[resource] <= 0) {
            delete base.storage[resource];
        }
        
        return removed;
    }

    getStorageUsed(base) {
        return Object.values(base.storage).reduce((a, b) => a + b, 0);
    }

    getBaseProduction(base) {
        const production = {};
        
        for (const building of base.buildings) {
            if (building.effect.fuelProduction) {
                production['燃料'] = (production['燃料'] || 0) + building.effect.fuelProduction;
            }
        }
        
        return production;
    }

    getPlayerBases() {
        return this.bases.filter(b => b.isPlayerOwned);
    }
}

export class MissionSystem {
    constructor() {
        this.activeMissions = [];
        this.availableMissions = [];
        this.completedMissions = 0;
    }

    reset() {
        this.activeMissions = [];
        this.availableMissions = [];
        this.completedMissions = 0;
    }

    generateMission(faction, difficulty = 1) {
        const missionTypes = [
            { type: 'delivery', weight: 30 },
            { type: 'combat', weight: 25 },
            { type: 'mining', weight: 20 },
            { type: 'exploration', weight: 15 },
            { type: 'diplomacy', weight: 10 }
        ];
        
        const totalWeight = missionTypes.reduce((a, b) => a + b.weight, 0);
        let roll = Math.random() * totalWeight;
        let selectedType = 'delivery';
        
        for (const mt of missionTypes) {
            roll -= mt.weight;
            if (roll <= 0) {
                selectedType = mt.type;
                break;
            }
        }
        
        return this.createMission(selectedType, faction, difficulty);
    }

    createMission(type, faction, difficulty) {
        const mission = {
            id: Utils.uuid(),
            type,
            factionId: faction.id,
            difficulty,
            title: '',
            description: '',
            rewards: { credits: 0, reputation: 0 },
            objectives: [],
            progress: {},
            timeLimit: 0,
            isActive: false
        };
        
        switch (type) {
            case 'delivery':
                mission.title = '货物运输';
                mission.description = `将货物运送到指定目的地`;
                mission.rewards.credits = 1000 * difficulty;
                mission.rewards.reputation = 5;
                mission.objectives.push({ type: 'deliver', target: null, amount: 10 * difficulty });
                mission.timeLimit = 300 * difficulty;
                break;
                
            case 'combat':
                mission.title = '清剿海盗';
                mission.description = `消灭 ${difficulty * 3} 艘敌方飞船`;
                mission.rewards.credits = 2000 * difficulty;
                mission.rewards.reputation = 10;
                mission.objectives.push({ type: 'kill', target: 'enemy', amount: 3 * difficulty });
                mission.progress.killed = 0;
                break;
                
            case 'mining':
                mission.title = '资源采集';
                mission.description = `采集 ${50 * difficulty} 单位的指定资源`;
                mission.rewards.credits = 800 * difficulty;
                mission.rewards.reputation = 3;
                mission.objectives.push({ type: 'mine', resource: '铁矿', amount: 50 * difficulty });
                mission.progress.mined = 0;
                break;
                
            case 'exploration':
                mission.title = '星域探索';
                mission.description = `探索 ${difficulty} 个未知星系`;
                mission.rewards.credits = 1500 * difficulty;
                mission.rewards.reputation = 8;
                mission.objectives.push({ type: 'explore', amount: difficulty });
                mission.progress.explored = 0;
                break;
                
            case 'diplomacy':
                mission.title = '外交任务';
                mission.description = `与指定势力建立联系`;
                mission.rewards.credits = 3000 * difficulty;
                mission.rewards.reputation = 15;
                mission.objectives.push({ type: 'contact', target: null });
                mission.timeLimit = 600;
                break;
        }
        
        return mission;
    }

    acceptMission(mission, player) {
        mission.isActive = true;
        mission.acceptedTime = Date.now();
        this.activeMissions.push(mission);
        return true;
    }

    updateMissionProgress(mission, eventType, data) {
        if (!mission.isActive) return;
        
        const objective = mission.objectives.find(o => o.type === eventType);
        if (!objective) return;
        
        switch (eventType) {
            case 'kill':
                mission.progress.killed = (mission.progress.killed || 0) + 1;
                break;
            case 'mine':
                mission.progress.mined = (mission.progress.mined || 0) + (data.amount || 0);
                break;
            case 'explore':
                mission.progress.explored = (mission.progress.explored || 0) + 1;
                break;
        }
        
        if (this.isMissionComplete(mission)) {
            this.completeMission(mission);
        }
    }

    isMissionComplete(mission) {
        for (const objective of mission.objectives) {
            switch (objective.type) {
                case 'kill':
                    if ((mission.progress.killed || 0) < objective.amount) return false;
                    break;
                case 'mine':
                    if ((mission.progress.mined || 0) < objective.amount) return false;
                    break;
                case 'explore':
                    if ((mission.progress.explored || 0) < objective.amount) return false;
                    break;
                case 'deliver':
                case 'contact':
                    if (!mission.progress.completed) return false;
                    break;
            }
        }
        return true;
    }

    completeMission(mission) {
        mission.isActive = false;
        mission.completed = true;
        this.completedMissions++;
        
        const index = this.activeMissions.indexOf(mission);
        if (index > -1) {
            this.activeMissions.splice(index, 1);
        }
        
        return mission.rewards;
    }

    abandonMission(mission) {
        mission.isActive = false;
        const index = this.activeMissions.indexOf(mission);
        if (index > -1) {
            this.activeMissions.splice(index, 1);
        }
    }

    getAvailableMissionsForFaction(faction, count = 3) {
        const missions = [];
        for (let i = 0; i < count; i++) {
            missions.push(this.generateMission(faction, Utils.randomInt(1, 5)));
        }
        return missions;
    }
}
