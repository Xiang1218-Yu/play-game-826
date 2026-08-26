// 场景验证脚本：覆盖战争动量、击杀结算、生命周期/新局污染三个修复点
// 运行：node test/verify.mjs

// ---- 浏览器环境最小桩（仅够 game.js 实例化与跑一帧） ----
const gradient = { addColorStop() {} };
const ctxStub = new Proxy({}, {
    get: (target, prop) => {
        if (prop in target) return target[prop];
        return () => gradient;
    },
    set: (target, prop, value) => { target[prop] = value; return true; }
});
const canvasStub = { getContext: () => ctxStub, width: 0, height: 0 };

let rafCount = 0;
globalThis.window = {
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener() {}
};
globalThis.document = {
    getElementById: (id) => (id === 'gameCanvas' ? canvasStub : null),
    addEventListener() {}
};
globalThis.requestAnimationFrame = () => { rafCount++; return rafCount; };

const { Vector2 } = await import('../js/utils.js');
const { CivilizationEvolution, Faction, FACTION_TEMPLATES } = await import('../js/factions.js');
const { Game } = await import('../js/game.js');
const { Projectile } = await import('../js/ship.js');

let passed = 0;
let failed = 0;
function assert(cond, name) {
    if (cond) {
        passed++;
        console.log(`  ✓ ${name}`);
    } else {
        failed++;
        console.error(`  ✗ ${name}`);
    }
}

// ============================================================
// 场景 1：战争动量按实际获胜方变化，并正确结算战争结果
// ============================================================
console.log('\n[场景 1] 战争动量与战争结算');
{
    const galaxy = { starSystems: [] };
    const civ = new CivilizationEvolution(galaxy);
    const attacker = new Faction(FACTION_TEMPLATES[0]);
    const defender = new Faction(FACTION_TEMPLATES[1]);
    civ.factions = [attacker, defender];

    // 1a. 防守方连续获胜 → 动量持续走低 → 防守方胜利
    civ.declareWar(attacker, defender);
    let war = civ.wars[0];
    for (let i = 0; i < 6; i++) civ.warAdvantage(defender, attacker, war);
    assert(war.warMomentum === -6, `防守方连胜 6 场后动量为 -6（实际 ${war.warMomentum}）`);
    civ.tryEndWar(war, attacker, defender);
    assert(civ.wars.length === 0, '战争已结束并移出战争列表');
    assert(
        civ.eventLog.some(e => e.message.includes(defender.name) && e.message.includes('抵御')),
        '战争结果显示为防守方胜利'
    );

    // 1b. 进攻方连续获胜 → 动量持续走高 → 进攻方胜利
    civ.declareWar(attacker, defender);
    war = civ.wars[0];
    for (let i = 0; i < 6; i++) civ.warAdvantage(attacker, defender, war);
    assert(war.warMomentum === 6, `进攻方连胜 6 场后动量为 +6（实际 ${war.warMomentum}）`);
    civ.tryEndWar(war, attacker, defender);
    assert(
        civ.eventLog.some(e => e.message.includes(attacker.name) && e.message.includes('赢得')),
        '战争结果显示为进攻方胜利'
    );

    // 1c. 双方互有胜负 → 动量接近 0 → 僵局（和平条约）
    civ.declareWar(attacker, defender);
    war = civ.wars[0];
    for (let i = 0; i < 8; i++) {
        civ.warAdvantage(attacker, defender, war);
        civ.warAdvantage(defender, attacker, war);
    }
    war.battles = 16;
    civ.tryEndWar(war, attacker, defender);
    assert(
        civ.eventLog.some(e => e.message.includes('和平条约')),
        '互有胜负且动量归零时结算为僵局（和平条约）'
    );
}

// ============================================================
// 场景 2 & 3：需要完整 Game 实例
// ============================================================
const game = new Game();
game.ui = {
    closeMenu() {}, showCentralMessage() {}, showNotification() {},
    updateHUD() {}, drawMinimap() {}
};

function fireKillShot(owner, victim) {
    const p = new Projectile(
        victim.position.x, victim.position.y,
        new Vector2(1, 0), 100000, 500, owner
    );
    game.combatSystem.addProjectiles([p]);
    game.checkCollisions();
}

