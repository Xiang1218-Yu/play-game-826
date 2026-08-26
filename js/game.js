import { Utils, Vector2 } from './utils.js';
import { GravitySystem } from './physics.js';
import { GalaxyGenerator, StarSystem, SpaceStation } from './galaxy.js';
import { CivilizationEvolution } from './factions.js';
import { Ship } from './ship.js';
import { CombatSystem, AISystem, ResourceMining } from './combat.js';
import { EconomicSystem, BaseBuildingSystem, MissionSystem } from './economy.js';
import { ShipBuilder } from './ship.js';
import { UIManager } from './ui.js';

export class Camera {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.zoom = 1;
        this.targetZoom = 1;
        this.smoothing = 0.1;
    }

    follow(target, deltaTime) {
        const targetX = target.position.x;
        const targetY = target.position.y;
        
        this.x += (targetX - this.x) * this.smoothing;
        this.y += (targetY - this.y) * this.smoothing;
        
        this.zoom += (this.targetZoom - this.zoom) * this.smoothing;
    }

    worldToScreen(worldX, worldY) {
        return {
            x: (worldX - this.x) * this.zoom + window.innerWidth / 2,
            y: (worldY - this.y) * this.zoom + window.innerHeight / 2
        };
    }

    screenToWorld(screenX, screenY) {
        return {
            x: (screenX - window.innerWidth / 2) / this.zoom + this.x,
            y: (screenY - window.innerHeight / 2) / this.zoom + this.y
        };
    }
}

