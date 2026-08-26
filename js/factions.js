import { Utils } from './utils.js';

export const FACTION_TEMPLATES = [
    {
        name: '银河联邦',
        ideology: '民主',
        color: '#00aaff',
        traits: ['自由贸易', '科技进步', '人权保护'],
        hostility: 0.2,
        expansionRate: 0.3
    },
    {
        name: '星际帝国',
        ideology: '专制',
        color: '#ff4444',
        traits: ['军事优先', '领土扩张', '中央集权'],
        hostility: 0.8,
        expansionRate: 0.7
    },
    {
        name: '自由商会',
        ideology: '寡头',
        color: '#ffaa00',
        traits: ['重商主义', '利润至上', '间谍网络'],
        hostility: 0.4,
        expansionRate: 0.5
    },
    {
        name: '科技联盟',
        ideology: '技术统治',
        color: '#aa00ff',
        traits: ['科技至上', 'AI辅助', '知识共享'],
        hostility: 0.3,
        expansionRate: 0.4
    },
    {
        name: '星际教会',
        ideology: '神权',
        color: '#ffffff',
        traits: ['神秘主义', '精神净化', '宗教扩张'],
        hostility: 0.6,
        expansionRate: 0.4
    },
    {
        name: '部落联盟',
        ideology: '部落制',
        color: '#44aa44',
        traits: ['荣誉至上', '部落忠诚', '战士传统'],
        hostility: 0.7,
        expansionRate: 0.6
    }
];

export const DIPLOMACY_STATES = {
    ALLY: { name: '同盟', value: 1, color: '#00ff00' },
    FRIENDLY: { name: '友好', value: 0.5, color: '#88ff88' },
    NEUTRAL: { name: '中立', value: 0, color: '#aaaaaa' },
    HOSTILE: { name: '敌对', value: -0.5, color: '#ff8888' },
    WAR: { name: '战争', value: -1, color: '#ff0000' }
};

export const EVENT_TYPES = [
    { type: 'war_declaration', weight: 10, minRelation: -0.7 },
    { type: 'peace_treaty', weight: 8, minRelation: -0.3 },
    { type: 'trade_agreement', weight: 15, minRelation: 0.2 },
    { type: 'alliance', weight: 5, minRelation: 0.6 },
    { type: 'border_dispute', weight: 12, minRelation: -0.2 },
    { type: 'technology_share', weight: 8, minRelation: 0.4 },
    { type: 'embargo', weight: 10, minRelation: -0.4 }
];

export class Faction {
    constructor(template) {
        this.id = Utils.uuid();
        this.name = template.name;
        this.ideology = template.ideology;
        this.color = template.color;
        this.traits = [...template.traits];
        this.hostilityBase = template.hostility;
        this.expansionRate = template.expansionRate;
        
        this.territory = [];
        this.militaryPower = 100;
        this.economicPower = 100;
        this.technologyLevel = 1;
        this.population = 1e9;
        this.credits = 100000;
        
        this.relations = {};
        this.diplomaticDeals = [];
        
        this.research = {
            weapons: 0,
            shields: 0,
            engines: 0,
            economy: 0
        };
        
        this.events = [];
        this.playerReputation = 0;
    }

    initRelations(allFactions) {
        for (const faction of allFactions) {
            if (faction.id !== this.id) {
                this.relations[faction.id] = {
                    value: Utils.random(-0.5, 0.5),
                    state: 'NEUTRAL',
                    tradeVolume: 0,
                    borderTension: 0
                };
            }
        }
    }

    getRelationState(factionId) {
        const relation = this.relations[factionId];
        if (!relation) return DIPLOMACY_STATES.NEUTRAL;
        
        if (relation.value >= 0.8) return DIPLOMACY_STATES.ALLY;
        if (relation.value >= 0.3) return DIPLOMACY_STATES.FRIENDLY;
        if (relation.value >= -0.3) return DIPLOMACY_STATES.NEUTRAL;
        if (relation.value >= -0.8) return DIPLOMACY_STATES.HOSTILE;
        return DIPLOMACY_STATES.WAR;
    }

