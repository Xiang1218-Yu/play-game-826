/**
 * Game/UI 层集成测试
 *
 * 使用最小 DOM/Canvas 桩在 Node 中运行真实的 Game 类（含 UIManager、
 * GravitySystem、CombatSystem、AISystem、CivilizationEvolution 全链路），
 * 覆盖：
 *  - 连续两次 startNewGame（模拟反复点击“新游戏”）后旧对象不污染新局
 *  - gameLoop 单实例（不会因重复开局启动多个 rAF 循环）
 *  - 玩家击杀完整流程：投射物命中 -> 击杀事件 -> 声望/任务结算 ->
 *    飞船从 ships 与引力系统移除 -> 死者投射物/采矿目标清理
 *  - AI 派系击杀完整流程：战争动量按击杀者派系变化，玩家声望不受影响
 *  - 长时间运行后死亡飞船不残留在引力系统、状态稳定
 */

// ---------- 最小 DOM / 浏览器环境桩 ----------

function makeFakeCanvasContext() {
    const target = { canvas: { width: 200, height: 200 } };
    return new Proxy(target, {
        get(t, prop) {
            if (prop in t) return t[prop];
            if (prop === 'createRadialGradient' || prop === 'createLinearGradient') {
                return () => ({ addColorStop() {} });
            }
            if (prop === 'measureText') return () => ({ width: 10 });
            return () => {};
        },
        set(t, prop, val) {
            t[prop] = val;
            return true;
        }
    });
}

function makeFakeElement(id) {
    const classes = new Set();
    return {
        id,
        style: {},
        dataset: {},
        width: 300,
        height: 300,
        _children: [],
        classList: {
            add: (c) => classes.add(c),
            remove: (c) => classes.delete(c),
            contains: (c) => classes.has(c),
            toggle: (c, force) => {
                if (force === true || (force === undefined && !classes.has(c))) classes.add(c);
                else classes.delete(c);
            }
        },
        addEventListener() {},
        removeEventListener() {},
        appendChild(child) { this._children.push(child); return child; },
        removeChild() {},
        querySelectorAll() { return []; },
        querySelector() { return makeFakeElement('child-of-' + id); },
        getContext() { return makeFakeCanvasContext(); },
        focus() {},
        click() {}
    };
}

function installDomStubs() {
    const elements = new Map();

    globalThis.window = globalThis;
    globalThis.innerWidth = 1280;
    globalThis.innerHeight = 720;
    globalThis.addEventListener = () => {};
    globalThis.removeEventListener = () => {};
    globalThis.requestAnimationFrame = () => 0;
    globalThis.cancelAnimationFrame = () => {};

    globalThis.document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, makeFakeElement(id));
            return elements.get(id);
        },
        createElement(tag) { return makeFakeElement(tag); },
        querySelector() { return makeFakeElement('querySelector-result'); },
        querySelectorAll() { return []; }
    };
}

installDomStubs();

const { Game } = await import('../js/game.js');
const { Ship, Projectile } = await import('../js/ship.js');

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

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function fireProjectileAt(game, owner, target, damage = 300) {
    const dir = target.position.sub(owner.position).normalize();
    const projectile = new Projectile(
        target.position.x - dir.x * 16,
        target.position.y - dir.y * 16,
        dir.mul(400),
        damage,
        500,
        owner
    );
    game.combatSystem.addProjectiles([projectile]);
}

function runFrames(game, n) {
    for (let i = 0; i < n; i++) {
        game.update(0.016);
    }
}

function spawnEnemyShip(game, faction, offsetX) {
    const ship = new Ship(
        game.playerShip.position.x + offsetX,
        game.playerShip.position.y + 20,
        'fighter'
    );
    ship.factionId = faction.id;
    game.ships.push(ship);
    game.gravitySystem.addBody(ship);
    return ship;
}

console.log('\n=== 集成测试1：Game 初始化与 UI 装配 ===');

const game = new Game();
game.init();

assert(game.ui !== null, 'UIManager 随 Game 完成初始化');
assert(game.gravitySystem.bodies.length === 0, '开局前引力系统为空');

game.startNewGame();

assert(game.isRunning === true, '新游戏启动后 isRunning 为 true');
assert(game.playerShip !== null && game.playerShip.isPlayer, '玩家飞船已创建');
assert(game.ships.length === 9, `初始舰队为玩家 + 8 艘 AI（实际: ${game.ships.length}）`);
assert(game.currentSystem !== null && game.galaxy !== null, '星系与当前星区已生成');
assert(game.civilizationEvolution.factions.length === 4, '4 个派系已初始化');

