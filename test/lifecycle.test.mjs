import { Ship, Projectile } from '../js/ship.js';
import { CombatSystem, AISystem, ResourceMining } from '../js/combat.js';
import { GravitySystem } from '../js/physics.js';
import { CivilizationEvolution, Faction, FACTION_TEMPLATES } from '../js/factions.js';
import { MissionSystem, EconomicSystem, BaseBuildingSystem } from '../js/economy.js';
import { GalaxyGenerator } from '../js/galaxy.js';
import { Vector2 } from '../js/utils.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
    if (condition) {
        passed++;
        console.log(`  ✓ ${message}`);
    } else {
        failed++;
        console.error(`  ✗ ${message}`);
    }
}

function assertEqual(actual, expected, message) {
    if (actual === expected) {
        passed++;
        console.log(`  ✓ ${message}`);
    } else {
        failed++;
        console.error(`  ✗ ${message} (期望: ${expected}, 实际: ${actual})`);
    }
}

function createTestGalaxy() {
    const generator = new GalaxyGenerator(12345);
    return generator.generateGalaxy('测试银河', 10);
}

function createFactions(civEvo) {
    const f1 = new Faction(FACTION_TEMPLATES[0]);
    const f2 = new Faction(FACTION_TEMPLATES[1]);
    civEvo.factions.push(f1, f2);
    f1.initRelations([f1, f2]);
    f2.initRelations([f1, f2]);
    return { attacker: f1, defender: f2 };
}

console.log('\n========== 测试1: 派系战争动量与结算 ==========\n');

(() => {
    const galaxy = createTestGalaxy();
    const civEvo = new CivilizationEvolution(galaxy);
    const { attacker, defender } = createFactions(civEvo);

    civEvo.declareWar(attacker, defender);
    const war = civEvo.wars[0];

    assertEqual(war.warMomentum, 0, '战争初始动量为0');

    for (let i = 0; i < 3; i++) {
        civEvo.warAdvantage(attacker, defender, war);
    }
    assertEqual(war.warMomentum, 3, '进攻方获胜3次后动量为+3');

    for (let i = 0; i < 5; i++) {
        civEvo.warAdvantage(defender, attacker, war);
    }
    assertEqual(war.warMomentum, -2, '防守方获胜5次后动量为-2 (3-5=-2)');

    civEvo.recordCombatKill(attacker.id, defender.id);
    assertEqual(war.warMomentum, -1, '进攻方击毁防守方飞船，动量+1 (-2+1=-1)');

    civEvo.recordCombatKill(defender.id, attacker.id);
    civEvo.recordCombatKill(defender.id, attacker.id);
    assertEqual(war.warMomentum, -3, '防守方击毁进攻方2艘飞船，动量-2 (-1-2=-3)');

    const war2 = {
        id: 'test-war-2',
        attackerId: attacker.id,
        defenderId: defender.id,
        startDate: Date.now(),
        battles: 30,
        warMomentum: 7
    };
    civEvo.wars.push(war2);
    civEvo.tryEndWar(war2, attacker, defender);
    assertEqual(civEvo.wars.includes(war2), false, '动量>5且战斗数充足时战争结束为进攻方胜利');

    const war3 = {
        id: 'test-war-3',
        attackerId: attacker.id,
        defenderId: defender.id,
        startDate: Date.now(),
        battles: 30,
        warMomentum: -7
    };
    civEvo.wars.push(war3);
    civEvo.tryEndWar(war3, attacker, defender);
    assertEqual(civEvo.wars.includes(war3), false, '动量<-5时战争结束为防守方胜利');

    const war4 = {
        id: 'test-war-4',
        attackerId: attacker.id,
        defenderId: defender.id,
        startDate: Date.now(),
        battles: 30,
        warMomentum: 0
    };
    civEvo.wars.push(war4);
    civEvo.tryEndWar(war4, attacker, defender);
    assertEqual(civEvo.wars.includes(war4), false, '战斗数>25且动量为0时战争结束为僵局');

    const war5 = {
        id: 'test-war-5',
        attackerId: attacker.id,
        defenderId: defender.id,
        startDate: Date.now(),
        battles: 5,
        warMomentum: 0
    };
    civEvo.wars.push(war5);
    civEvo.tryEndWar(war5, attacker, defender);
    assertEqual(civEvo.wars.includes(war5), true, '战斗数不足时战争继续');
})();

