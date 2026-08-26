import { Utils, Vector2 } from './utils.js';
import { PhysicsBody } from './physics.js';

export const MODULE_TYPES = {
    WEAPON: 'weapon',
    SHIELD: 'shield',
    ENGINE: 'engine',
    REACTOR: 'reactor',
    CARGO: 'cargo',
    HULL: 'hull',
    UTILITY: 'utility'
};

export const MODULES = {
    laser_cannon: {
        name: '激光炮',
        type: MODULE_TYPES.WEAPON,
        damage: 15,
        fireRate: 0.5,
        energyCost: 5,
        mass: 5,
        price: 1000,
        description: '标准激光武器，能量消耗低'
    },
    plasma_gun: {
        name: '等离子炮',
        type: MODULE_TYPES.WEAPON,
        damage: 35,
        fireRate: 0.3,
        energyCost: 15,
        mass: 12,
        price: 3000,
        description: '高伤害等离子武器'
    },
    railgun: {
        name: '轨道炮',
        type: MODULE_TYPES.WEAPON,
        damage: 80,
        fireRate: 0.1,
        energyCost: 40,
        mass: 25,
        price: 8000,
        description: '超高速动能武器'
    },
    missile_launcher: {
        name: '导弹发射器',
        type: MODULE_TYPES.WEAPON,
        damage: 50,
        fireRate: 0.2,
        energyCost: 10,
        mass: 15,
        price: 5000,
        description: '追踪式导弹系统'
    },
    basic_shield: {
        name: '基础护盾',
        type: MODULE_TYPES.SHIELD,
        shieldCapacity: 50,
        regenRate: 2,
        energyCost: 3,
        mass: 8,
        price: 1500,
        description: '基础能量护盾'
    },
    advanced_shield: {
        name: '强化护盾',
        type: MODULE_TYPES.SHIELD,
        shieldCapacity: 120,
        regenRate: 5,
        energyCost: 8,
        mass: 18,
        price: 4000,
        description: '大容量护盾系统'
    },
    shield_booster: {
        name: '护盾增幅器',
        type: MODULE_TYPES.SHIELD,
        shieldCapacity: 30,
        regenRate: 10,
        energyCost: 12,
        mass: 10,
        price: 3500,
        description: '快速恢复护盾'
    },
    basic_engine: {
        name: '基础引擎',
        type: MODULE_TYPES.ENGINE,
        maxSpeed: 150,
        acceleration: 20,
        fuelEfficiency: 1,
        mass: 10,
        price: 800,
        description: '标准推进系统'
    },
    ion_engine: {
        name: '离子引擎',
        type: MODULE_TYPES.ENGINE,
        maxSpeed: 250,
        acceleration: 35,
        fuelEfficiency: 1.5,
        mass: 15,
        price: 3500,
        description: '高效离子推进系统'
    },
    warp_drive: {
        name: '曲速引擎',
        type: MODULE_TYPES.ENGINE,
        maxSpeed: 500,
        acceleration: 50,
        fuelEfficiency: 0.5,
        mass: 30,
        price: 15000,
        description: '超光速推进系统'
    },
    basic_reactor: {
        name: '基础反应堆',
        type: MODULE_TYPES.REACTOR,
        energyOutput: 20,
        energyCapacity: 100,
        mass: 12,
        price: 1200,
        description: '标准能量发生器'
    },
    fusion_reactor: {
        name: '聚变反应堆',
        type: MODULE_TYPES.REACTOR,
        energyOutput: 50,
        energyCapacity: 250,
        mass: 25,
        price: 5000,
        description: '高效聚变能量系统'
    },
    antimatter_reactor: {
        name: '反物质反应堆',
        type: MODULE_TYPES.REACTOR,
        energyOutput: 100,
        energyCapacity: 500,
        mass: 35,
        price: 12000,
        description: '终极能量来源'
    },
    cargo_bay_small: {
        name: '小型货舱',
        type: MODULE_TYPES.CARGO,
        cargoCapacity: 50,
        mass: 5,
        price: 500,
        description: '增加50货舱容量'
    },
    cargo_bay_large: {
        name: '大型货舱',
        type: MODULE_TYPES.CARGO,
        cargoCapacity: 150,
        mass: 15,
        price: 2000,
        description: '增加150货舱容量'
    },
    basic_hull: {
        name: '基础船体',
        type: MODULE_TYPES.HULL,
        hullStrength: 50,
        mass: 20,
        price: 1000,
        description: '标准船体装甲'
    },
    reinforced_hull: {
        name: '强化船体',
        type: MODULE_TYPES.HULL,
        hullStrength: 120,
        mass: 40,
        price: 3000,
        description: '重型装甲船体'
    },
    stealth_hull: {
        name: '隐形船体',
        type: MODULE_TYPES.HULL,
        hullStrength: 60,
        stealthBonus: 50,
        mass: 25,
        price: 6000,
        description: '降低被探测几率'
    },
    scanner: {
        name: '扫描仪',
        type: MODULE_TYPES.UTILITY,
        scanRange: 200,
        mass: 3,
        price: 800,
        description: '远程资源探测'
    },
    mining_laser: {
        name: '采矿激光',
        type: MODULE_TYPES.UTILITY,
        miningRate: 5,
        energyCost: 8,
        mass: 8,
        price: 1500,
        description: '高效资源采集'
    },
    repair_drone: {
        name: '维修无人机',
        type: MODULE_TYPES.UTILITY,
        repairRate: 2,
        mass: 5,
        price: 2000,
        description: '自动修复船体'
    },
    jump_drive: {
        name: '跳跃引擎',
        type: MODULE_TYPES.UTILITY,
        jumpRange: 5000,
        energyCost: 100,
        mass: 20,
        price: 8000,
        description: '星系间跳跃'
    }
};

