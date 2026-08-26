import { GravitySystem, CelestialBody } from '../js/physics.js';
import { Ship, Projectile } from '../js/ship.js';
import { CombatSystem } from '../js/combat.js';
import { CivilizationEvolution } from '../js/factions.js';
import { MissionSystem } from '../js/economy.js';
import { Vector2 } from '../js/utils.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
    if (condition) {
        passed++;
        console.log(`  ✅ ${message}`);
    } else {
        failed++;
        console.error(`  ❌ ${message}`);
    }
}

function withStubbedRandom(value, fn) {
    const original = Math.random;
    Math.random = () => value;
    try {
        fn();
    } finally {
        Math.random = original;
    }
}

function createCiv(numFactions = 2) {
    const civ = new CivilizationEvolution({ starSystems: [] });
    civ.initializeFactions(numFactions);
    return civ;
}

function runWarToEnd(civ, war) {
    const results = [];
    const originalEndWar = civ.endWar.bind(civ);
    civ.endWar = (w, result) => {
        results.push(result);
        originalEndWar(w, result);
    };

    let guard = 0;
    while (civ.wars.includes(war) && guard < 200) {
        civ.processWar(war);
        guard++;
    }

    return results[0];
}

console.log('\n=== 场景1：派系战争动量与结算 ===');

{
    const civ = createCiv(2);
    const attacker = civ.factions[0];
    const defender = civ.factions[1];
    defender.militaryPower = 100000;

    withStubbedRandom(0.5, () => {
        civ.declareWar(attacker, defender);
        const war = civ.wars[0];

        const result = runWarToEnd(civ, war);
        assert(result === 'defender', `防守方压倒性强势且连胜时，战争结算为防守方胜利（实际: ${result}）`);
        assert(!civ.wars.includes(war), '战争结束后已从战争列表移除');
    });
}

{
    const civ = createCiv(2);
    const attacker = civ.factions[0];
    const defender = civ.factions[1];
    attacker.militaryPower = 100000;

    withStubbedRandom(0.5, () => {
        civ.declareWar(attacker, defender);
        const war = civ.wars[0];

        const result = runWarToEnd(civ, war);
        assert(result === 'attacker', `进攻方压倒性强势且连胜时，战争结算为进攻方胜利（实际: ${result}）`);
    });
}

{
    const civ = createCiv(2);
    const attacker = civ.factions[0];
    const defender = civ.factions[1];

    withStubbedRandom(0.5, () => {
        civ.declareWar(attacker, defender);
        const war = civ.wars[0];

        const result = runWarToEnd(civ, war);
        assert(result === 'draw', `双方势均力敌、战斗均无优势时，战争结算为僵局（实际: ${result}）`);
        assert(war.battles > 15, `僵局需要足够多的战斗场次（实际: ${war.battles}）`);
    });
}

{
    const civ = createCiv(2);
    const attacker = civ.factions[0];
    const defender = civ.factions[1];
    civ.declareWar(attacker, defender);
    const war = civ.wars[0];

    const attackerShip = new Ship(0, 0, 'fighter');
    attackerShip.factionId = attacker.id;
    const defenderShip = new Ship(100, 0, 'fighter');
    defenderShip.factionId = defender.id;

    civ.recordShipKill(defenderShip, attackerShip);
    assert(war.warMomentum === -1, `防守方击杀进攻方飞船，动量向防守方倾斜（实际: ${war.warMomentum}）`);

    civ.recordShipKill(attackerShip, defenderShip);
    civ.recordShipKill(attackerShip, defenderShip);
    assert(war.warMomentum === 1, `进攻方连续击杀两次，动量反转为进攻方（实际: ${war.warMomentum}）`);

    const relBefore = attacker.relations[defender.id].value;
    civ.recordShipKill(attackerShip, defenderShip);
    assert(attacker.relations[defender.id].value < relBefore, '交战击杀使派系关系恶化');
}

console.log('\n=== 场景2：击杀结算（任务/声望/战争）只触发一次 ===');