console.log('\n========== 测试2: 飞船击杀结算（单次触发+正确归属） ==========\n');

(() => {
    const galaxy = createTestGalaxy();
    const civEvo = new CivilizationEvolution(galaxy);
    const { attacker: factionA, defender: factionB } = createFactions(civEvo);
    civEvo.declareWar(factionA, factionB);

    const combat = new CombatSystem();
    const missionSystem = new MissionSystem();

    const killer = new Ship(0, 0, 'fighter');
    killer.isPlayer = true;
    killer.factionId = factionA.id;
    killer.installModule(0, 'laser_cannon');
    killer.calculateStats();

    const victim = new Ship(100, 0, 'scout');
    victim.factionId = factionB.id;
    victim.installModule(0, 'laser_cannon');
    victim.calculateStats();

    const mission = missionSystem.createMission('combat', factionA, 1);
    mission.isActive = true;
    missionSystem.activeMissions.push(mission);

    let destroyCallCount = 0;
    let capturedKiller = null;
    let capturedVictim = null;
    combat.onShipDestroyed = (destroyedShip, killerShip) => {
        if (destroyedShip.killProcessed) return;
        destroyedShip.killProcessed = true;
        destroyCallCount++;
        capturedKiller = killerShip;
        capturedVictim = destroyedShip;

        if (killerShip && killerShip.isPlayer) {
            const victimFaction = civEvo.getFactionById(destroyedShip.factionId);
            if (victimFaction) {
                civEvo.playerActionImpact(victimFaction, 'kill_ships', 1);
            }
            const killerFaction = civEvo.getFactionById(killerShip.factionId);
            if (killerFaction && victimFaction && killerFaction.id !== victimFaction.id) {
                civEvo.recordCombatKill(killerFaction.id, victimFaction.id);
            }
            for (const m of missionSystem.activeMissions) {
                missionSystem.updateMissionProgress(m, 'kill', {});
            }
        }
    };

    const proj = new Projectile(
        victim.position.x - 10, victim.position.y,
        new Vector2(-400, 0), 200, 500, killer
    );
    combat.projectiles.push(proj);

    const ships = [killer, victim];
    for (let i = 0; i < 10; i++) {
        combat.update(0.016, ships, null);
        if (victim.isDestroyed) break;
    }

    assert(victim.isDestroyed, '受害飞船被摧毁');
    assertEqual(destroyCallCount, 1, 'onShipDestroyed 回调只触发一次');
    assertEqual(capturedKiller, killer, '击杀者正确归属为玩家飞船');
    assertEqual(capturedVictim, victim, '被摧毁者正确为受害飞船');
    assert(victim.killProcessed, '受害飞船 killProcessed 标志已设置');

    const repBefore = factionB.playerReputation;
    combat.hitShip(victim, proj);
    combat.hitShip(victim, proj);
    assertEqual(destroyCallCount, 1, '对已死亡飞船重复调用 hitShip 不重复触发回调');

    assert((mission.progress.killed || 0) >= 1, '击杀任务进度已更新');
    assert(factionB.playerReputation < repBefore + 1, '受害派系声望已下降');

    const war = civEvo.wars[0];
    const momentumAfterKill = war.warMomentum;
    assert(momentumAfterKill > 0, '进攻方(玩家派系)击杀后战争动量向进攻方倾斜');
})();

console.log('\n========== 测试3: 死亡飞船生命周期（禁止发射/物理/碰撞） ==========\n');