export class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        
        this.isRunning = false;
        this.isPaused = true;
        this.lastTime = 0;
        // Identifies the currently active game loop. Every startNewGame() bumps
        // this, so any older requestAnimationFrame chain sees a stale id and
        // stops itself — preventing multiple loops from stacking.
        this.loopId = 0;
        
        this.galaxy = null;
        this.currentSystem = null;
        this.civilizationEvolution = null;
        
        this.playerShip = null;
        this.ships = [];
        this.projectiles = [];
        
        this.gravitySystem = new GravitySystem();
        this.combatSystem = new CombatSystem();
        this.aiSystem = new AISystem();
        this.resourceMining = new ResourceMining();
        this.economicSystem = new EconomicSystem();
        this.baseBuildingSystem = new BaseBuildingSystem();
        this.missionSystem = new MissionSystem();
        this.shipBuilder = new ShipBuilder();
        
        this.camera = new Camera(0, 0);
        this.ui = null;
        
        this.keys = {};
        this.justPressed = {};
        this.mouse = { x: 0, y: 0, clicked: false };
        
        this.stars = [];
        this.generateBackgroundStars();
        
        this.initEventListeners();
    }

    init() {
        this.ui = new UIManager(this);
    }

    generateBackgroundStars() {
        for (let i = 0; i < 200; i++) {
            this.stars.push({
                x: Utils.random(-5000, 5000),
                y: Utils.random(-5000, 5000),
                size: Utils.random(0.5, 2),
                brightness: Utils.random(0.3, 1),
                parallax: Utils.random(0.1, 0.5)
            });
        }
    }

    initEventListeners() {
        window.addEventListener('resize', () => {
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
        });

        window.addEventListener('keydown', (e) => {
            this.keys[e.key.toLowerCase()] = true;
            this.justPressed[e.key.toLowerCase()] = true;
            
            if (e.key === 'Escape') {
                if (!this.ui.elements.cargoDetailPanel.classList.contains('hidden')) {
                    this.ui.closeCargoDetail();
                } else if (!this.ui.elements.stationMenu.classList.contains('hidden')) {
                    this.ui.closeMenu('stationMenu');
                } else if (!this.ui.elements.shipBuilder.classList.contains('hidden')) {
                    this.ui.closeMenu('shipBuilder');
                } else if (this.isRunning) {
                    this.ui.toggleGameMenu();
                }
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
        });

        window.addEventListener('mousemove', (e) => {
            this.mouse.x = e.clientX;
            this.mouse.y = e.clientY;
        });

        window.addEventListener('mousedown', () => {
            this.mouse.clicked = true;
        });

        window.addEventListener('mouseup', () => {
            this.mouse.clicked = false;
        });

        window.addEventListener('wheel', (e) => {
            if (e.deltaY > 0) {
                this.camera.targetZoom = Math.max(0.3, this.camera.targetZoom - 0.1);
            } else {
                this.camera.targetZoom = Math.min(3, this.camera.targetZoom + 0.1);
            }
        });
    }

    startNewGame() {
        // Clear all per-session state so a previous game's ships, projectiles
        // and gravity bodies never leak into (and pollute) the new game.
        this.gravitySystem.reset();
        this.combatSystem.reset();
        this.aiSystem.reset();
        this.resourceMining.reset();
        this.ships = [];
        this.projectiles = [];
        this.playerShip = null;
        
        const generator = new GalaxyGenerator(Date.now());
        this.galaxy = generator.generateGalaxy('银河', 30);
        
        this.civilizationEvolution = new CivilizationEvolution(this.galaxy);
        this.civilizationEvolution.initializeFactions(4);
        
        if (this.galaxy.starSystems.length > 0) {
            const startSystem = this.galaxy.starSystems[0];
            this.currentSystem = startSystem;
            
            const startPlanet = startSystem.planets[0] || startSystem.star;
            const startPos = new Vector2(
                startPlanet.position.x + 200,
                startPlanet.position.y
            );
            
            this.playerShip = new Ship(startPos.x, startPos.y, 'corvette');
            this.playerShip.isPlayer = true;
            
            this.playerShip.installModule(0, 'laser_cannon');
            this.playerShip.installModule(1, 'laser_cannon');
            this.playerShip.installModule(2, 'basic_shield');
            this.playerShip.installModule(3, 'basic_engine');
            this.playerShip.installModule(4, 'basic_reactor');
            this.playerShip.installModule(5, 'mining_laser');
            this.playerShip.calculateStats();
            
            this.playerShip.credits = 5000;
            
            this.shipBuilder.currentShip = this.playerShip;
            
            this.ships = [this.playerShip];
            
            for (const faction of this.civilizationEvolution.factions) {
                for (let i = 0; i < 2; i++) {
                    const spawnPos = new Vector2(
                        startPos.x + Utils.random(-500, 500),
                        startPos.y + Utils.random(-500, 500)
                    );
                    const ship = this.aiSystem.spawnFactionShip(faction, startSystem, spawnPos);
                    this.ships.push(ship);
                }
            }
            
            this.setupGravitySystem();
            this.createStations();
            
            this.camera.x = this.playerShip.position.x;
            this.camera.y = this.playerShip.position.y;
        }
        
        this.ui.closeMenu('mainMenu');
        this.isPaused = false;
        this.isRunning = true;
        this.lastTime = performance.now();
        // New loop generation: retires any loop chain still running from a
        // previous game so exactly one loop is ever active.
        this.loopId++;
        this.gameLoop(this.loopId);
        
        this.ui.showCentralMessage('欢迎来到星际征途！', 3000);
    }

    continueGame() {
        const savedGame = localStorage.getItem('stellarOdysseySave');
        if (savedGame) {
            this.ui.showNotification('存档加载中...', 'success');
            this.startNewGame();
        } else {
            this.ui.showNotification('没有找到存档', 'warning');
        }
    }

    saveGame() {
        const saveData = {
            playerShip: {
                position: this.playerShip.position,
                credits: this.playerShip.credits,
                cargo: this.playerShip.cargo
            }
        };
        localStorage.setItem('stellarOdysseySave', JSON.stringify(saveData));
        this.ui.showNotification('游戏已保存', 'success');
    }

    setupGravitySystem() {
        if (!this.currentSystem) return;
        
        const bodies = this.currentSystem.getCelestialBodies();
        for (const body of bodies) {
            this.gravitySystem.addBody(body);
        }
        
        this.gravitySystem.addBody(this.playerShip);
    }

    createStations() {
        if (!this.currentSystem) return;
        
        const station = new SpaceStation(
            this.currentSystem.star.position.x + 300,
            this.currentSystem.star.position.y + 300,
            '贸易空间站',
            this.currentSystem.controllingFaction
        );
        
        station.inventory = {
            '铁矿': { amount: 500, basePrice: 10 },
            '铜矿': { amount: 300, basePrice: 15 },
            '水冰': { amount: 400, basePrice: 5 },
            '燃料': { amount: 200, basePrice: 20 }
        };
        station.updatePrices();
        
        this.currentSystem.addStation(station);
    }

    gameLoop(loopId) {
        // A newer game loop (from another startNewGame) has taken over; let this
        // stale chain die so loops never stack.
        if (loopId !== this.loopId) return;
        if (!this.isRunning) return;
        
        const currentTime = performance.now();
        const deltaTime = Math.min((currentTime - this.lastTime) / 1000, 0.1);
        this.lastTime = currentTime;
        
        if (!this.isPaused) {
            this.update(deltaTime);
        }
        
        this.justPressed = {};
        this.render();
        
        requestAnimationFrame(() => this.gameLoop(loopId));
    }

    update(deltaTime) {
        // If the player has been destroyed, run the death lifecycle exactly once
        // (full physics removal + game stop) instead of continuing to simulate a
        // dead player ship.
        if (this.playerShip && this.playerShip.hull <= 0 && !this.playerShip.isDestroyed) {
            this.handlePlayerDeath();
            return;
        }
        
        this.handleInput();
        
        for (const station of this.currentSystem.stations) {
            const dist = this.playerShip.position.distanceTo(station.position);
            if (dist < station.dockRadius * 3 && this.playerShip.fuel < this.playerShip.maxFuel) {
                const refillRate = 10 * deltaTime;
                this.playerShip.fuel = Math.min(this.playerShip.maxFuel, this.playerShip.fuel + refillRate);
            }
        }
        
        for (const ship of this.ships) {
            if (!ship.isPlayer) {
                this.gravitySystem.removeBody(ship);
            }
        }
        
        this.currentSystem.update(deltaTime);
        
        for (const ship of this.ships) {
            if (!ship.isPlayer && ship.hull > 0) {
                this.gravitySystem.addBody(ship);
            }
        }
        
        this.gravitySystem.update(deltaTime);
        
        this.aiSystem.update(deltaTime, this.ships, this.playerShip, this.combatSystem, this.civilizationEvolution);
        
        this.combatSystem.update(deltaTime, this.ships, this.gravitySystem);
        
        this.resourceMining.update(deltaTime, this.playerShip);
        
        this.economicSystem.update(deltaTime);
        
        this.civilizationEvolution.update(deltaTime);
        
        this.settleKills();
        
        this.cleanupDeadShips();
        
        this.camera.follow(this.playerShip, deltaTime);
        
        this.ui.updateHUD();
        this.ui.drawMinimap();
    }

    handleInput() {
        if (this.keys['w'] || this.keys['arrowup']) {
            this.playerShip.thrust(1);
        } else if (this.keys['s'] || this.keys['arrowdown']) {
            this.playerShip.thrust(-1);
        } else {
            this.playerShip.thrusting = false;
        }
        
        if (this.keys['a'] || this.keys['arrowleft']) {
            this.playerShip.turn(-1);
        } else if (this.keys['d'] || this.keys['arrowright']) {
            this.playerShip.turn(1);
        } else {
            this.playerShip.turn(0);
        }
        
        if (this.keys[' ']) {
            this.fireWeapons();
        }
        
        if (this.justPressed['e']) {
            this.interact();
        }
        
        if (this.justPressed['m']) {
            this.tryMining();
        }
    }

    fireWeapons() {
        const now = Date.now();
        const projectiles = this.playerShip.fireWeapons(this.getMouseTarget(), now);
        if (projectiles.length > 0) {
            this.combatSystem.addProjectiles(projectiles);
        }
    }

    getMouseTarget() {
        const worldPos = this.camera.screenToWorld(this.mouse.x, this.mouse.y);
        return { position: new Vector2(worldPos.x, worldPos.y) };
    }

    interact() {
        for (const station of this.currentSystem.stations) {
            if (station.canDock(this.playerShip)) {
                const fuelBefore = this.playerShip.fuel;
                this.playerShip.fuel = this.playerShip.maxFuel;
                if (fuelBefore < this.playerShip.maxFuel) {
                    this.ui.showNotification(`燃料已补充 +${Math.floor(this.playerShip.maxFuel - fuelBefore)}`, 'success');
                }
                this.isPaused = true;
                this.ui.openStationMenu(station);
                return;
            }
        }
    }

    tryMining() {
        const nearest = this.currentSystem.findNearestPlanet(this.playerShip.position);
        if (nearest) {
            const dist = this.playerShip.position.distanceTo(nearest.position);
            if (dist < 150) {
                this.resourceMining.startMining(this.playerShip, nearest);
            }
        }
    }

    settleKills() {
        // Each destroyed ship is reported once by the combat system. We settle
        // its full consequences (mission progress, reputation, faction/war
        // impact) exactly once and mark it destroyed so nothing re-settles it.
        const kills = this.combatSystem.drainKills();
        for (const { ship, killer } of kills) {
            if (ship.isDestroyed) continue;
            
            // The player is never settled as a generic faction victim: route it
            // to the dedicated, idempotent death handler so the full death
            // lifecycle always runs exactly once regardless of the kill source.
            if (ship === this.playerShip || ship.isPlayer) {
                this.handlePlayerDeath();
                continue;
            }
            
            ship.isDestroyed = true;
            
            const victimFaction = this.civilizationEvolution.getFactionById(ship.factionId);
            const killedByPlayer = killer === this.playerShip || (killer && killer.isPlayer);
            
            if (killedByPlayer) {
                if (victimFaction) {
                    this.civilizationEvolution.playerActionImpact(victimFaction, 'kill_ships', 1);
                }
                
                for (const mission of this.missionSystem.activeMissions) {
                    this.missionSystem.updateMissionProgress(mission, 'kill', {});
                }
            } else if (killer && killer.factionId) {
                // AI-on-AI kill: update relations and war momentum according to
                // the killer's faction, not just a blanket power loss.
                const killerFaction = this.civilizationEvolution.getFactionById(killer.factionId);
                this.civilizationEvolution.factionKillImpact(killerFaction, victimFaction);
            }
            
            // Reflect the loss in the wider faction/war state regardless of who
            // pulled the trigger, weakening the destroyed ship's faction.
            if (victimFaction) {
                victimFaction.militaryPower = Math.max(10, victimFaction.militaryPower - 5);
            }
        }
    }

    handlePlayerDeath() {
        // Complete, one-time teardown of the player ship. Guarded by isDestroyed
        // so it settles exactly once no matter how death is detected (combat
        // kill via settleKills, or the top-of-update hull check).
        const player = this.playerShip;
        if (!player || player.isDestroyed) return;
        player.isDestroyed = true;
        
        this.combatSystem.createExplosion(player.position.x, player.position.y, player.radius * 3);
        this.gravitySystem.removeBody(player);
        this.ships = this.ships.filter(s => s !== player);
        
        this.isRunning = false;
        this.isPaused = true;
        this.ui.showCentralMessage('飞船已被摧毁', 4000);
        this.ui.returnToMainMenu();
    }

    cleanupDeadShips() {
        // Remove every dead/destroyed ship from the gravity simulation before
        // dropping it from the ship list, so no corpse keeps pulling other
        // bodies once it is no longer iterated by the per-frame gravity sync.
        const survivors = [];
        for (const ship of this.ships) {
            if (ship.hull > 0) {
                survivors.push(ship);
            } else {
                this.gravitySystem.removeBody(ship);
            }
        }
        this.ships = survivors;
        
        // Purge dead ships from the AI faction index in the same cleanup phase,
        // so a ship destroyed this frame never lingers in the index (which is
        // otherwise only pruned at the start of the next AI update).
        this.aiSystem.cleanupDeadShips();
    }

    render() {
        const ctx = this.ctx;
        const cam = this.camera;
        
        ctx.fillStyle = '#000010';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.renderBackgroundStars();
        
        if (!this.currentSystem) return;
        
        this.renderOrbits();
        
        for (const body of this.currentSystem.getCelestialBodies()) {
            this.renderCelestialBody(body);
        }
        
        for (const station of this.currentSystem.stations) {
            this.renderStation(station);
        }
        
        for (const ship of this.ships) {
            if (ship.hull > 0) {
                this.renderShip(ship);
            }
        }
        
        this.combatSystem.render(ctx, cam);
        this.resourceMining.render(ctx, cam, this.playerShip);
        
        this.renderGravityWells();
    }

    renderBackgroundStars() {
        const ctx = this.ctx;
        const cam = this.camera;
        
        for (const star of this.stars) {
            const screenPos = cam.worldToScreen(
                star.x * star.parallax,
                star.y * star.parallax
            );
            
            ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness})`;
            ctx.beginPath();
            ctx.arc(screenPos.x, screenPos.y, star.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    renderOrbits() {
        const ctx = this.ctx;
        const cam = this.camera;
        
        for (const planet of this.currentSystem.planets) {
            if (planet.orbitCenter) {
                const center = cam.worldToScreen(planet.orbitCenter.position.x, planet.orbitCenter.position.y);
                const radius = planet.orbitRadius * cam.zoom;
                
                ctx.strokeStyle = 'rgba(100, 100, 100, 0.3)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
    }

    renderCelestialBody(body) {
        const ctx = this.ctx;
        const cam = this.camera;
        const pos = cam.worldToScreen(body.position.x, body.position.y);
        const radius = body.radius * cam.zoom;
        
        if (body.type === 'star') {
            const gradient = ctx.createRadialGradient(
                pos.x, pos.y, 0,
                pos.x, pos.y, radius * 2
            );
            gradient.addColorStop(0, body.color);
            gradient.addColorStop(0.5, body.color.replace('rgb(', 'rgba(').replace(')', ', 0.53)'));
            gradient.addColorStop(1, 'transparent');
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, radius * 2, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.fillStyle = body.color || '#888888';
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, Math.max(2, radius), 0, Math.PI * 2);
        ctx.fill();
        
        if (body.atmosphere) {
            ctx.strokeStyle = 'rgba(100, 150, 255, 0.3)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, radius + 3, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        ctx.fillStyle = '#00ff00';
        ctx.font = '12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(body.name || '', pos.x, pos.y - radius - 10);
    }

    renderStation(station) {
        const ctx = this.ctx;
        const cam = this.camera;
        const pos = cam.worldToScreen(station.position.x, station.position.y);
        
        ctx.fillStyle = '#aaaaaa';
        ctx.fillRect(pos.x - 15 * cam.zoom, pos.y - 10 * cam.zoom, 30 * cam.zoom, 20 * cam.zoom);
        
        ctx.fillStyle = '#ff6600';
        ctx.fillRect(pos.x - 25 * cam.zoom, pos.y - 3 * cam.zoom, 10 * cam.zoom, 6 * cam.zoom);
        ctx.fillRect(pos.x + 15 * cam.zoom, pos.y - 3 * cam.zoom, 10 * cam.zoom, 6 * cam.zoom);
        
        if (station.canDock(this.playerShip)) {
            ctx.fillStyle = '#00ff00';
            ctx.font = '10px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('按 E 停靠', pos.x, pos.y - 25 * cam.zoom);
        }
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(station.name, pos.x, pos.y + 25 * cam.zoom);
    }

    renderShip(ship) {
        const ctx = this.ctx;
        const cam = this.camera;
        const pos = cam.worldToScreen(ship.position.x, ship.position.y);
        
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(ship.angle);
        
        const size = ship.radius * cam.zoom;
        
        if (ship.isPlayer) {
            ctx.shadowColor = '#00ffff';
            ctx.shadowBlur = 15;
            ctx.fillStyle = '#00ffff';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
        } else {
            const faction = this.civilizationEvolution.getFactionById(ship.factionId);
            ctx.fillStyle = faction ? faction.color : '#ff4444';
        }
        
        ctx.beginPath();
        ctx.moveTo(size, 0);
        ctx.lineTo(-size * 0.8, -size * 0.6);
        ctx.lineTo(-size * 0.5, 0);
        ctx.lineTo(-size * 0.8, size * 0.6);
        ctx.closePath();
        ctx.fill();
        
        if (ship.isPlayer) {
            ctx.shadowBlur = 0;
            ctx.stroke();
        }
        
        ctx.fillStyle = ship.isPlayer ? '#0088aa' : '#aa2222';
        ctx.beginPath();
        ctx.arc(size * 0.3, 0, size * 0.3, 0, Math.PI * 2);
        ctx.fill();
        
        if (ship.isPlayer) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(size * 0.3, 0, size * 0.1, 0, Math.PI * 2);
            ctx.fill();
        }
        
        if (ship.thrusting) {
            ctx.fillStyle = ship.isPlayer ? '#00ff88' : '#ff6600';
            ctx.beginPath();
            ctx.moveTo(-size * 0.8, -size * 0.3);
            ctx.lineTo(-size * (1.3 + Math.random() * 0.6), 0);
            ctx.lineTo(-size * 0.8, size * 0.3);
            ctx.closePath();
            ctx.fill();
        }
        
        ctx.restore();
        
        if (ship.isPlayer) {
            const indicatorSize = 8;
            ctx.save();
            ctx.strokeStyle = '#00ffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(pos.x - indicatorSize, pos.y - size * cam.zoom - 15);
            ctx.lineTo(pos.x, pos.y - size * cam.zoom - 20);
            ctx.lineTo(pos.x + indicatorSize, pos.y - size * cam.zoom - 15);
            ctx.stroke();
            ctx.restore();
        }
        
        if (ship !== this.playerShip && ship.hull < ship.maxHull) {
            const barWidth = 30 * cam.zoom;
            const barHeight = 4;
            const barX = pos.x - barWidth / 2;
            const barY = pos.y - size * cam.zoom - 10;
            
            ctx.fillStyle = '#330000';
            ctx.fillRect(barX, barY, barWidth, barHeight);
            ctx.fillStyle = '#00ff00';
            ctx.fillRect(barX, barY, barWidth * (ship.hull / ship.maxHull), barHeight);
        }
    }

    renderGravityWells() {
        const ctx = this.ctx;
        const cam = this.camera;
        
        for (const body of this.currentSystem.getCelestialBodies()) {
            if (body.mass > 50) {
                const pos = cam.worldToScreen(body.position.x, body.position.y);
                const wellRadius = body.gravityWellRadius * cam.zoom * 0.5;
                
                ctx.strokeStyle = 'rgba(100, 100, 255, 0.2)';
                ctx.lineWidth = 1;
                ctx.setLineDash([5, 5]);
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, wellRadius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
            }
        }
        
        const slingshotInfo = this.checkSlingshotEffect();
        if (slingshotInfo) {
            const pos = cam.worldToScreen(
                this.playerShip.position.x,
                this.playerShip.position.y
            );
            
            ctx.fillStyle = '#ffff00';
            ctx.font = '14px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`引力弹弓: +${Math.floor(slingshotInfo.boostFactor * 100)}%`, pos.x, pos.y - 60);
        }
    }

    checkSlingshotEffect() {
        for (const body of this.currentSystem.getCelestialBodies()) {
            const effect = this.gravitySystem.getSlingshotEffect(this.playerShip, body);
            if (effect.isInSlingshotZone && effect.boostFactor > 1.1) {
                return effect;
            }
        }
        return null;
    }
}