{
    const civ = createCiv(2);
    const faction = civ.factions[0];

    const killer = new Ship(0, 0, 'fighter');
    killer.isPlayer = true;
    const victim = new Ship(50, 0, 'fighter');
    victim.factionId = faction.id;

    const combat = new CombatSystem();
    const repBefore = faction.playerReputation;
    combat.hitShip(victim, { damage: 9999, owner: killer });

    assert(victim.isDead === true, '被摧毁飞船标记为 isDead');
    assert(combat.killEvents.length === 1, '摧毁产生且仅产生 1 个击杀事件');

    combat.hitShip(victim, { damage: 9999, owner: killer });
    assert(combat.killEvents.length === 1, '对已死亡飞船重复命中不再产生击杀事件');

    const events = combat.drainKillEvents();
    assert(events.length === 1 && events[0].victim === victim && events[0].killer === killer, '击杀事件携带正确的死者与击杀者');
    assert(combat.drainKillEvents().length === 0, '击杀事件被取出后队列清空，不重复结算');

    civ.playerActionImpact(faction, 'kill_ships', 1);
    assert(faction.playerReputation === repBefore - 10, '玩家击杀正确扣除对应派系声望');
}

{
    const civ = createCiv(2);
    const attacker = civ.factions[0];
    const defender = civ.factions[1];
    civ.declareWar(attacker, defender);
    const war = civ.wars[0];

    const attackerShip = new Ship(0, 0, 'fighter');
    attackerShip.factionId = attacker.id;
    const victimShip = new Ship(80, 0, 'fighter');
    victimShip.factionId = defender.id;

    const combat = new CombatSystem();
    const dir = victimShip.position.sub(attackerShip.position).normalize();
    const projectile = new Projectile(
        victimShip.position.x - dir.x * 16,
        victimShip.position.y - dir.y * 16,
        dir.mul(400),
        9999,
        500,
        attackerShip
    );
    combat.addProjectiles([projectile]);

    combat.update(0.01, [attackerShip, victimShip], new GravitySystem());

    assert(victimShip.isDead, '战斗更新中投射物击毁 AI 飞船');
    assert(combat.projectiles.length === 0, '命中的投射物被移除');
    const events = combat.drainKillEvents();
    assert(events.length === 1, '战斗击毁产生 1 个击杀事件');

    civ.recordShipKill(events[0].killer, events[0].victim);
    assert(war.warMomentum === 1, 'AI 击杀按击杀者派系身份计入战争动量');
}

{
    const civ = createCiv(2);
    const faction = civ.factions[0];
    const missions = new MissionSystem();

    const combatMission = missions.createMission('combat', faction, 1);
    missions.acceptMission(combatMission, null);

    assert(missions.updateMissionProgress(combatMission, 'kill', {}) === false, '第1次击杀：任务未完成');
    assert(missions.updateMissionProgress(combatMission, 'kill', {}) === false, '第2次击杀：任务未完成');
    assert(missions.updateMissionProgress(combatMission, 'kill', {}) === true, '第3次击杀：任务完成并返回 true');
    assert(combatMission.progress.killed === 3, '击杀进度准确累计为 3');
    assert(combatMission.isActive === false, '完成的任务已失活');
    assert(missions.activeMissions.length === 0, '完成的任务从进行中列表移除');
    assert(missions.completedMissions === 1, '完成任务计数 +1');
    assert(missions.updateMissionProgress(combatMission, 'kill', {}) === false, '对已完成任务再次上报不重复结算');

    const miningMission = missions.createMission('mining', faction, 1);
    missions.acceptMission(miningMission, null);
    assert(missions.updateMissionProgress(miningMission, 'kill', {}) === false, '非战斗任务不被击杀事件推进');
}

{
    const civ = createCiv(2);
    const f1 = civ.factions[0];
    const f2 = civ.factions[1];

    const sameFactionKiller = new Ship(0, 0, 'scout');
    sameFactionKiller.factionId = f1.id;
    const sameFactionVictim = new Ship(30, 0, 'scout');
    sameFactionVictim.factionId = f1.id;

    const warsBefore = civ.wars.length;
    civ.recordShipKill(sameFactionKiller, sameFactionVictim);
    civ.recordShipKill(null, sameFactionVictim);
    assert(true, '同派系/无派系击杀不会抛错');
    assert(civ.wars.length === warsBefore, '同派系击杀不凭空创建战争');
}