export const SHIP_TEMPLATES = {
    scout: {
        name: '侦察舰',
        baseMass: 50,
        baseHull: 60,
        baseShield: 40,
        baseSpeed: 200,
        moduleSlots: 6,
        cargoCapacity: 30,
        price: 5000,
        description: '轻型快速侦察船'
    },
    fighter: {
        name: '战斗机',
        baseMass: 70,
        baseHull: 80,
        baseShield: 60,
        baseSpeed: 180,
        moduleSlots: 8,
        cargoCapacity: 20,
        price: 8000,
        description: '灵活的战斗飞船'
    },
    corvette: {
        name: '护卫舰',
        baseMass: 120,
        baseHull: 150,
        baseShield: 100,
        baseSpeed: 140,
        moduleSlots: 12,
        cargoCapacity: 60,
        price: 15000,
        description: '多用途护卫舰'
    },
    freighter: {
        name: '货船',
        baseMass: 100,
        baseHull: 100,
        baseShield: 50,
        baseSpeed: 100,
        moduleSlots: 10,
        cargoCapacity: 200,
        price: 12000,
        description: '大容量运输船'
    },
    cruiser: {
        name: '巡洋舰',
        baseMass: 200,
        baseHull: 250,
        baseShield: 180,
        baseSpeed: 120,
        moduleSlots: 16,
        cargoCapacity: 100,
        price: 30000,
        description: '主力战舰'
    }
};

export class ShipModule {
    constructor(moduleId) {
        const template = MODULES[moduleId];
        if (!template) throw new Error(`Unknown module: ${moduleId}`);
        
        this.id = moduleId;
        this.name = template.name;
        this.type = template.type;
        Object.assign(this, template);
        this.level = 1;
        this.health = 100;
    }

    upgrade() {
        this.level++;
        if (this.damage) this.damage *= 1.2;
        if (this.shieldCapacity) this.shieldCapacity *= 1.15;
        if (this.energyOutput) this.energyOutput *= 1.2;
        if (this.maxSpeed) this.maxSpeed *= 1.1;
    }

    repair() {
        this.health = 100;
    }
}