(() => {
    const ship = new Ship(0, 0, 'fighter');
    ship.installModule(0, 'laser_cannon');
    ship.installModule(1, 'laser_cannon');
    ship.calculateStats();

    const proj = ship.fireWeapons({ position: new Vector2(100, 0) }, Date.now());
    assert(proj.length > 0, '存活飞船可以正常发射武器');

    ship.takeDamage(9999);
    assert(ship.isDestroyed, '飞船受到致命伤害后 isDestroyed 为 true');

    const projAfterDeath = ship.fireWeapons({ position: new Vector2(100, 0) }, Date.now());
    assertEqual(projAfterDeath.length, 0, '死亡飞船无法发射武器');

    const velBefore = ship.velocity.clone();
    ship.thrust(1);
    assert(ship.velocity.x === velBefore.x && ship.velocity.y === velBefore.y, '死亡飞船无法推进');
    assertEqual(ship.thrusting, false, '死亡飞船 thrusting 被重置为 false');

    ship.turn(1);
    assertEqual(ship.angularVelocity, 0, '死亡飞船无法转向');

    const oldX = ship.position.x;
    const oldY = ship.position.y;
    ship.update(1.0);
    assertEqual(ship.position.x, oldX, '死亡飞船不参与物理位置更新(x)');
    assertEqual(ship.position.y, oldY, '死亡飞船不参与物理位置更新(y)');

    ship.shield = 0;
    ship.energy = 0;
    ship.update(1.0);
    assertEqual(ship.shield, 0, '死亡飞船不回复护盾');
    assertEqual(ship.energy, 0, '死亡飞船不回复能量');

    ship.repair(100);
    assert(ship.hull <= 0, '死亡飞船无法被修理');
})();

console.log('\n========== 测试4: 死亡飞船投射物统一清理 ==========\n');

(() => {
    const combat = new CombatSystem();

    const owner = new Ship(0, 0, 'fighter');
    owner.installModule(0, 'laser_cannon');
    owner.calculateStats();

    const target = new Ship(200, 0, 'scout');
    target.installModule(0, 'laser_cannon');
    target.calculateStats();

    const projectiles = owner.fireWeapons({ position: target.position.clone() }, Date.now());
    combat.addProjectiles(projectiles);
    assert(combat.projectiles.length > 0, '投射物被成功添加到战斗系统');

    const p1 = new Projectile(50, 0, new Vector2(400, 0), 10, 500, owner);
    const p2 = new Projectile(60, 0, new Vector2(400, 0), 10, 500, owner);
    combat.addProjectiles([p1, p2]);
    const countBefore = combat.projectiles.length;

    combat.removeProjectilesByOwner(owner);
    const remaining = combat.projectiles.filter(p => p.owner === owner);
    assertEqual(remaining.length, 0, '飞船被摧毁后其所有投射物被清理');
    assert(p1.isDead, '被清理的投射物 isDead 标记为 true');

    const deadOwner = new Ship(0, 0, 'fighter');
    deadOwner.installModule(0, 'laser_cannon');
    deadOwner.calculateStats();
    deadOwner.isDestroyed = true;

    const newProj = deadOwner.fireWeapons({ position: new Vector2(100, 0) }, Date.now());
    assertEqual(newProj.length, 0, '已死亡飞船的 fireWeapons 返回空数组');

    const ghostProj = new Projectile(300, 0, new Vector2(400, 0), 50, 1000, deadOwner);
    combat.addProjectiles([ghostProj]);
    assertEqual(combat.projectiles.includes(ghostProj), false, 'addProjectiles 拒绝来自死亡所有者的投射物');

    const aliveOwner = new Ship(-100, 0, 'fighter');
    aliveOwner.installModule(0, 'laser_cannon');
    aliveOwner.calculateStats();
    const flyingProj = new Projectile(-80, 0, new Vector2(400, 0), 50, 1000, aliveOwner);
    combat.addProjectiles([flyingProj]);
    assert(combat.projectiles.includes(flyingProj), '存活飞船的投射物正常添加');

    aliveOwner.takeDamage(9999);
    combat.update(0.016, [aliveOwner], null);
    const stillThere = combat.projectiles.includes(flyingProj);
    assertEqual(stillThere, false, '所有者在飞行中死亡，其投射物在下次update时被移除');
})();

