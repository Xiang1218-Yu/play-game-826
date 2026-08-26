import { Utils } from './utils.js';
import { MODULES } from './ship.js';

export class UIManager {
    constructor(game) {
        this.game = game;
        this.elements = {};
        this.initElements();
        this.initEventListeners();
    }

    initElements() {
        this.elements = {
            mainMenu: document.getElementById('mainMenu'),
            gameMenu: document.getElementById('gameMenu'),
            shipBuilder: document.getElementById('shipBuilder'),
            stationMenu: document.getElementById('stationMenu'),
            notification: document.getElementById('notification'),
            centralMessage: document.getElementById('centralMessage'),
            
            shieldBar: document.getElementById('shieldBar'),
            hullBar: document.getElementById('hullBar'),
            energyBar: document.getElementById('energyBar'),
            fuelBar: document.getElementById('fuelBar'),
            
            shieldValue: document.getElementById('shieldValue'),
            hullValue: document.getElementById('hullValue'),
            energyValue: document.getElementById('energyValue'),
            fuelValue: document.getElementById('fuelValue'),
            
            cargoList: document.getElementById('cargoList'),
            cargoUsed: document.getElementById('cargoUsed'),
            cargoMax: document.getElementById('cargoMax'),
            creditsValue: document.getElementById('creditsValue'),
            
            factionStatus: document.getElementById('factionStatus'),
            currentSector: document.getElementById('currentSector'),
            coordinates: document.getElementById('coordinates'),
            
            minimap: document.getElementById('minimap'),
            
            moduleSlots: document.getElementById('moduleSlots'),
            availableModules: document.getElementById('availableModules'),
            shipPreviewCanvas: document.getElementById('shipPreviewCanvas'),
            
            shipMass: document.getElementById('shipMass'),
            shipSpeed: document.getElementById('shipSpeed'),
            shipMobility: document.getElementById('shipMobility'),
            shipShield: document.getElementById('shipShield'),
            shipHull: document.getElementById('shipHull'),
            
            tradeTab: document.getElementById('tradeTab'),
            repairTab: document.getElementById('repairTab'),
            missionsTab: document.getElementById('missionsTab'),
            diplomacyTab: document.getElementById('diplomacyTab'),
            
            stationName: document.getElementById('stationName'),
            
            cargoDetailPanel: document.getElementById('cargoDetailPanel'),
            cargoDetailList: document.getElementById('cargoDetailList'),
            cargoDetailUsed: document.getElementById('cargoDetailUsed'),
            cargoDetailMax: document.getElementById('cargoDetailMax'),
            cargoDetailCredits: document.getElementById('cargoDetailCredits')
        };
    }