    modifyRelation(factionId, amount) {
        if (!this.relations[factionId]) {
            this.relations[factionId] = { value: 0, state: 'NEUTRAL', tradeVolume: 0, borderTension: 0 };
        }
        this.relations[factionId].value = Utils.clamp(
            this.relations[factionId].value + amount,
            -1, 1
        );
    }

    getEffectiveHostility() {
        let hostility = this.hostilityBase;
        if (this.traits.includes('军事优先')) hostility += 0.2;
        if (this.traits.includes('和平主义')) hostility -= 0.3;
        return Utils.clamp(hostility, 0, 1);
    }

    getTotalPower() {
        return this.militaryPower * 0.4 + this.economicPower * 0.3 + 
               this.technologyLevel * 30 * 0.3;
    }

    canAttack(faction) {
        const relation = this.getRelationState(faction.id);
        if (relation.value <= -0.8) return true;
        
        const powerRatio = this.getTotalPower() / faction.getTotalPower();
        const hostility = this.getEffectiveHostility();
        
        return powerRatio > 1.2 && hostility > 0.6 && Math.random() < 0.1;
    }

    canTradeWith(faction) {
        const relation = this.getRelationState(faction.id);
        return relation.value >= -0.2;
    }

    addTerritory(systemId) {
        if (!this.territory.includes(systemId)) {
            this.territory.push(systemId);
            this.militaryPower += 10;
            this.economicPower += 15;
            this.population += 1e8;
        }
    }

    removeTerritory(systemId) {
        const index = this.territory.indexOf(systemId);
        if (index > -1) {
            this.territory.splice(index, 1);
            this.militaryPower = Math.max(10, this.militaryPower - 10);
            this.economicPower = Math.max(10, this.economicPower - 15);
            this.population = Math.max(1e8, this.population - 1e8);
        }
    }

    researchTech(field, amount) {
        if (this.research[field] !== undefined) {
            this.research[field] += amount;
            this.technologyLevel = Object.values(this.research).reduce((a, b) => a + b, 0) / 40;
        }
    }

    modifyPlayerReputation(amount) {
        this.playerReputation = Utils.clamp(this.playerReputation + amount, -100, 100);
    }

    getPlayerStanding() {
        if (this.playerReputation >= 75) return { name: '英雄', color: '#ffff00' };
        if (this.playerReputation >= 50) return { name: '盟友', color: '#00ff00' };
        if (this.playerReputation >= 25) return { name: '友好', color: '#88ff88' };
        if (this.playerReputation >= 0) return { name: '中立', color: '#aaaaaa' };
        if (this.playerReputation >= -25) return { name: '不受欢迎', color: '#ffaa88' };
        if (this.playerReputation >= -50) return { name: '敌对', color: '#ff4444' };
        return { name: '通缉', color: '#ff0000' };
    }
}

export class CivilizationEvolution {
    constructor(galaxy) {
        this.galaxy = galaxy;
        this.factions = [];
        this.wars = [];
        this.tradeAgreements = [];
        this.alliances = [];
        this.eventLog = [];
        this.tickCounter = 0;
        this.evolutionSpeed = 1;
    }

    initializeFactions(numFactions = 4) {
        const shuffled = [...FACTION_TEMPLATES].sort(() => Math.random() - 0.5);
        const selected = shuffled.slice(0, numFactions);
        
        for (const template of selected) {
            const faction = new Faction(template);
            this.factions.push(faction);
            this.assignStartingTerritory(faction);
        }
        
        for (const faction of this.factions) {
            faction.initRelations(this.factions);
        }
        
        this.distributeUnclaimedSystems();
    }

    assignStartingTerritory(faction) {
        const unclaimed = this.galaxy.starSystems.filter(s => !s.controllingFaction);
        if (unclaimed.length > 0) {
            const system = Utils.randomChoice(unclaimed);
            faction.addTerritory(system.id);
            system.controllingFaction = faction.id;
            
            const nearby = this.galaxy.getSystemsInRange(system.position, 1500);
            for (const nearSystem of nearby.slice(0, 2)) {
                if (!nearSystem.controllingFaction) {
                    faction.addTerritory(nearSystem.id);
                    nearSystem.controllingFaction = faction.id;
                }
            }
        }
    }