const celestialCount = game.currentSystem.getCelestialBodies().length;
assert(
    game.gravitySystem.bodies.length === celestialCount + game.ships.length,
    `引力系统包含全部天体 + 全部飞船（天体 ${celestialCount} + 飞船 ${game.ships.length}）`
);

for (const ship of game.ships) {
    if (!ship.isPlayer) ship.ai = null;
}

console.log('\n=== 集成测试2：玩家击杀完整链路（声望/任务/清理只结算一次）===');

const civ = game.civilizationEvolution;
const victimFaction = civ.factions[0];

const mission = game.missionSystem.createMission('combat', victimFaction, 1);
game.missionSystem.acceptMission(mission, game.playerShip);
assert(game.missionSystem.activeMissions.length === 1, '战斗任务已接取');

const repBefore = victimFaction.playerReputation;
const creditsBefore = game.playerShip.credits;

const enemies = [];
for (let i = 0; i < 3; i++) {
    enemies.push(spawnEnemyShip(game, victimFaction, 70 + i * 90));
}

for (const enemy of enemies) {
    game.resourceMining.miningTargets.push({
        ship: enemy,
        target: game.currentSystem.planets[0]
    });
}

const strayProjectile = new Projectile(
    enemies[0].position.x,
    enemies[0].position.y,
    enemies[0].position.sub(game.playerShip.position).normalize().mul(400),
    10, 500, enemies[0]
);
game.combatSystem.addProjectiles([strayProjectile]);

for (const enemy of enemies) {
    fireProjectileAt(game, game.playerShip, enemy);
    runFrames(game, 12);
}

for (const enemy of enemies) {
    assert(enemy.isDead === true, '被击毁飞船标记 isDead');
    assert(!game.ships.includes(enemy), '被击毁飞船已从 game.ships 移除');
    assert(!game.gravitySystem.bodies.includes(enemy), '被击毁飞船已从引力系统移除');
}

assert(game.combatSystem.killEvents.length === 0, '击杀事件全部被消费，无残留/无重复结算');
assert(game.combatSystem.projectiles.length === 0, '命中投射物与死者遗留投射物均已清理');
assert(game.resourceMining.miningTargets.length === 0, '死者飞船的采矿目标已清理');

const expectedRep = repBefore - 10 * 3 + 10 + 5;
assert(
    Math.abs(victimFaction.playerReputation - expectedRep) < 1e-6,
    `玩家声望按 3 次击杀(-30)+任务奖励(+10)+完成任务影响(+5) 结算（实际: ${victimFaction.playerReputation}, 期望: ${expectedRep}）`
);
assert(mission.completed === true && mission.isActive === false, '战斗任务完成并失活');
assert(game.missionSystem.activeMissions.length === 0, '完成的任务已从进行中列表移除');
assert(game.missionSystem.completedMissions === 1, '完成任务计数为 1');
assert(
    Math.abs(game.playerShip.credits - (creditsBefore + mission.rewards.credits)) < 1e-6,
    `任务奖励金币已发放（+${mission.rewards.credits}¢）`
);

const bodiesAfterKills = game.gravitySystem.bodies.length;
runFrames(game, 60);
assert(
    game.gravitySystem.bodies.length === bodiesAfterKills,
    `长时间运行（多 60 帧）后引力系统实体数稳定（${bodiesAfterKills}），死船不残留`
);
assert(game.ships.every(s => s.hull > 0 && !s.isDead), '存活飞船列表中无死亡对象');
assert(
    game.gravitySystem.bodies.every(b => b.hull === undefined || b.hull > 0),
    '引力系统中不存在船体已毁的飞船'
);

let renderError = null;
try {
    game.render();
} catch (err) {
    renderError = err;
}
assert(renderError === null, '击杀后完整渲染（HUD/小地图/战场）无异常');

console.log('\n=== 集成测试3：AI 派系击杀完整链路（战争动量）===');

const factionA = civ.factions[1];
const factionB = civ.factions[2];
civ.declareWar(factionA, factionB);
const war = civ.wars.find(w =>
    (w.attackerId === factionA.id && w.defenderId === factionB.id)
);

assert(war !== undefined && war.warMomentum === 0, '派系战争已宣战，初始动量为 0');

const aiKiller = spawnEnemyShip(game, factionA, -2000);
const aiVictim = new Ship(aiKiller.position.x + 60, aiKiller.position.y, 'fighter');
aiVictim.factionId = factionB.id;
game.ships.push(aiVictim);
game.gravitySystem.addBody(aiVictim);