    initEventListeners() {
        document.getElementById('newGameBtn').addEventListener('click', () => this.game.startNewGame());
        document.getElementById('continueBtn').addEventListener('click', () => this.game.continueGame());
        document.getElementById('settingsBtn').addEventListener('click', () => this.showNotification('设置功能开发中', 'warning'));
        
        document.getElementById('resumeBtn').addEventListener('click', () => this.closeMenu('gameMenu'));
        document.getElementById('shipBuilderBtn').addEventListener('click', () => this.openShipBuilder());
        document.getElementById('galaxyMapBtn').addEventListener('click', () => this.showNotification('星系地图开发中', 'warning'));
        document.getElementById('saveBtn').addEventListener('click', () => this.game.saveGame());
        document.getElementById('mainMenuBtn').addEventListener('click', () => this.returnToMainMenu());
        
        document.getElementById('closeShipBuilder').addEventListener('click', () => this.closeMenu('shipBuilder'));
        document.getElementById('closeStation').addEventListener('click', () => this.closeMenu('stationMenu'));
        document.getElementById('closeCargoDetail').addEventListener('click', () => this.closeCargoDetail());
        
        document.querySelector('.cargo-panel').addEventListener('click', () => this.openCargoDetail());
        
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
        });
    }

    showMenu(menuId) {
        const menu = document.getElementById(menuId);
        if (menu) {
            menu.classList.remove('hidden');
        }
    }

    closeMenu(menuId) {
        const menu = document.getElementById(menuId);
        if (menu) {
            menu.classList.add('hidden');
        }
        
        if (menuId === 'gameMenu' || menuId === 'stationMenu' || menuId === 'shipBuilder' || menuId === 'cargoDetailPanel') {
            this.game.isPaused = false;
        }
    }

    openCargoDetail() {
        const ship = this.game.playerShip;
        if (!ship) return;
        
        this.elements.cargoDetailUsed.textContent = ship.getCargoUsed();
        this.elements.cargoDetailMax.textContent = ship.maxCargo;
        this.elements.cargoDetailCredits.textContent = Math.floor(ship.credits);
        
        this.elements.cargoDetailList.innerHTML = '';
        const entries = Object.entries(ship.cargo);
        
        if (entries.length === 0) {
            this.elements.cargoDetailList.innerHTML = '<div class="cargo-detail-empty">货舱空空如也</div>';
        } else {
            for (const [item, amount] of entries) {
                const div = document.createElement('div');
                div.className = 'cargo-detail-item';
                div.innerHTML = `<span>${item}</span><span>${amount} 单位</span>`;
                this.elements.cargoDetailList.appendChild(div);
            }
        }
        
        this.elements.cargoDetailPanel.classList.remove('hidden');
        this.game.isPaused = true;
    }

    closeCargoDetail() {
        this.elements.cargoDetailPanel.classList.add('hidden');
        this.game.isPaused = false;
    }

    returnToMainMenu() {
        this.closeMenu('gameMenu');
        this.showMenu('mainMenu');
        this.game.isPaused = true;
    }

    toggleGameMenu() {
        const menu = this.elements.gameMenu;
        if (menu.classList.contains('hidden')) {
            menu.classList.remove('hidden');
            this.game.isPaused = true;
        } else {
            menu.classList.add('hidden');
            this.game.isPaused = false;
        }
    }

    switchTab(tabName) {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });
        
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.toggle('active', content.id === tabName + 'Tab');
        });
    }

    showNotification(message, type = 'success') {
        const notification = this.elements.notification;
        notification.textContent = message;
        notification.className = `notification ${type}`;
        
        setTimeout(() => {
            notification.classList.add('hidden');
        }, 3000);
    }

    showCentralMessage(message, duration = 2000) {
        const msg = this.elements.centralMessage;
        msg.textContent = message;
        msg.classList.add('show');
        
        setTimeout(() => {
            msg.classList.remove('show');
        }, duration);
    }

    updateHUD() {
        const ship = this.game.playerShip;
        if (!ship) return;
        
        this.updateBar(this.elements.shieldBar, this.elements.shieldValue, ship.shield, ship.maxShield);
        this.updateBar(this.elements.hullBar, this.elements.hullValue, ship.hull, ship.maxHull);
        this.updateBar(this.elements.energyBar, this.elements.energyValue, ship.energy, ship.maxEnergy);
        this.updateBar(this.elements.fuelBar, this.elements.fuelValue, ship.fuel, ship.maxFuel);
        
        this.elements.creditsValue.textContent = Math.floor(ship.credits);
        
        this.updateCargo(ship);
        this.updateFactionStatus();
        this.updateCoordinates();
    }

    updateBar(barElement, valueElement, current, max) {
        const percentage = (current / max) * 100;
        barElement.style.width = `${percentage}%`;
        valueElement.textContent = `${Math.floor(current)}/${Math.floor(max)}`;
    }

    updateCargo(ship) {
        this.elements.cargoUsed.textContent = ship.getCargoUsed();
        this.elements.cargoMax.textContent = ship.maxCargo;
        
        this.elements.cargoList.innerHTML = '';
        for (const [item, amount] of Object.entries(ship.cargo)) {
            const div = document.createElement('div');
            div.className = 'cargo-item';
            div.innerHTML = `<span>${item}</span><span>${amount}</span>`;
            this.elements.cargoList.appendChild(div);
        }
    }

    updateFactionStatus() {
        this.elements.factionStatus.innerHTML = '';
        
        for (const faction of this.game.civilizationEvolution.factions) {
            const standing = faction.getPlayerStanding();
            const div = document.createElement('div');
            div.className = 'faction-item';
            div.innerHTML = `<span style="color: ${faction.color}">${faction.name}</span><span style="color: ${standing.color}">${standing.name}</span>`;
            this.elements.factionStatus.appendChild(div);
        }
    }

    updateCoordinates() {
        const ship = this.game.playerShip;
        if (!ship) return;
        
        this.elements.coordinates.textContent = `${Math.floor(ship.position.x)}, ${Math.floor(ship.position.y)}`;
        
        if (this.game.currentSystem) {
            this.elements.currentSector.textContent = this.game.currentSystem.name;
        }
    }

    openShipBuilder() {
        this.closeMenu('gameMenu');
        this.showMenu('shipBuilder');
        this.updateShipBuilderUI();
    }

    updateShipBuilderUI() {
        const ship = this.game.playerShip;
        if (!ship) return;
        
        this.elements.moduleSlots.innerHTML = '';
        for (let i = 0; i < ship.modules.length; i++) {
            const module = ship.modules[i];
            const div = document.createElement('div');
            div.className = `module-slot ${module ? '' : 'empty'}`;
            div.innerHTML = module ? `${module.name}<br><small>Lv.${module.level}</small>` : `槽位 ${i + 1}`;
            div.addEventListener('click', () => this.handleModuleSlotClick(i));
            this.elements.moduleSlots.appendChild(div);
        }
        
        this.elements.availableModules.innerHTML = '';
        for (const moduleId of Object.keys(MODULES)) {
            const module = MODULES[moduleId];
            const div = document.createElement('div');
            div.className = 'module-item';
            div.innerHTML = `${module.name}<br><small>${module.price}¢</small>`;
            div.addEventListener('click', () => this.handleModuleSelect(moduleId));
            this.elements.availableModules.appendChild(div);
        }
        
        const stats = this.game.shipBuilder.getShipStats();
        if (stats) {
            this.elements.shipMass.textContent = Math.floor(stats.mass);
            this.elements.shipSpeed.textContent = Math.floor(stats.maxSpeed);
            this.elements.shipMobility.textContent = Math.floor(stats.mobility);
            this.elements.shipShield.textContent = Math.floor(stats.maxShield);
            this.elements.shipHull.textContent = Math.floor(stats.maxHull);
        }
        
        this.renderShipPreview();
    }

    handleModuleSlotClick(slotIndex) {
        const ship = this.game.playerShip;
        if (ship && ship.modules[slotIndex]) {
            ship.uninstallModule(slotIndex);
            this.updateShipBuilderUI();
        }
    }

    handleModuleSelect(moduleId) {
        const ship = this.game.playerShip;
        if (!ship) return;
        
        const emptySlot = ship.modules.findIndex(m => m === null);
        if (emptySlot !== -1) {
            ship.installModule(emptySlot, moduleId);
            this.updateShipBuilderUI();
        }
    }

    renderShipPreview() {
        const canvas = this.elements.shipPreviewCanvas;
        const ctx = canvas.getContext('2d');
        const ship = this.game.playerShip;
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        
        ctx.fillStyle = '#00aaff';
        ctx.beginPath();
        ctx.moveTo(40, 0);
        ctx.lineTo(-30, -25);
        ctx.lineTo(-20, 0);
        ctx.lineTo(-30, 25);
        ctx.closePath();
        ctx.fill();
        
        ctx.fillStyle = '#0066aa';
        ctx.beginPath();
        ctx.arc(10, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        
        if (ship && ship.thrusting) {
            ctx.fillStyle = '#ff6600';
            ctx.beginPath();
            ctx.moveTo(-30, -10);
            ctx.lineTo(-50 - Math.random() * 20, 0);
            ctx.lineTo(-30, 10);
            ctx.closePath();
            ctx.fill();
        }
        
        ctx.restore();
    }

    openStationMenu(station) {
        this.elements.stationName.textContent = station.name;
        this.showMenu('stationMenu');
        this.updateStationUI(station);
    }

    updateStationUI(station) {
        this.updateTradeTab(station);
        this.updateRepairTab();
        this.updateMissionsTab();
        this.updateDiplomacyTab();
    }

    updateTradeTab(station) {
        const ship = this.game.playerShip;
        const economy = this.game.economicSystem;
        
        this.elements.tradeTab.innerHTML = '';
        
        for (const [resource, price] of Object.entries(economy.marketPrices)) {
            const div = document.createElement('div');
            div.className = 'trade-item';
            
            const trend = economy.getPriceTrend(resource);
            const trendIcon = trend > 0.05 ? '↑' : trend < -0.05 ? '↓' : '→';
            const trendColor = trend > 0.05 ? '#ff4444' : trend < -0.05 ? '#44ff44' : '#aaaaaa';
            
            const buyPrice = Math.floor(economy.getBuyPrice(resource, station));
            const sellPrice = Math.floor(economy.getSellPrice(resource, station));
            
            div.innerHTML = `
                <div class="item-info">
                    <strong>${resource}</strong>
                    <span style="color: ${trendColor}"> ${trendIcon}</span><br>
                    <small>买: ${buyPrice}¢ / 卖: ${sellPrice}¢</small>
                </div>
                <div class="item-actions">
                    <button class="trade-btn" data-action="buy" data-resource="${resource}">买</button>
                    <button class="trade-btn" data-action="sell" data-resource="${resource}">卖</button>
                </div>
            `;
            
            this.elements.tradeTab.appendChild(div);
        }
        
        this.elements.tradeTab.querySelectorAll('.trade-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const action = e.target.dataset.action;
                const resource = e.target.dataset.resource;
                
                if (action === 'buy') {
                    if (economy.buyResource(ship, resource, 10)) {
                        this.showNotification(`购买了 10 ${resource}`, 'success');
                        this.updateHUD();
                    } else {
                        this.showNotification('资金不足或货舱已满', 'danger');
                    }
                } else {
                    if (economy.sellResource(ship, resource, 10)) {
                        this.showNotification(`出售了 10 ${resource}`, 'success');
                        this.updateHUD();
                    } else {
                        this.showNotification('没有足够的货物', 'danger');
                    }
                }
                this.updateTradeTab(station);
            });
        });
    }

    updateRepairTab() {
        const ship = this.game.playerShip;
        
        this.elements.repairTab.innerHTML = `
            <h3>维修服务</h3>
            <p>船体: ${Math.floor(ship.hull)}/${Math.floor(ship.maxHull)}</p>
            <p>护盾: ${Math.floor(ship.shield)}/${Math.floor(ship.maxShield)}</p>
            <p>维修费用: ${Math.floor((ship.maxHull - ship.hull) * 2)}¢</p>
            <button class="menu-btn" id="repairBtn">完全维修</button>
        `;
        
        document.getElementById('repairBtn').addEventListener('click', () => {
            const cost = Math.floor((ship.maxHull - ship.hull) * 2);
            if (ship.credits >= cost) {
                ship.credits -= cost;
                ship.hull = ship.maxHull;
                ship.shield = ship.maxShield;
                this.showNotification('维修完成', 'success');
                this.updateHUD();
                this.updateRepairTab();
            } else {
                this.showNotification('资金不足', 'danger');
            }
        });
    }

    updateMissionsTab() {
        const missions = this.game.missionSystem.activeMissions;
        
        this.elements.missionsTab.innerHTML = '<h3>进行中的任务</h3>';
        
        if (missions.length === 0) {
            this.elements.missionsTab.innerHTML += '<p>没有进行中的任务</p>';
        } else {
            for (const mission of missions) {
                const div = document.createElement('div');
                div.className = 'trade-item';
                div.innerHTML = `
                    <div class="item-info">
                        <strong>${mission.title}</strong><br>
                        <small>${mission.description}</small><br>
                        <small>奖励: ${mission.rewards.credits}¢ + ${mission.rewards.reputation}声望</small>
                    </div>
                    <div class="item-actions">
                        <button class="trade-btn abandon-btn" data-id="${mission.id}">放弃</button>
                    </div>
                `;
                this.elements.missionsTab.appendChild(div);
            }
        }
        
        this.elements.missionsTab.querySelectorAll('.abandon-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const missionId = e.target.dataset.id;
                const mission = missions.find(m => m.id === missionId);
                if (mission) {
                    this.game.missionSystem.abandonMission(mission);
                    this.showNotification('任务已放弃', 'warning');
                    this.updateMissionsTab();
                }
            });
        });
    }

    updateDiplomacyTab() {
        const civEvo = this.game.civilizationEvolution;
        
        this.elements.diplomacyTab.innerHTML = '<h3>势力关系</h3>';
        
        for (const faction of civEvo.factions) {
            const standing = faction.getPlayerStanding();
            const div = document.createElement('div');
            div.className = 'trade-item';
            div.innerHTML = `
                <div class="item-info">
                    <strong style="color: ${faction.color}">${faction.name}</strong><br>
                    <small>${faction.ideology} · ${faction.traits.join(', ')}</small><br>
                    <small>声望: <span style="color: ${standing.color}">${standing.name}</span> (${Math.floor(faction.playerReputation)})</small>
                </div>
                <div class="item-actions">
                    <button class="trade-btn donate-btn" data-id="${faction.id}">捐赠</button>
                </div>
            `;
            this.elements.diplomacyTab.appendChild(div);
        }
        
        this.elements.diplomacyTab.querySelectorAll('.donate-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const factionId = e.target.dataset.id;
                const faction = civEvo.getFactionById(factionId);
                const ship = this.game.playerShip;
                
                if (ship.credits >= 1000) {
                    ship.credits -= 1000;
                    civEvo.playerActionImpact(faction, 'donate_credits');
                    this.showNotification(`向 ${faction.name} 捐赠了 1000¢`, 'success');
                    this.updateDiplomacyTab();
                    this.updateHUD();
                } else {
                    this.showNotification('资金不足', 'danger');
                }
            });
        });
    }

    drawMinimap() {
        const canvas = this.elements.minimap;
        const ctx = canvas.getContext('2d');
        const game = this.game;
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        ctx.fillStyle = '#001100';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const scale = 0.1;
        
        if (game.currentSystem) {
            const bodies = game.currentSystem.getCelestialBodies();
            for (const body of bodies) {
                const dx = (body.position.x - game.playerShip.position.x) * scale;
                const dy = (body.position.y - game.playerShip.position.y) * scale;
                
                if (Math.abs(dx) > centerX || Math.abs(dy) > centerY) continue;
                
                ctx.fillStyle = body.color || '#888';
                ctx.beginPath();
                ctx.arc(centerX + dx, centerY + dy, Math.max(2, body.radius * scale), 0, Math.PI * 2);
                ctx.fill();
            }
        }
        
        for (const ship of game.ships) {
            if (ship === game.playerShip || ship.isDestroyed || ship.hull <= 0) continue;
            
            const dx = (ship.position.x - game.playerShip.position.x) * scale;
            const dy = (ship.position.y - game.playerShip.position.y) * scale;
            
            if (Math.abs(dx) > centerX || Math.abs(dy) > centerY) continue;
            
            const faction = game.civilizationEvolution.getFactionById(ship.factionId);
            ctx.fillStyle = faction ? faction.color : '#ff0000';
            ctx.fillRect(centerX + dx - 2, centerY + dy - 2, 4, 4);
        }
        
        ctx.fillStyle = '#00ff00';
        ctx.beginPath();
        ctx.arc(centerX, centerY, 4, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(game.playerShip.angle);
        ctx.fillStyle = '#00ff00';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
}