console.log('\n=== 场景3：死亡飞船物理清理与新局对象隔离 ===');

{
    const gravity = new GravitySystem();
    const ship = new Ship(0, 0, 'corvette');
    const star = new CelestialBody(500, 0, 2000, 50, 'star');

    gravity.addBody(star);
    gravity.addBody(ship);
    gravity.addBody(ship);
    assert(gravity.bodies.length === 2, '重复添加同一飞船不会在引力系统中产生重复实体');

    ship.isDead = true;
    ship.hull = 0;
    gravity.removeBody(ship);
    assert(!gravity.bodies.includes(ship), '被摧毁飞船已从引力系统移除');

    const posBefore = ship.position.clone();
    gravity.update(0.1);
    assert(ship.position.x === posBefore.x && ship.position.y === posBefore.y, '死亡飞船不再参与物理运动');
}

{
    const gravity = new GravitySystem();
    const combat = new CombatSystem();

    const killer = new Ship(0, 0, 'fighter');
    const victim = new Ship(60, 0, 'fighter');
    const star = new CelestialBody(0, 800, 2000, 50, 'star');

    gravity.addBody(star);
    gravity.addBody(killer);
    gravity.addBody(victim);

    const dir = victim.position.sub(killer.position).normalize();
    const projectile = new Projectile(
        victim.position.x - dir.x * 16,
        victim.position.y - dir.y * 16,
        dir.mul(400),
        9999,
        500,
        killer
    );
    combat.addProjectiles([projectile]);

    for (let frame = 0; frame < 5; frame++) {
        combat.update(0.016, [killer, victim], gravity);
        for (const event of combat.drainKillEvents()) {
            gravity.removeBody(event.victim);
            for (const p of combat.projectiles) {
                if (p.owner === event.victim) p.isDead = true;
            }
        }
        gravity.update(0.016);
    }

    assert(!gravity.bodies.includes(victim), '多帧运行后死亡飞船不残留在引力系统中');
    assert(gravity.bodies.includes(killer), '存活飞船继续参与引力计算');
    assert(gravity.bodies.includes(star), '天体不受影响');

    const victimPos = victim.position.clone();
    gravity.update(0.5);
    assert(victim.position.x === victimPos.x && victim.position.y === victimPos.y, '长时间运行后死亡飞船不再运动、不吸引其他天体');
}

{
    const oldGravity = new GravitySystem();
    const oldCombat = new CombatSystem();
    const oldShip = new Ship(0, 0, 'scout');
    oldGravity.addBody(oldShip);
    oldCombat.addProjectiles([new Projectile(0, 0, new Vector2(1, 1), 10, 500, oldShip)]);

    assert(oldGravity.bodies.length === 1 && oldCombat.projectiles.length === 1, '前置：旧局存在实体');

    const newGravity = new GravitySystem();
    const newCombat = new CombatSystem();
    assert(newGravity.bodies.length === 0, '新游戏：新引力系统不含任何旧天体/旧飞船');
    assert(newCombat.projectiles.length === 0 && newCombat.explosions.length === 0 && newCombat.killEvents.length === 0, '新游戏：新战斗系统不含旧投射物/爆炸/击杀事件');
    assert(!newGravity.bodies.includes(oldShip), '新游戏：旧飞船对象不污染新引力系统');

    const newShip = new Ship(10, 10, 'scout');
    newGravity.addBody(newShip);
    assert(oldGravity.bodies.includes(oldShip) && !oldGravity.bodies.includes(newShip), '新旧局系统实例完全隔离');
}

{
    const gravity = new GravitySystem();
    gravity.addBody(new Ship(0, 0, 'scout'));
    gravity.addBody(new Ship(100, 0, 'scout'));
    assert(gravity.bodies.length === 2, '前置：引力系统中有实体');
    gravity.clear();
    assert(gravity.bodies.length === 0, 'clear() 清空引力系统全部实体');
}

console.log(`\n=== 结果：${passed} 通过，${failed} 失败 ===\n`);
if (failed > 0) {
    process.exit(1);
}