export class Ship extends PhysicsBody {
    constructor(x, y, templateId = 'scout') {
        const template = SHIP_TEMPLATES[templateId];
        super(x, y, template.baseMass, 15, false);
        
        this.templateId = templateId;
        this.name = template.name;
        
        this.maxHull = template.baseHull;
        this.hull = this.maxHull;
        this.maxShield = template.baseShield;
        this.shield = this.maxShield;
        this.shieldRegen = 1;
        
        this.maxEnergy = 100;
        this.energy = this.maxEnergy;
        this.energyRegen = 5;
        
        this.maxFuel = 100;
        this.fuel = this.maxFuel;
        this.fuelConsumption = 0.01;
        
        this.maxSpeed = template.baseSpeed;
        this.thrustPower = 30;
        this.turnSpeed = 0.05;
        
        this.maxCargo = template.cargoCapacity;
        this.cargo = {};
        
        this.moduleSlots = template.moduleSlots;
        this.modules = new Array(template.moduleSlots).fill(null);
        
        this.weapons = [];
        this.credits = 1000;
        
        this.isPlayer = false;
        this.factionId = null;
        
        this.ai = null;
        this.target = null;
        this.state = 'idle';
        
        this.thrusting = false;
        this.braking = false;

        this.isDestroyed = false;
        this.killProcessed = false;
    }

    installModule(slotIndex, moduleId) {
        if (slotIndex < 0 || slotIndex >= this.modules.length) return false;
        if (this.modules[slotIndex]) return false;
        
        const module = new ShipModule(moduleId);
        this.modules[slotIndex] = module;
        this.calculateStats();
        
        return true;
    }

    uninstallModule(slotIndex) {
        if (slotIndex < 0 || slotIndex >= this.modules.length) return null;
        const module = this.modules[slotIndex];
        this.modules[slotIndex] = null;
        this.calculateStats();
        return module;
    }

    calculateStats() {
        const template = SHIP_TEMPLATES[this.templateId];
        this.mass = template.baseMass;
        this.maxHull = template.baseHull;
        this.maxShield = template.baseShield;
        this.maxEnergy = 100;
        this.energyRegen = 5;
        this.maxSpeed = template.baseSpeed;
        this.thrustPower = 30;
        this.maxCargo = template.cargoCapacity;
        this.maxFuel = 100;
        this.fuelConsumption = 0.01;
        this.shieldRegen = 1;
        this.weapons = [];
        
        for (const module of this.modules) {
            if (!module) continue;
            
            this.mass += module.mass;
            
            if (module.hullStrength) this.maxHull += module.hullStrength;
            if (module.shieldCapacity) this.maxShield += module.shieldCapacity;
            if (module.regenRate) this.shieldRegen += module.regenRate;
            if (module.energyOutput) this.energyRegen += module.energyOutput;
            if (module.energyCapacity) this.maxEnergy += module.energyCapacity;
            if (module.maxSpeed) this.maxSpeed = Math.max(this.maxSpeed, module.maxSpeed);
            if (module.acceleration) this.thrustPower += module.acceleration;
            if (module.cargoCapacity) this.maxCargo += module.cargoCapacity;
            
            if (module.type === MODULE_TYPES.WEAPON) {
                this.weapons.push({
                    module,
                    cooldown: 0,
                    lastFire: 0
                });
            }
        }
        
        const massPenalty = Math.max(0.5, 1 - (this.mass - template.baseMass) / 200);
        this.maxSpeed *= massPenalty;
        this.thrustPower *= massPenalty;
        
        this.hull = Math.min(this.hull, this.maxHull);
        this.shield = Math.min(this.shield, this.maxShield);
        this.energy = Math.min(this.energy, this.maxEnergy);
    }

    thrust(direction) {
        if (this.isDestroyed) {
            this.thrusting = false;
            return;
        }

        const cost = this.fuelConsumption * Math.abs(direction);
        if (this.fuel < cost) {
            this.thrusting = false;
            return;
        }
        
        const forceMag = this.thrustPower * direction * this.mass;
        this.applyForce(new Vector2(
            Math.cos(this.angle) * forceMag,
            Math.sin(this.angle) * forceMag
        ));
        this.fuel = Math.max(0, this.fuel - cost);
        this.thrusting = direction !== 0;
    }