console.log('\n[场景 2] 击杀结算：一次性 + 按击杀者身份更新');
game.startNewGame();
const civ = game.civilizationEvolution;
{
    // 2a. 玩家击杀：任务进度 +1、派系声望下降，且只结算一次
    const victim = game.ships.find(s => !s.isPlayer);
    const victimFaction = civ.getFactionById(victim.factionId);
    const repBefore = victimFaction.playerReputation;

    const mission = game.missionSystem.createMission('combat', victimFaction, 1);
    game.missionSystem.acceptMission(mission, game.playerShip);

    fireKillShot(game.playerShip, victim);
    assert(victim.isDestroyed && victim.hull <= 0, '目标飞船被摧毁');
    assert(victim.killSettled === true, '击杀已结算标记已设置');
    assert(
        victimFaction.playerReputation === repBefore - 10,
        `受害派系声望 -10（实际变化 ${victimFaction.playerReputation - repBefore}）`
    );
    assert(mission.progress.killed === 1, `击杀任务进度 +1（实际 ${mission.progress.killed}）`);
    assert(
        !game.gravitySystem.bodies.includes(victim),
        '死亡飞船在结算当帧即被移出引力系统'
    );

    // 重复结算尝试：再次命中/直接调用 settleShipKill 都不应重复生效
    fireKillShot(game.playerShip, victim);
    game.settleShipKill(victim, game.playerShip);
    assert(mission.progress.killed === 1, '同一击杀不会被重复计入任务进度');
    assert(
        victimFaction.playerReputation === repBefore - 10,
        '同一击杀不会被重复扣减声望'
    );

    // 2b. AI 击杀 AI：不影响玩家任务/声望，但更新派系关系与战争动量
    const [factionA, factionB] = civ.factions;
    civ.declareWar(factionA, factionB); // A 为进攻方，B 为防守方
    const war = civ.wars.find(w => w.attackerId === factionA.id);
    const relBefore = factionA.relations[factionB.id].value;
    const repBBefore = factionB.playerReputation;

    const basePos = game.playerShip.position;
    const killerAI = game.aiSystem.spawnFactionShip(factionA, game.currentSystem, new Vector2(basePos.x + 2000, basePos.y + 2000));
    const victimAI = game.aiSystem.spawnFactionShip(factionB, game.currentSystem, new Vector2(basePos.x + 2050, basePos.y + 2000));
    game.ships.push(killerAI, victimAI);
    game.gravitySystem.addBody(killerAI);
    game.gravitySystem.addBody(victimAI);

    fireKillShot(killerAI, victimAI);
    assert(victimAI.killSettled === true, 'AI 击杀同样完成一次性结算');
    assert(war.warMomentum === 1, `进攻方 AI 击杀防守方飞船，战争动量 +1（实际 ${war.warMomentum}）`);
    assert(
        factionA.relations[factionB.id].value < relBefore,
        'AI 击杀使双方派系关系恶化'
    );
    assert(factionB.playerReputation === repBBefore, 'AI 击杀不改变玩家声望');
    assert(mission.progress.killed === 1, 'AI 击杀不计入玩家任务进度');

    // 防守方反杀进攻方 → 动量回落
    const victimAI2 = game.aiSystem.spawnFactionShip(factionA, game.currentSystem, new Vector2(basePos.x + 2100, basePos.y + 2000));
    game.ships.push(victimAI2);
    game.gravitySystem.addBody(victimAI2);
    fireKillShot(killerAI.factionId === factionA.id ? game.ships.find(s => s.factionId === factionB.id && s.hull > 0) : killerAI, victimAI2);
    assert(war.warMomentum === 0, `防守方 AI 反杀后战争动量回落（实际 ${war.warMomentum}）`);

    // 2b2. 玩家击杀交战国飞船：除声望/任务外，同样补齐派系关系与战争动量结算
    const relBeforeWar = factionA.relations[factionB.id].value;
    const victimB = game.aiSystem.spawnFactionShip(factionB, game.currentSystem, new Vector2(basePos.x + 2200, basePos.y + 2000));
    game.ships.push(victimB);
    game.gravitySystem.addBody(victimB);
    fireKillShot(game.playerShip, victimB);
    assert(war.warMomentum === 1, `玩家击杀防守方飞船，战争动量向进攻方 +1（实际 ${war.warMomentum}）`);
    assert(
        factionA.relations[factionB.id].value < relBeforeWar,
        '玩家击杀使交战双方派系关系同步恶化'
    );

    const victimA = game.aiSystem.spawnFactionShip(factionA, game.currentSystem, new Vector2(basePos.x + 2250, basePos.y + 2000));
    game.ships.push(victimA);
    game.gravitySystem.addBody(victimA);
    fireKillShot(game.playerShip, victimA);
    assert(war.warMomentum === 0, `玩家击杀进攻方飞船，战争动量回落（实际 ${war.warMomentum}）`);

    // 2c. 一弹多目标：同一帧两发炮弹击杀同一目标，只结算一次
    const victim2 = game.ships.find(s => !s.isPlayer && s.hull > 0 && s !== killerAI);
    const repBefore2 = civ.getFactionById(victim2.factionId).playerReputation;
    fireKillShot(game.playerShip, victim2);
    fireKillShot(game.playerShip, victim2);
    assert(
        civ.getFactionById(victim2.factionId).playerReputation === repBefore2 - 10,
        '同帧多次命中同一目标仍只结算一次'
    );
}