    distributeUnclaimedSystems() {
        const unclaimed = this.galaxy.starSystems.filter(s => !s.controllingFaction);
        for (const system of unclaimed) {
            if (Math.random() < 0.3) {
                const nearest = this.findNearestFaction(system);
                if (nearest) {
                    nearest.addTerritory(system.id);
                    system.controllingFaction = nearest.id;
                }
            }
        }
    }

    findNearestFaction(system) {
        let nearest = null;
        let minDist = Infinity;
        
        for (const faction of this.factions) {
            for (const territoryId of faction.territory) {
                const territory = this.galaxy.starSystems.find(s => s.id === territoryId);
                if (territory) {
                    const dist = system.position.distanceTo(territory.position);
                    if (dist < minDist) {
                        minDist = dist;
                        nearest = faction;
                    }
                }
            }
        }
        
        return nearest;
    }

    update(deltaTime) {
        this.tickCounter += deltaTime;
        
        if (this.tickCounter >= 10 / this.evolutionSpeed) {
            this.tickCounter = 0;
            this.evolve();
        }
    }

    evolve() {
        this.updateFactionPowers();
        this.processDiplomacy();
        this.processWars();
        this.processTrade();
        this.processExpansion();
        this.generateEvents();
    }

    updateFactionPowers() {
        for (const faction of this.factions) {
            const territoryBonus = faction.territory.length * 2;
            const techBonus = faction.technologyLevel * 5;
            
            faction.militaryPower += territoryBonus * 0.5 + techBonus * 0.3;
            faction.economicPower += territoryBonus * 0.7 + techBonus * 0.2;
            faction.credits += faction.economicPower * 10;
            
            const researchField = Utils.randomChoice(['weapons', 'shields', 'engines', 'economy']);
            faction.researchTech(researchField, faction.economicPower / 100);
        }
    }

    processDiplomacy() {
        for (let i = 0; i < this.factions.length; i++) {
            for (let j = i + 1; j < this.factions.length; j++) {
                const f1 = this.factions[i];
                const f2 = this.factions[j];
                
                this.updateDiplomaticRelations(f1, f2);
            }
        }
    }

    updateDiplomaticRelations(f1, f2) {
        const areAtWar = this.areAtWar(f1, f2);
        const shareBorder = this.shareBorder(f1, f2);
        
        let relationChange = 0;
        
        if (areAtWar) {
            relationChange -= 0.05;
        } else if (shareBorder) {
            const powerDiff = Math.abs(f1.getTotalPower() - f2.getTotalPower());
            if (powerDiff > f1.getTotalPower() * 0.5) {
                relationChange -= 0.02;
            }
        }
        
        if (this.haveTradeAgreement(f1, f2)) {
            relationChange += 0.01;
        }
        
        if (this.areAllied(f1, f2)) {
            relationChange += 0.02;
        }
        
        if (f1.ideology === f2.ideology) {
            relationChange += 0.005;
        } else {
            relationChange -= 0.005;
        }
        
        f1.modifyRelation(f2.id, relationChange);
        f2.modifyRelation(f1.id, relationChange);
    }

    processWars() {
        for (const faction of this.factions) {
            for (const other of this.factions) {
                if (faction.id !== other.id && faction.canAttack(other)) {
                    if (!this.areAtWar(faction, other)) {
                        this.declareWar(faction, other);
                    }
                }
            }
        }
        
        for (const war of [...this.wars]) {
            this.processWar(war);
        }
    }