const repAbefore = factionA.playerReputation;
const repBbefore = factionB.playerReputation;

fireProjectileAt(game, aiKiller, aiVictim);
runFrames(game, 12);

assert(aiVictim.isDead && !game.ships.includes(aiVictim), 'AI 被击毁飞船已移除');
assert(!game.gravitySystem.bodies.includes(aiVictim), 'AI 被击毁飞船不在引力系统中');
assert(war.warMomentum === 1, `进攻方派系击杀使战争动量 +1（实际: ${war.warMomentum}）`);
assert(factionA.playerReputation === repAbefore && factionB.playerReputation === repBbefore,
    'AI 之间的击杀不改变玩家声望');
assert(game.missionSystem.completedMissions === 1, 'AI 击杀不推进玩家任务');

console.log('\n=== 集成测试4：连续新游戏（旧飞船/投射物/引力实体不污染新局）===');

const oldCombat = game.combatSystem;
const oldGravity = game.gravitySystem;
const oldAi = game.aiSystem;
const oldMissions = game.missionSystem;
const oldMining = game.resourceMining;
const oldEconomy = game.economicSystem;
const oldShips = [...game.ships];
const oldPlayer = game.playerShip;
const oldSystem = game.currentSystem;

game.startNewGame();

assert(game.combatSystem !== oldCombat, '战斗系统已重建');
assert(game.gravitySystem !== oldGravity, '引力系统已重建');
assert(game.aiSystem !== oldAi, 'AI 系统已重建');
assert(game.missionSystem !== oldMissions, '任务系统已重建');
assert(game.resourceMining !== oldMining, '采矿系统已重建');
assert(game.economicSystem !== oldEconomy, '经济系统已重建');
assert(game.playerShip !== oldPlayer, '玩家飞船为新实例');
assert(game.currentSystem !== oldSystem, '星系为新生成实例');

assert(game.combatSystem.projectiles.length === 0, '新局无旧投射物');
assert(game.combatSystem.explosions.length === 0, '新局无旧爆炸特效');
assert(game.combatSystem.killEvents.length === 0, '新局无旧击杀事件');
assert(game.missionSystem.activeMissions.length === 0, '新局任务列表为空');
assert(game.resourceMining.miningTargets.length === 0, '新局采矿目标为空');

assert(!game.ships.some(s => oldShips.includes(s)), '新局舰队不含任何旧飞船');
assert(
    !game.gravitySystem.bodies.some(b => oldShips.includes(b)),
    '新引力系统不含任何旧飞船实体'
);

const newCelestialBodies = game.currentSystem.getCelestialBodies();
assert(
    game.gravitySystem.bodies.length === newCelestialBodies.length + game.ships.length,
    `新局引力实体数 = 新天体(${newCelestialBodies.length}) + 新飞船(${game.ships.length})`
);
assert(
    game.gravitySystem.bodies.every(b => newCelestialBodies.includes(b) || game.ships.includes(b)),
    '新局引力系统中的每个实体都属于本局'
);

let oldShipLeakInAi = false;
for (const shipList of game.aiSystem.factionShips.values()) {
    if (shipList.some(s => oldShips.includes(s))) oldShipLeakInAi = true;
}
assert(!oldShipLeakInAi, 'AI 派系舰船注册表不含旧飞船');

assert(game.playerShip.credits === 5000, '新局玩家金币重置为初始值');

console.log('\n=== 集成测试5：重复开始游戏不产生多个 gameLoop ===');

let rafChainEnabled = true;
let rafCount = 0;
globalThis.requestAnimationFrame = (cb) => {
    if (!rafChainEnabled) return 0;
    rafCount++;
    setTimeout(() => { if (rafChainEnabled) cb(performance.now()); }, 16);
    return rafCount;
};

game.gameLoop();

await sleep(200);
const framesBeforeRestart = rafCount;
rafCount = 0;

game.startNewGame();
await sleep(300);
const framesAfterRestart = rafCount;

rafChainEnabled = false;

assert(framesBeforeRestart > 5, `开局后游戏循环持续运行（200ms 内 ${framesBeforeRestart} 帧）`);
assert(
    framesAfterRestart < 28,
    `再次开始新游戏后仍只有一个游戏循环（300ms 内 ${framesAfterRestart} 帧；双循环会接近 36+）`
);

console.log(`\n=== 集成测试结果：${passed} 通过，${failed} 失败 ===\n`);
if (failed > 0) {
    process.exit(1);
}
