import { Utils } from './utils.js';
import { Ship, Projectile } from './ship.js';

export class CombatSystem {
    constructor() {
        this.projectiles = [];
        this.explosions = [];
        this.damageNumbers = [];
        this.onShipDestroyed = null;
    }

    reset() {
        this.projectiles = [];
        this.explosions = [];
        this.damageNumbers = [];
        this.onShipDestroyed = null;
    }

    update(deltaTime, ships, gravitySystem) {
        for (const projectile of [...this.projectiles]) {
            projectile.update(deltaTime);
            
            if (projectile.isDead) {
                this.removeProjectile(projectile);
                continue;
            }

            if (projectile.owner && (projectile.owner.isDestroyed || projectile.owner.hull <= 0)) {
                projectile.isDead = true;
                this.removeProjectile(projectile);
                continue;
            }
            
            for (const ship of ships) {
                if (ship === projectile.owner || ship.isDestroyed || ship.hull <= 0) continue;
                
                const dist = projectile.position.distanceTo(ship.position);
                if (dist < ship.radius + projectile.radius) {
                    this.hitShip(ship, projectile);
                    this.removeProjectile(projectile);
                    break;
                }
            }
        }
        
        for (const explosion of [...this.explosions]) {
            explosion.life -= deltaTime;
            if (explosion.life <= 0) {
                const index = this.explosions.indexOf(explosion);
                if (index > -1) this.explosions.splice(index, 1);
            }
        }
        
        for (const dmgNum of [...this.damageNumbers]) {
            dmgNum.life -= deltaTime;
            dmgNum.y -= 30 * deltaTime;
            if (dmgNum.life <= 0) {
                const index = this.damageNumbers.indexOf(dmgNum);
                if (index > -1) this.damageNumbers.splice(index, 1);
            }
        }
    }

    hitShip(ship, projectile) {
        if (ship.isDestroyed) return;
        if (projectile.hasHit) return;
        if (projectile.owner && (projectile.owner.isDestroyed || projectile.owner.hull <= 0)) return;

        const wasDestroyed = ship.isDestroyed;
        const destroyed = ship.takeDamage(projectile.damage);
        projectile.hasHit = true;
        
        this.damageNumbers.push({
            x: ship.position.x,
            y: ship.position.y - ship.radius,
            value: projectile.damage,
            life: 1,
            color: destroyed ? '#ff0000' : '#ffaa00'
        });
        
        if (destroyed && !wasDestroyed) {
            this.createExplosion(ship.position.x, ship.position.y, ship.radius * 2);
            if (this.onShipDestroyed) {
                this.onShipDestroyed(ship, projectile.owner, projectile);
            }
        }
    }

    removeProjectile(projectile) {
        const index = this.projectiles.indexOf(projectile);
        if (index > -1) {
            this.projectiles.splice(index, 1);
        }
    }

    removeProjectilesByOwner(owner) {
        const toRemove = this.projectiles.filter(p => p.owner === owner);
        for (const p of toRemove) {
            p.isDead = true;
        }
        this.projectiles = this.projectiles.filter(p => p.owner !== owner);
    }

    createExplosion(x, y, size) {
        this.explosions.push({
            x, y,
            size: size,
            maxSize: size,
            life: 0.5
        });
    }

    addProjectiles(projectiles) {
        const valid = projectiles.filter(p =>
            p && !p.isDead && (!p.owner || (!p.owner.isDestroyed && p.owner.hull > 0))
        );
        this.projectiles.push(...valid);
    }