    processWar(war) {
        const attacker = this.factions.find(f => f.id === war.attackerId);
        const defender = this.factions.find(f => f.id === war.defenderId);
        
        if (!attacker || !defender) {
            this.endWar(war, 'draw');
            return;
        }
        
        const attackerPower = attacker.getTotalPower() * (0.8 + Math.random() * 0.4);
        const defenderPower = defender.getTotalPower() * (0.8 + Math.random() * 0.4);
        
        if (attackerPower > defenderPower * 1.3) {
            // Decisive attacker victory: may seize territory (handled inside).
            this.warAdvantage(attacker, defender, war);
        } else if (defenderPower > attackerPower * 1.3) {
            this.warAdvantage(defender, attacker, war);
        } else if (attackerPower > defenderPower) {
            // Close battle still has a winner: nudge momentum toward the side
            // that actually prevailed so evenly-matched wars aren't stuck at 0.
            this.recordBattleWinner(attacker, war);
        } else if (defenderPower > attackerPower) {
            this.recordBattleWinner(defender, war);
        }
        
        war.battles++;
        
        if (war.battles >= 10 || Math.random() < 0.05) {
            this.tryEndWar(war, attacker, defender);
        }
    }

    recordBattleWinner(winner, war) {
        const attackerWon = winner.id === war.attackerId;
        war.warMomentum = (war.warMomentum || 0) + (attackerWon ? 1 : -1);
    }

    warAdvantage(winner, loser, war) {
        const targetSystems = loser.territory.filter(id => {
            const system = this.galaxy.starSystems.find(s => s.id === id);
            return system && winner.territory.some(wId => {
                const wSystem = this.galaxy.starSystems.find(s => s.id === wId);
                return wSystem && system.position.distanceTo(wSystem.position) < 2000;
            });
        });
        
        if (targetSystems.length > 0 && Math.random() < 0.3) {
            const conqueredId = Utils.randomChoice(targetSystems);
            loser.removeTerritory(conqueredId);
            winner.addTerritory(conqueredId);
            
            const system = this.galaxy.starSystems.find(s => s.id === conqueredId);
            if (system) {
                system.controllingFaction = winner.id;
                this.logEvent(`${winner.name} 征服了 ${system.name}`, 'war');
            }
        }
        
        // Momentum reflects who actually won the battle: it rises toward the
        // attacker when the attacker prevails and falls toward the defender when
        // the defender prevails, so repeated defensive wins can decide the war.
        this.recordBattleWinner(winner, war);
    }

    tryEndWar(war, attacker, defender) {
        const momentum = war.warMomentum || 0;
        
        if (momentum >= 5) {
            this.endWar(war, 'attacker');
        } else if (momentum <= -5) {
            this.endWar(war, 'defender');
        } else if (war.battles >= 15) {
            // A prolonged war is settled by whoever currently holds the advantage,
            // guaranteeing every war eventually resolves as attacker/defender/draw.
            if (momentum > 1) {
                this.endWar(war, 'attacker');
            } else if (momentum < -1) {
                this.endWar(war, 'defender');
            } else {
                this.endWar(war, 'draw');
            }
        } else if (Math.abs(momentum) < 2 && war.battles > 12) {
            this.endWar(war, 'draw');
        }
    }

    declareWar(attacker, defender) {
        this.wars.push({
            id: Utils.uuid(),
            attackerId: attacker.id,
            defenderId: defender.id,
            startDate: Date.now(),
            battles: 0,
            warMomentum: 0
        });
        
        attacker.modifyRelation(defender.id, -0.5);
        defender.modifyRelation(attacker.id, -0.5);
        
        this.logEvent(`${attacker.name} 向 ${defender.name} 宣战！`, 'war');
        
        for (const faction of this.factions) {
            if (faction.id !== attacker.id && faction.id !== defender.id) {
                if (this.areAllied(faction, attacker)) {
                    this.logEvent(`${faction.name} 加入 ${attacker.name} 一方`, 'war');
                } else if (this.areAllied(faction, defender)) {
                    this.logEvent(`${faction.name} 加入 ${defender.name} 一方`, 'war');
                }
            }
        }
    }