console.log('\n[场景 3] 生命周期：死亡飞船清理与新游戏重置');
{
    // 3a. 经过多帧后，死亡飞船仍不参与引力计算、不在飞船列表中
    game.cleanupDeadShips();
    for (let i = 0; i < 10; i++) game.update(0.016);
    const deadInGravity = game.gravitySystem.bodies.filter(b => b.hull !== undefined && b.hull <= 0);
    assert(deadInGravity.length === 0, '多帧运行后引力系统中无任何死亡飞船');
    assert(game.ships.every(s => s.hull > 0 && !s.isDestroyed), '飞船列表中无死亡飞船残留');
    const shipIds = new Set(game.ships.map(s => s.id));
    const ghostShips = game.gravitySystem.bodies.filter(b => b.templateId && !shipIds.has(b.id));
    assert(ghostShips.length === 0, '引力系统中不存在已清理的"幽灵飞船"');

    // 3b. 连续点击"新游戏"：旧局对象不污染新局，且不产生多个游戏循环
    const oldBodies = new Set(game.gravitySystem.bodies);
    const oldShips = new Set(game.ships);
    const rafBefore = rafCount;
    game.combatSystem.addProjectiles([new Projectile(0, 0, new Vector2(1, 0), 10, 500, game.playerShip)]);

    game.startNewGame();
    assert(rafCount === rafBefore, '重复开始新游戏不会产生额外的游戏循环');
    assert(game.combatSystem.projectiles.length === 0, '旧投射物在新局中被清空');
    assert(game.ships.every(s => !oldShips.has(s)), '新局飞船全部为新生成');
    assert(
        game.gravitySystem.bodies.every(b => !oldBodies.has(b)),
        '引力系统中无上一局的旧实体'
    );
    assert(
        game.gravitySystem.bodies.includes(game.playerShip),
        '新玩家飞船已加入引力系统'
    );
    const newShipIds = new Set(game.ships.map(s => s.id));
    const gravityShips = game.gravitySystem.bodies.filter(b => b.templateId);
    assert(
        gravityShips.length === game.ships.length && gravityShips.every(b => newShipIds.has(b.id)),
        '引力系统中的飞船与本局飞船列表完全一致'
    );

    // 3c. 新局再次击杀 → 正常结算并即时脱离引力系统
    const v = game.ships.find(s => !s.isPlayer);
    fireKillShot(game.playerShip, v);
    game.cleanupDeadShips();
    for (let i = 0; i < 5; i++) game.update(0.016);
    assert(
        !game.gravitySystem.bodies.includes(v) && !game.ships.includes(v),
        '新局中死亡飞船同样被彻底清理'
    );
}

console.log(`\n结果：${passed} 通过，${failed} 失败`);
process.exit(failed > 0 ? 1 : 0);