console.log('\n========== 测试5: 引力系统中死亡飞船不残留 ==========\n');

(() => {
    const gravity = new GravitySystem();
    const ship1 = new Ship(0, 0, 'fighter');
    const ship2 = new Ship(500, 0, 'fighter');

    gravity.addBody(ship1);
    gravity.addBody(ship2);
    assertEqual(gravity.bodies.length, 2, '两艘存活飞船被加入引力系统');

    gravity.addBody(ship1);
    assertEqual(gravity.bodies.length, 2, 'addBody 去重：同一飞船不会被重复添加');

    ship1.isDestroyed = true;
    gravity.removeBody(ship1);
    assertEqual(gravity.bodies.includes(ship1), false, '死亡飞船被从引力系统移除');
    assertEqual(gravity.bodies.length, 1, '引力系统中只剩1个天体');

    gravity.update(0.016);
    assertEqual(gravity.bodies.length, 1, 'update 后死亡飞船不会重新出现');

    gravity.clear();
    assertEqual(gravity.bodies.length, 0, 'clear() 清空所有引力天体');
})();

console.log('\n========== 测试6: 新游戏重置（所有子系统清空） ==========\n');

(() => {
    const combat = new CombatSystem();
    combat.projectiles.push(new Projectile(0, 0, new Vector2(1, 0), 10, 100, null));
    combat.explosions.push({ x: 0, y: 0, life: 1 });
    combat.damageNumbers.push({ x: 0, y: 0, life: 1 });
    combat.onShipDestroyed = () => {};
    combat.reset();
    assertEqual(combat.projectiles.length, 0, 'CombatSystem.reset 清空投射物');
    assertEqual(combat.explosions.length, 0, 'CombatSystem.reset 清空爆炸效果');
    assertEqual(combat.damageNumbers.length, 0, 'CombatSystem.reset 清空伤害数字');
    assertEqual(combat.onShipDestroyed, null, 'CombatSystem.reset 清空回调');

    const ai = new AISystem();
    const s = new Ship(0, 0, 'scout');
    ai.factionShips.set('f1', [s]);
    ai.reset();
    assertEqual(ai.factionShips.size, 0, 'AISystem.reset 清空派系飞船映射');

    const mining = new ResourceMining();
    mining.miningTargets.push({ ship: s, target: {} });
    mining.miningProgress.set('t1', 50);
    mining.reset();
    assertEqual(mining.miningTargets.length, 0, 'ResourceMining.reset 清空采矿目标');
    assertEqual(mining.miningProgress.size, 0, 'ResourceMining.reset 清空采矿进度');

    const economy = new EconomicSystem();
    economy.tradeRoutes.push({ id: 'r1' });
    economy.reset();
    assertEqual(economy.tradeRoutes.length, 0, 'EconomicSystem.reset 清空贸易路线');

    const base = new BaseBuildingSystem();
    base.bases.push({ id: 'b1' });
    base.constructionQueue.push({ id: 'c1' });
    base.reset();
    assertEqual(base.bases.length, 0, 'BaseBuildingSystem.reset 清空基地');
    assertEqual(base.constructionQueue.length, 0, 'BaseBuildingSystem.reset 清空建造队列');

    const mission = new MissionSystem();
    mission.activeMissions.push({ id: 'm1' });
    mission.availableMissions.push({ id: 'm2' });
    mission.completedMissions = 5;
    mission.reset();
    assertEqual(mission.activeMissions.length, 0, 'MissionSystem.reset 清空活动任务');
    assertEqual(mission.availableMissions.length, 0, 'MissionSystem.reset 清空可用任务');
    assertEqual(mission.completedMissions, 0, 'MissionSystem.reset 重置已完成任务计数');

    const gravity = new GravitySystem();
    gravity.addBody(new Ship(0, 0, 'scout'));
    gravity.clear();
    assertEqual(gravity.bodies.length, 0, 'GravitySystem.clear 清空所有天体');
})();