    render(ctx, camera) {
        for (const projectile of this.projectiles) {
            if (projectile.isDead || projectile.hasHit) continue;
            if (projectile.owner && (projectile.owner.isDestroyed || projectile.owner.hull <= 0)) continue;

            const screenPos = camera.worldToScreen(projectile.position.x, projectile.position.y);
            
            ctx.save();
            ctx.translate(screenPos.x, screenPos.y);
            ctx.rotate(Math.atan2(projectile.velocity.y, projectile.velocity.x));
            
            const gradient = ctx.createLinearGradient(-10, 0, 10, 0);
            gradient.addColorStop(0, 'rgba(255, 200, 0, 0)');
            gradient.addColorStop(0.5, 'rgba(255, 200, 0, 1)');
            gradient.addColorStop(1, 'rgba(255, 255, 200, 1)');
            
            ctx.fillStyle = gradient;
            ctx.fillRect(-10, -2, 20, 4);
            
            ctx.restore();
        }
        
        for (const explosion of this.explosions) {
            const screenPos = camera.worldToScreen(explosion.x, explosion.y);
            const alpha = explosion.life * 2;
            const size = explosion.maxSize * (1 - explosion.life) * camera.zoom;
            
            const gradient = ctx.createRadialGradient(
                screenPos.x, screenPos.y, 0,
                screenPos.x, screenPos.y, size
            );
            gradient.addColorStop(0, `rgba(255, 255, 200, ${alpha})`);
            gradient.addColorStop(0.3, `rgba(255, 150, 0, ${alpha * 0.8})`);
            gradient.addColorStop(0.6, `rgba(255, 50, 0, ${alpha * 0.5})`);
            gradient.addColorStop(1, 'rgba(100, 0, 0, 0)');
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(screenPos.x, screenPos.y, size, 0, Math.PI * 2);
            ctx.fill();
        }
        
        for (const dmgNum of this.damageNumbers) {
            const screenPos = camera.worldToScreen(dmgNum.x, dmgNum.y);
            ctx.save();
            ctx.globalAlpha = dmgNum.life;
            ctx.fillStyle = dmgNum.color;
            ctx.font = 'bold 16px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`-${Math.floor(dmgNum.value)}`, screenPos.x, screenPos.y);
            ctx.restore();
        }
    }
}

export class AISystem {
    constructor() {
        this.factionShips = new Map();
    }

    reset() {
        this.factionShips.clear();
    }

    spawnFactionShip(faction, system, position) {
        const shipTypes = ['scout', 'fighter', 'corvette'];
        const shipType = Utils.randomChoice(shipTypes);
        
        const ship = new Ship(position.x, position.y, shipType);
        ship.factionId = faction.id;
        ship.setAI(faction.hostilityBase > 0.5 ? 'aggressive' : 'defensive');
        
        ship.installModule(0, 'laser_cannon');
        ship.installModule(1, 'basic_shield');
        ship.installModule(2, 'basic_engine');
        ship.installModule(3, 'basic_reactor');
        ship.calculateStats();
        
        if (!this.factionShips.has(faction.id)) {
            this.factionShips.set(faction.id, []);
        }
        this.factionShips.get(faction.id).push(ship);
        
        return ship;
    }

    update(deltaTime, ships, playerShip, combatSystem, civilizationEvolution) {
        for (const ship of ships) {
            if (ship.isPlayer || !ship.ai || ship.isDestroyed || ship.hull <= 0) continue;
            
            const targets = this.getTargets(ship, ships, playerShip, civilizationEvolution);
            ship.updateAI(deltaTime, targets, combatSystem.projectiles);
        }
        
        this.cleanupDeadShips();
    }

    getTargets(ship, allShips, playerShip, civilizationEvolution) {
        const targets = [];
        const shipFaction = civilizationEvolution?.getFactionById(ship.factionId);
        
        for (const other of allShips) {
            if (other === ship || other.isDestroyed || other.hull <= 0) continue;
            
            if (other.isPlayer) {
                if (shipFaction) {
                    const standing = shipFaction.getPlayerStanding();
                    if (standing.name === '通缉' || standing.name === '敌对') {
                        targets.push(other);
                    }
                }
                continue;
            }
            
            if (ship.factionId && other.factionId && ship.factionId !== other.factionId) {
                const otherFaction = civilizationEvolution?.getFactionById(other.factionId);
                if (shipFaction && otherFaction) {
                    if (civilizationEvolution.areAtWar(shipFaction, otherFaction)) {
                        targets.push(other);
                    }
                }
            }
        }
        
        return targets;
    }