    turn(direction) {
        if (this.isDestroyed) {
            this.angularVelocity = 0;
            return;
        }
        this.angularVelocity = this.turnSpeed * direction;
    }

    fireWeapons(target, currentTime) {
        if (this.isDestroyed || this.hull <= 0) return [];

        const projectiles = [];
        
        for (const weapon of this.weapons) {
            if (currentTime - weapon.lastFire < 1000 / weapon.module.fireRate) continue;
            if (this.energy < weapon.module.energyCost) continue;
            
            this.energy -= weapon.module.energyCost;
            weapon.lastFire = currentTime;
            
            const toTarget = target.position.sub(this.position).normalize();
            const spread = (Math.random() - 0.5) * 0.1;
            const direction = toTarget.rotate(spread);
            
            const projectile = new Projectile(
                this.position.x + direction.x * 20,
                this.position.y + direction.y * 20,
                direction.mul(400),
                weapon.module.damage,
                weapon.module.range || 500,
                this
            );
            
            projectiles.push(projectile);
        }
        
        return projectiles;
    }

    takeDamage(amount) {
        if (this.isDestroyed) return true;

        if (this.shield > 0) {
            const shieldDamage = Math.min(this.shield, amount);
            this.shield -= shieldDamage;
            amount -= shieldDamage;
        }
        
        if (amount > 0) {
            this.hull -= amount;
        }
        
        if (this.hull <= 0) {
            this.isDestroyed = true;
        }
        
        return this.isDestroyed;
    }

    repair(amount) {
        if (this.isDestroyed) return;
        this.hull = Math.min(this.maxHull, this.hull + amount);
    }

    regenerate(deltaTime) {
        if (this.isDestroyed) return;

        if (this.shield < this.maxShield) {
            this.shield = Math.min(this.maxShield, this.shield + this.shieldRegen * deltaTime);
        }
        
        if (this.energy < this.maxEnergy) {
            this.energy = Math.min(this.maxEnergy, this.energy + this.energyRegen * deltaTime);
        }
    }

    addCargo(item, amount) {
        const currentCargo = this.getCargoUsed();
        if (currentCargo + amount > this.maxCargo) {
            const canAdd = this.maxCargo - currentCargo;
            if (canAdd <= 0) return 0;
            amount = canAdd;
        }
        
        if (!this.cargo[item]) {
            this.cargo[item] = 0;
        }
        this.cargo[item] += amount;
        
        return amount;
    }

    removeCargo(item, amount) {
        if (!this.cargo[item]) return 0;
        
        const removed = Math.min(this.cargo[item], amount);
        this.cargo[item] -= removed;
        
        if (this.cargo[item] <= 0) {
            delete this.cargo[item];
        }
        
        return removed;
    }

    getCargoUsed() {
        return Object.values(this.cargo).reduce((a, b) => a + b, 0);
    }

    setAI(aiType) {
        this.ai = aiType;
    }