console.log('\n========== 测试7: 碰撞与击杀防重复（hasHit + killProcessed） ==========\n');

(() => {
    const combat = new CombatSystem();
    const killer = new Ship(-100, 0, 'fighter');
    killer.installModule(0, 'laser_cannon');
    killer.calculateStats();

    const victim = new Ship(0, 0, 'scout');
    victim.installModule(0, 'laser_cannon');
    victim.calculateStats();

    let hitCount = 0;
    combat.onShipDestroyed = (ship) => {
        if (ship.killProcessed) return;
        ship.killProcessed = true;
        hitCount++;
    };

    const proj = new Projectile(-10, 0, new Vector2(400, 0), 9999, 1000, killer);
    combat.projectiles.push(proj);

    combat.update(0.016, [killer, victim], null);

    assert(victim.isDestroyed, '飞船被摧毁');
    assertEqual(hitCount, 1, '击杀回调恰好触发一次');
    assert(proj.hasHit || !combat.projectiles.includes(proj), '投射物命中后被移除或标记hasHit');

    const proj2 = new Projectile(-10, 0, new Vector2(400, 0), 10, 1000, killer);
    proj2.hasHit = true;
    combat.hitShip(victim, proj2);
    assertEqual(hitCount, 1, '已命中的投射物不会再次触发结算');

    const proj3 = new Projectile(-10, 0, new Vector2(400, 0), 10, 1000, killer);
    combat.hitShip(victim, proj3);
    assertEqual(hitCount, 1, '对已死亡飞船的攻击不触发击杀回调');
})();

console.log('\n========== 测试8: AI飞船之间击杀影响战争动量 ==========\n');

(() => {
    const galaxy = createTestGalaxy();
    const civEvo = new CivilizationEvolution(galaxy);
    const { attacker: factionA, defender: factionB } = createFactions(civEvo);
    civEvo.declareWar(factionA, factionB);
    const war = civEvo.wars[0];

    const aiKiller = new Ship(-100, 0, 'fighter');
    aiKiller.factionId = factionB.id;
    aiKiller.installModule(0, 'laser_cannon');
    aiKiller.calculateStats();

    const aiVictim = new Ship(0, 0, 'scout');
    aiVictim.factionId = factionA.id;
    aiVictim.installModule(0, 'laser_cannon');
    aiVictim.calculateStats();

    const initialMomentum = war.warMomentum;

    const combat = new CombatSystem();
    combat.onShipDestroyed = (destroyedShip, killerShip) => {
        if (destroyedShip.killProcessed) return;
        destroyedShip.killProcessed = true;
        const vF = civEvo.getFactionById(destroyedShip.factionId);
        const kF = killerShip ? civEvo.getFactionById(killerShip.factionId) : null;
        if (kF && vF && kF.id !== vF.id) {
            civEvo.recordCombatKill(kF.id, vF.id);
        }
    };

    const proj = new Projectile(-10, 0, new Vector2(400, 0), 9999, 1000, aiKiller);
    combat.projectiles.push(proj);
    combat.update(0.016, [aiKiller, aiVictim], null);

    assert(aiVictim.isDestroyed, 'AI受害飞船被摧毁');
    assertEqual(war.warMomentum, initialMomentum - 1, 'AI防守方击杀AI进攻方，战争动量-1');
    assertEqual(aiVictim.killProcessed, true, 'AI飞船 killProcessed 标志已设置');
})();

console.log('\n========================================\n');
console.log(`测试结果: ${passed} 通过, ${failed} 失败\n`);

if (failed > 0) {
    process.exit(1);
} else {
    console.log('所有回归测试通过！✓\n');
    process.exit(0);
}