    endWar(war, result) {
        const index = this.wars.indexOf(war);
        if (index > -1) {
            this.wars.splice(index, 1);
        }
        
        const attacker = this.factions.find(f => f.id === war.attackerId);
        const defender = this.factions.find(f => f.id === war.defenderId);
        
        if (attacker && defender) {
            if (result === 'attacker') {
                attacker.modifyRelation(defender.id, -0.2);
                defender.modifyRelation(attacker.id, -0.2);
                this.logEvent(`${attacker.name} 赢得了对 ${defender.name} 的战争`, 'peace');
            } else if (result === 'defender') {
                attacker.modifyRelation(defender.id, -0.2);
                defender.modifyRelation(attacker.id, -0.2);
                this.logEvent(`${defender.name} 成功抵御了 ${attacker.name} 的入侵`, 'peace');
            } else {
                attacker.modifyRelation(defender.id, 0.1);
                defender.modifyRelation(attacker.id, 0.1);
                this.logEvent(`${attacker.name} 与 ${defender.name} 签署和平条约`, 'peace');
            }
        }
    }

    areAtWar(f1, f2) {
        return this.wars.some(w => 
            (w.attackerId === f1.id && w.defenderId === f2.id) ||
            (w.attackerId === f2.id && w.defenderId === f1.id)
        );
    }

    shareBorder(f1, f2) {
        for (const t1 of f1.territory) {
            const s1 = this.galaxy.starSystems.find(s => s.id === t1);
            if (!s1) continue;
            
            for (const t2 of f2.territory) {
                const s2 = this.galaxy.starSystems.find(s => s.id === t2);
                if (s2 && s1.position.distanceTo(s2.position) < 1500) {
                    return true;
                }
            }
        }
        return false;
    }

    processTrade() {
        for (let i = 0; i < this.factions.length; i++) {
            for (let j = i + 1; j < this.factions.length; j++) {
                const f1 = this.factions[i];
                const f2 = this.factions[j];
                
                if (f1.canTradeWith(f2) && f2.canTradeWith(f1)) {
                    const tradeValue = Math.min(f1.economicPower, f2.economicPower) * 0.01;
                    f1.credits += tradeValue;
                    f2.credits += tradeValue;
                    
                    if (f1.relations[f2.id]) {
                        f1.relations[f2.id].tradeVolume += tradeValue;
                    }
                }
            }
        }
    }

    processExpansion() {
        for (const faction of this.factions) {
            if (Math.random() < faction.expansionRate * 0.1) {
                this.expandFaction(faction);
            }
        }
    }

    expandFaction(faction) {
        const unclaimed = this.galaxy.starSystems.filter(s => !s.controllingFaction);
        
        let nearestUnclaimed = null;
        let minDist = Infinity;
        
        for (const system of unclaimed) {
            for (const territoryId of faction.territory) {
                const territory = this.galaxy.starSystems.find(s => s.id === territoryId);
                if (territory) {
                    const dist = system.position.distanceTo(territory.position);
                    if (dist < 2000 && dist < minDist) {
                        minDist = dist;
                        nearestUnclaimed = system;
                    }
                }
            }
        }
        
        if (nearestUnclaimed) {
            faction.addTerritory(nearestUnclaimed.id);
            nearestUnclaimed.controllingFaction = faction.id;
            this.logEvent(`${faction.name} 殖民了 ${nearestUnclaimed.name}`, 'expansion');
        }
    }

    generateEvents() {
        if (Math.random() > 0.1) return;
        
        for (const faction of this.factions) {
            for (const other of this.factions) {
                if (faction.id === other.id) continue;
                
                const relation = faction.relations[other.id];
                if (!relation) continue;
                
                const possibleEvents = EVENT_TYPES.filter(e => 
                    relation.value >= e.minRelation || relation.value <= -e.minRelation
                );
                
                if (possibleEvents.length > 0 && Math.random() < 0.05) {
                    const event = Utils.randomChoice(possibleEvents);
                    this.handleEvent(event.type, faction, other);
                }
            }
        }
    }