    updateAI(deltaTime, targets, projectiles) {
        if (this.isDestroyed) return;
        if (!this.ai || !targets || targets.length === 0) return;
        
        let nearestTarget = null;
        let minDist = Infinity;
        
        for (const target of targets) {
            if (target === this || target.isDestroyed || target.hull <= 0) continue;
            const dist = this.position.distanceTo(target.position);
            if (dist < minDist) {
                minDist = dist;
                nearestTarget = target;
            }
        }
        
        if (!nearestTarget) return;
        
        const toTarget = nearestTarget.position.sub(this.position);
        const targetAngle = Math.atan2(toTarget.y, toTarget.x);
        const angleDiff = Utils.normalizeAngle(targetAngle - this.angle);
        
        if (this.ai === 'aggressive') {
            if (Math.abs(angleDiff) > 0.1) {
                this.turn(angleDiff > 0 ? 1 : -1);
            }
            
            if (minDist < 400) {
                this.thrust(1);
                if (Math.abs(angleDiff) < 0.3) {
                    const newProjectiles = this.fireWeapons(nearestTarget, Date.now());
                    projectiles.push(...newProjectiles);
                }
            } else {
                this.thrust(1);
            }
        } else if (this.ai === 'defensive') {
            if (minDist < 200) {
                if (Math.abs(angleDiff) < Math.PI / 2) {
                    this.turn(1);
                }
                this.thrust(-1);
            } else if (minDist > 500) {
                if (Math.abs(angleDiff) > 0.1) {
                    this.turn(angleDiff > 0 ? 1 : -1);
                }
                this.thrust(1);
            }
            
            if (minDist < 350 && Math.abs(angleDiff) < 0.3) {
                const newProjectiles = this.fireWeapons(nearestTarget, Date.now());
                projectiles.push(...newProjectiles);
            }
        } else if (this.ai === 'trader') {
            if (minDist < 300) {
                const fleeAngle = targetAngle + Math.PI;
                const fleeDiff = Utils.normalizeAngle(fleeAngle - this.angle);
                if (Math.abs(fleeDiff) > 0.1) {
                    this.turn(fleeDiff > 0 ? 1 : -1);
                }
                this.thrust(1);
            }
        }
    }

    update(deltaTime) {
        if (this.isDestroyed) {
            this.thrusting = false;
            this.angularVelocity = 0;
            return;
        }

        if (this.velocity.length() > this.maxSpeed) {
            this.velocity = this.velocity.normalize().mul(this.maxSpeed);
        }
        
        super.update(deltaTime);
        this.regenerate(deltaTime);
        this.angularVelocity *= 0.95;
    }
}

export class Projectile extends PhysicsBody {
    constructor(x, y, velocity, damage, range, owner) {
        super(x, y, 0.1, 3, false);
        this.velocity = velocity;
        this.damage = damage;
        this.maxRange = range;
        this.traveledDistance = 0;
        this.owner = owner;
        this.isDead = false;
        this.hasHit = false;
    }

    update(deltaTime) {
        if (this.isDead) return;

        if (this.owner && (this.owner.isDestroyed || this.owner.hull <= 0)) {
            this.isDead = true;
            return;
        }

        const prevPos = this.position.clone();
        super.update(deltaTime);
        this.traveledDistance += this.position.distanceTo(prevPos);
        
        if (this.traveledDistance >= this.maxRange) {
            this.isDead = true;
        }
    }
}

export class ShipBuilder {
    constructor() {
        this.currentShip = null;
        this.availableModules = [];
        this.initDefaultModules();
    }

    initDefaultModules() {
        this.availableModules = [
            'laser_cannon', 'basic_shield', 'basic_engine',
            'basic_reactor', 'cargo_bay_small', 'basic_hull'
        ];
    }

    createShip(templateId) {
        this.currentShip = new Ship(0, 0, templateId);
        return this.currentShip;
    }

    getInstalledModules() {
        return this.currentShip ? this.currentShip.modules : [];
    }

    getModuleSlotCount() {
        return this.currentShip ? this.currentShip.moduleSlots : 0;
    }

    installModule(slotIndex, moduleId) {
        if (!this.currentShip) return false;
        return this.currentShip.installModule(slotIndex, moduleId);
    }

    uninstallModule(slotIndex) {
        if (!this.currentShip) return null;
        return this.currentShip.uninstallModule(slotIndex);
    }

    getShipStats() {
        if (!this.currentShip) return null;
        
        return {
            mass: this.currentShip.mass,
            maxSpeed: this.currentShip.maxSpeed,
            mobility: this.currentShip.thrustPower,
            maxShield: this.currentShip.maxShield,
            maxHull: this.currentShip.maxHull,
            maxEnergy: this.currentShip.maxEnergy,
            energyRegen: this.currentShip.energyRegen,
            maxCargo: this.currentShip.maxCargo,
            weapons: this.currentShip.weapons.length
        };
    }

    addModuleToInventory(moduleId) {
        if (!this.availableModules.includes(moduleId)) {
            this.availableModules.push(moduleId);
        }
    }
}