    cleanupDeadShips() {
        for (const [factionId, ships] of this.factionShips) {
            this.factionShips.set(factionId, ships.filter(s => !s.isDestroyed && s.hull > 0));
        }
    }

    getFactionShips(factionId) {
        return this.factionShips.get(factionId) || [];
    }
}

export class ResourceMining {
    constructor() {
        this.miningTargets = [];
        this.miningProgress = new Map();
    }

    reset() {
        this.miningTargets = [];
        this.miningProgress.clear();
    }

    startMining(ship, target) {
        if (!this.canMine(ship, target)) return false;
        
        const already = this.miningTargets.find(t => t.ship === ship && t.target === target);
        if (already) return false;
        
        this.miningTargets.push({ ship, target });
        this.miningProgress.set(target.id, 0);
        
        return true;
    }

    stopMining(ship, target) {
        const index = this.miningTargets.findIndex(t => t.ship === ship && t.target === target);
        if (index > -1) {
            this.miningTargets.splice(index, 1);
        }
        this.miningProgress.delete(target.id);
    }

    canMine(ship, target) {
        const hasMiningLaser = ship.modules.some(m => m && m.id === 'mining_laser');
        const hasCargoSpace = ship.getCargoUsed() < ship.maxCargo;
        const hasResources = Object.values(target.resources || {}).some(r => r.amount > 0);
        
        return hasMiningLaser && hasCargoSpace && hasResources;
    }

    update(deltaTime, ship) {
        for (const { ship: miningShip, target } of [...this.miningTargets]) {
            if (miningShip !== ship) continue;
            
            const dist = miningShip.position.distanceTo(target.position);
            if (dist > 100) {
                this.stopMining(miningShip, target);
                continue;
            }
            
            const miningModule = miningShip.modules.find(m => m && m.id === 'mining_laser');
            if (!miningModule) {
                this.stopMining(miningShip, target);
                continue;
            }
            
            if (miningShip.energy < miningModule.energyCost * deltaTime) continue;
            miningShip.energy -= miningModule.energyCost * deltaTime;
            
            let progress = this.miningProgress.get(target.id) || 0;
            progress += miningModule.miningRate * deltaTime;
            
            if (progress >= 100) {
                progress = 0;
                this.extractResource(miningShip, target);
            }
            
            this.miningProgress.set(target.id, progress);
        }
    }

    extractResource(ship, target) {
        const resources = Object.entries(target.resources || {});
        const available = resources.filter(([_, data]) => data.amount > 0);
        
        if (available.length === 0) return;
        
        const [resourceName, resourceData] = Utils.randomChoice(available);
        const amount = Math.min(resourceData.amount, 10);
        
        resourceData.amount -= amount;
        const added = ship.addCargo(resourceName, amount);
        
        if (added > 0) {
            console.log(`采集了 ${added} ${resourceName}`);
        }
    }

    getMiningProgress(targetId) {
        return this.miningProgress.get(targetId) || 0;
    }

    render(ctx, camera, ship) {
        for (const { ship: miningShip, target } of this.miningTargets) {
            if (miningShip !== ship) continue;
            
            const shipScreen = camera.worldToScreen(miningShip.position.x, miningShip.position.y);
            const targetScreen = camera.worldToScreen(target.position.x, target.position.y);
            
            ctx.save();
            ctx.strokeStyle = '#00ff88';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(shipScreen.x, shipScreen.y);
            ctx.lineTo(targetScreen.x, targetScreen.y);
            ctx.stroke();
            ctx.restore();
            
            const progress = this.getMiningProgress(target.id);
            const barWidth = 40;
            const barX = targetScreen.x - barWidth / 2;
            const barY = targetScreen.y - target.radius * camera.zoom - 15;
            
            ctx.fillStyle = '#003300';
            ctx.fillRect(barX, barY, barWidth, 6);
            ctx.fillStyle = '#00ff00';
            ctx.fillRect(barX, barY, barWidth * (progress / 100), 6);
        }
    }
}