    handleEvent(eventType, faction1, faction2) {
        switch (eventType) {
            case 'trade_agreement':
                if (!this.haveTradeAgreement(faction1, faction2) && !this.areAtWar(faction1, faction2)) {
                    this.tradeAgreements.push({ f1: faction1.id, f2: faction2.id });
                    faction1.modifyRelation(faction2.id, 0.2);
                    faction2.modifyRelation(faction1.id, 0.2);
                    this.logEvent(`${faction1.name} 与 ${faction2.name} 签署贸易协定`, 'diplomacy');
                }
                break;
            case 'alliance':
                if (!this.areAllied(faction1, faction2) && !this.areAtWar(faction1, faction2)) {
                    this.alliances.push({ f1: faction1.id, f2: faction2.id });
                    faction1.modifyRelation(faction2.id, 0.3);
                    faction2.modifyRelation(faction1.id, 0.3);
                    this.logEvent(`${faction1.name} 与 ${faction2.name} 结为同盟`, 'diplomacy');
                }
                break;
            case 'border_dispute':
                faction1.modifyRelation(faction2.id, -0.1);
                faction2.modifyRelation(faction1.id, -0.1);
                this.logEvent(`${faction1.name} 与 ${faction2.name} 发生边境争端`, 'tension');
                break;
            case 'embargo':
                faction1.modifyRelation(faction2.id, -0.15);
                faction2.modifyRelation(faction1.id, -0.15);
                this.logEvent(`${faction1.name} 对 ${faction2.name} 实施贸易禁运`, 'economy');
                break;
        }
    }

    haveTradeAgreement(f1, f2) {
        return this.tradeAgreements.some(a => 
            (a.f1 === f1.id && a.f2 === f2.id) ||
            (a.f1 === f2.id && a.f2 === f1.id)
        );
    }

    areAllied(f1, f2) {
        return this.alliances.some(a => 
            (a.f1 === f1.id && a.f2 === f2.id) ||
            (a.f1 === f2.id && a.f2 === f1.id)
        );
    }

    playerActionImpact(faction, actionType, magnitude = 1) {
        const impacts = {
            kill_ships: { rep: -10 * magnitude, relation: -0.05 * magnitude },
            complete_mission: { rep: 5 * magnitude, relation: 0.02 * magnitude },
            trade: { rep: 2 * magnitude, relation: 0.01 * magnitude },
            donate_credits: { rep: 1 * magnitude, relation: 0.005 * magnitude },
            attack_enemy: { rep: 15 * magnitude, relation: 0.08 * magnitude },
            attack_ally: { rep: -20 * magnitude, relation: -0.1 * magnitude }
        };
        
        const impact = impacts[actionType];
        if (impact) {
            faction.modifyPlayerReputation(impact.rep);
            
            for (const other of this.factions) {
                if (other.id !== faction.id) {
                    if (this.areAllied(faction, other)) {
                        other.modifyPlayerReputation(impact.rep * 0.5);
                    } else if (this.areAtWar(faction, other)) {
                        other.modifyPlayerReputation(-impact.rep * 0.5);
                    }
                }
            }
        }
    }

    // Applies the consequences of one AI ship being destroyed by another
    // faction's ship: the killer faction gains momentum against the victim in
    // any active war (or the victim's relation toward the killer worsens), and
    // the victim faction is militarily weakened. Called once per AI-on-AI kill.
    factionKillImpact(killerFaction, victimFaction) {
        if (!killerFaction || !victimFaction || killerFaction.id === victimFaction.id) return;

        killerFaction.modifyRelation(victimFaction.id, -0.03);
        victimFaction.modifyRelation(killerFaction.id, -0.03);

        const war = this.wars.find(w =>
            (w.attackerId === killerFaction.id && w.defenderId === victimFaction.id) ||
            (w.attackerId === victimFaction.id && w.defenderId === killerFaction.id)
        );
        if (war) {
            this.recordBattleWinner(killerFaction, war);
        }
    }

    logEvent(message, type) {
        this.eventLog.unshift({
            id: Utils.uuid(),
            message,
            type,
            timestamp: Date.now()
        });
        
        if (this.eventLog.length > 100) {
            this.eventLog.pop();
        }
    }

    getFactionById(id) {
        return this.factions.find(f => f.id === id);
    }

    getRecentEvents(count = 10) {
        return this.eventLog.slice(0, count);
    }
}
