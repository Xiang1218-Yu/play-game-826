// Automated regression tests for the combat/faction/physics lifecycle fixes.
// Run with `npm test` (no external test framework required).
import assert from 'node:assert';
import { CivilizationEvolution } from '../js/factions.js';
import { CombatSystem, AISystem, ResourceMining } from '../js/combat.js';
import { GravitySystem } from '../js/physics.js';
import { Ship, Projectile } from '../js/ship.js';
import { Vector2 } from '../js/utils.js';
import { Game } from '../js/game.js';

let passed = 0;
let failed = 0;
function check(name, cond) {
    try {
        assert.ok(cond, name);
        console.log('PASS:', name);
        passed++;
    } catch (e) {
        console.error('FAIL:', name);
        failed++;
    }
}

function makeFaction(id, name, power) {
    return {
        id, name, territory: [],
        militaryPower: power,
        getTotalPower: () => power,
        modifyRelation() {},
        modifyPlayerReputation() {}
    };
}

// ---- Problem 1: war momentum reflects the actual winner ----
{
    const galaxy = { starSystems: [], getSystemsInRange: () => [] };
    const civ = new CivilizationEvolution(galaxy);
    const attacker = makeFaction('A', '进攻方', 100);
    const defender = makeFaction('D', '防守方', 100);
    civ.factions = [attacker, defender];

    const war = { id: 'w1', attackerId: 'A', defenderId: 'D', battles: 0, warMomentum: 0 };
    civ.wars = [war];
    for (let i = 0; i < 6; i++) civ.warAdvantage(defender, attacker, war);
    check('defender wins drive momentum negative', war.warMomentum < 0);

    let result = null;
    const origEnd = civ.endWar.bind(civ);
    civ.endWar = (w, r) => { result = r; origEnd(w, r); };
    civ.tryEndWar(war, attacker, defender);
    check('consecutive defender wins settle as defender victory', result === 'defender');

    const war2 = { id: 'w2', attackerId: 'A', defenderId: 'D', battles: 0, warMomentum: 0 };
    civ.wars = [war2];
    for (let i = 0; i < 6; i++) civ.warAdvantage(attacker, defender, war2);
    result = null;
    civ.tryEndWar(war2, attacker, defender);
    check('consecutive attacker wins settle as attacker victory', result === 'attacker');
}

// ---- Problem 1b: closely-matched wars still record a winner ----
{
    const galaxy = { starSystems: [], getSystemsInRange: () => [] };
    const civ = new CivilizationEvolution(galaxy);
    // Defender slightly stronger; power ratio never exceeds 1.3x -> warAdvantage
    // path would never fire, but recordBattleWinner must still move momentum.
    // Stub Math.random to 0.5 so battle rolls are deterministic (factor 1.0 for
    // both sides) and the close outcome is decided purely by base power.
    const realRandom = Math.random;
    Math.random = () => 0.5;
    const attacker = makeFaction('A', '进攻方', 100);
    const defender = makeFaction('D', '防守方', 110);
    civ.factions = [attacker, defender];
    const war = { id: 'w3', attackerId: 'A', defenderId: 'D', battles: 0, warMomentum: 0 };
    civ.wars = [war];

    let result = null;
    const origEnd = civ.endWar.bind(civ);
    civ.endWar = (w, r) => { result = r; origEnd(w, r); };
    for (let i = 0; i < 40 && civ.wars.includes(war); i++) civ.processWar(war);
    Math.random = realRandom;

    check('evenly-matched war eventually settles (not stuck)', !civ.wars.includes(war));
    check('slightly-stronger defender wins the close war', result === 'defender');
}

// ---- Problem 2: player kill settled once, credited to the killer ----
{
    const combat = new CombatSystem();
    const player = new Ship(0, 0, 'corvette');
    player.isPlayer = true;
    const enemy = new Ship(50, 0, 'scout');
    enemy.factionId = 'F1';
    enemy.hull = 10;

    combat.addProjectiles([new Projectile(50, 0, new Vector2(0, 0), 9999, 500, player)]);
    combat.update(0.016, [player, enemy], null);
    let kills = combat.drainKills();
    check('one kill recorded when enemy destroyed', kills.length === 1);
    check('kill attributed to the player as killer', kills[0].killer === player && kills[0].ship === enemy);
    check('kills drained (not repeated next frame)', combat.drainKills().length === 0);

    combat.addProjectiles([new Projectile(50, 0, new Vector2(0, 0), 9999, 500, player)]);
    combat.update(0.016, [player, enemy], null);
    check('dead ship does not generate a second kill', combat.drainKills().length === 0);
}

// ---- Problem 2b: AI-on-AI kill updates killer faction relations & war momentum ----
{
    const galaxy = { starSystems: [], getSystemsInRange: () => [] };
    const civ = new CivilizationEvolution(galaxy);
    const killerF = makeFaction('K', '击杀方', 100);
    const victimF = makeFaction('V', '受害方', 100);
    let killerRelChange = 0;
    let victimRelChange = 0;
    killerF.modifyRelation = (id, amt) => { killerRelChange += amt; };
    victimF.modifyRelation = (id, amt) => { victimRelChange += amt; };
    civ.factions = [killerF, victimF];
    const war = { id: 'w', attackerId: 'K', defenderId: 'V', battles: 0, warMomentum: 0 };
    civ.wars = [war];

    civ.factionKillImpact(killerF, victimF);
    check('AI kill worsens relations between killer and victim factions',
        killerRelChange < 0 && victimRelChange < 0);
    check('AI kill by attacker faction pushes war momentum toward attacker',
        war.warMomentum === 1);
}

// ---- Problem 3a: dead ships removed from gravity & stop influencing others ----
{
    const gravity = new GravitySystem();
    const player = new Ship(0, 0, 'corvette');
    player.isPlayer = true;
    player.mass = 1000;
    const enemy = new Ship(200, 0, 'scout');
    enemy.mass = 1000;
    gravity.addBody(player);
    gravity.addBody(enemy);

    enemy.hull = 0;
    const survivors = [];
    for (const ship of [player, enemy]) {
        if (ship.hull > 0) survivors.push(ship);
        else gravity.removeBody(ship);
    }
    check('dead ship removed from gravity system', !gravity.bodies.includes(enemy));
    gravity.update(0.016);
    check('player receives no gravity pull from removed dead ship',
        Math.abs(player.velocity.x) < 1e-9 && Math.abs(player.velocity.y) < 1e-9);
}

// ---- Problem 3b: reset() clears stale state so a new game is not polluted ----
{
    const gravity = new GravitySystem();
    const combat = new CombatSystem();
    const ai = new AISystem();
    const mining = new ResourceMining();

    gravity.addBody(new Ship(0, 0, 'scout'));
    combat.addProjectiles([new Projectile(0, 0, new Vector2(1, 0), 5, 100, null)]);
    combat.pendingKills.push({ ship: {}, killer: {} });
    ai.factionShips.set('F1', [new Ship(0, 0, 'scout')]);
    mining.miningTargets.push({ ship: {}, target: { id: 't' } });
    mining.miningProgress.set('t', 50);

    gravity.reset();
    combat.reset();
    ai.reset();
    mining.reset();

    check('gravity reset clears bodies', gravity.bodies.length === 0);
    check('combat reset clears projectiles and kills',
        combat.projectiles.length === 0 && combat.pendingKills.length === 0);
    check('ai reset clears faction ships', ai.factionShips.size === 0);
    check('mining reset clears targets and progress',
        mining.miningTargets.length === 0 && mining.miningProgress.size === 0);
}

// ---- Problem 4a: player death settles once & runs full death handling
//      regardless of kill source (combat kill routed through settleKills) ----
{
    // Build a minimal Game-like context and drive the REAL prototype methods so
    // we exercise the actual death/ordering logic without a DOM.
    let centralMessages = 0;
    let returnedToMenu = 0;
    const gravity = new GravitySystem();
    const combat = new CombatSystem();
    const ai = new AISystem();

    const player = new Ship(0, 0, 'corvette');
    player.isPlayer = true;
    const enemy = new Ship(50, 0, 'scout');
    enemy.factionId = 'F1';

    const ctx = {
        playerShip: player,
        ships: [player, enemy],
        gravitySystem: gravity,
        combatSystem: combat,
        aiSystem: ai,
        civilizationEvolution: {
            getFactionById: () => null,
            playerActionImpact() {},
            factionKillImpact() {}
        },
        missionSystem: { activeMissions: [] },
        isRunning: true,
        isPaused: false,
        ui: {
            showCentralMessage() { centralMessages++; },
            returnToMainMenu() { returnedToMenu++; }
        },
        handlePlayerDeath: Game.prototype.handlePlayerDeath,
        settleKills: Game.prototype.settleKills
    };

    gravity.addBody(player);

    // Simulate a combat kill of the PLAYER: report it via the combat system,
    // exactly as the real hitShip would.
    combat.pendingKills.push({ ship: player, killer: enemy });

    ctx.settleKills();

    check('combat kill of player runs full death handling (explosion spawned)',
        combat.explosions.length === 1);
    check('player removed from gravity on death', !gravity.bodies.includes(player));
    check('player removed from ship list on death', !ctx.ships.includes(player));
    check('game stopped on player death', ctx.isRunning === false && ctx.isPaused === true);
    check('player death shows message and returns to menu',
        centralMessages === 1 && returnedToMenu === 1);
    check('player marked destroyed after death', player.isDestroyed === true);

    // A second settlement pass (e.g. another projectile in flight) must NOT
    // re-run death handling.
    combat.pendingKills.push({ ship: player, killer: enemy });
    ctx.settleKills();
    check('player death settled exactly once (no duplicate handling)',
        combat.explosions.length === 1 && centralMessages === 1 && returnedToMenu === 1);
}

// ---- Problem 4b: top-of-update hull check and combat kill converge on the
//      same idempotent handler (non-combat death also fully handled once) ----
{
    let messages = 0, menus = 0;
    const gravity = new GravitySystem();
    const combat = new CombatSystem();
    const player = new Ship(0, 0, 'corvette');
    player.isPlayer = true;
    gravity.addBody(player);

    const ctx = {
        playerShip: player,
        ships: [player],
        gravitySystem: gravity,
        combatSystem: combat,
        isRunning: true,
        isPaused: false,
        ui: { showCentralMessage() { messages++; }, returnToMainMenu() { menus++; } },
        handlePlayerDeath: Game.prototype.handlePlayerDeath
    };

    player.hull = 0; // died to a non-combat cause (e.g. collision)
    ctx.handlePlayerDeath();
    ctx.handlePlayerDeath(); // idempotent: second call is a no-op

    check('non-combat player death fully handled once',
        combat.explosions.length === 1 && messages === 1 && menus === 1 &&
        !gravity.bodies.includes(player));
}

// ---- Problem 4c: AI faction index cleaned in the same phase as gravity/list ----
{
    const gravity = new GravitySystem();
    const ai = new AISystem();

    const alive = new Ship(0, 0, 'scout');
    alive.factionId = 'F1';
    const dead = new Ship(10, 0, 'scout');
    dead.factionId = 'F1';

    // Register both in the AI faction index (as spawnFactionShip would).
    ai.factionShips.set('F1', [alive, dead]);
    gravity.addBody(alive);
    gravity.addBody(dead);

    const ctx = {
        ships: [alive, dead],
        gravitySystem: gravity,
        aiSystem: ai,
        cleanupDeadShips: Game.prototype.cleanupDeadShips
    };

    dead.hull = 0; // destroyed this frame
    ctx.cleanupDeadShips();

    check('dead AI ship removed from ship list', ctx.ships.length === 1 && ctx.ships[0] === alive);
    check('dead AI ship removed from gravity in same cleanup phase',
        !gravity.bodies.includes(dead));
    check('dead AI ship purged from faction index in same cleanup phase',
        ai.getFactionShips('F1').length === 1 && !ai.getFactionShips('F1').includes(dead));
}

// ---- Problem 4d: repeated "new game" retires stale game loops (no stacking) ----
{
    // Drive the REAL gameLoop with a stubbed requestAnimationFrame so we can
    // observe how many loop chains stay alive after bumping loopId.
    const scheduled = [];
    const realRAF = globalThis.requestAnimationFrame;
    const realPerf = globalThis.performance;
    globalThis.requestAnimationFrame = (cb) => { scheduled.push(cb); return scheduled.length; };
    if (!globalThis.performance) globalThis.performance = { now: () => 0 };

    const ctx = {
        loopId: 0,
        isRunning: true,
        isPaused: true, // paused so update() is skipped; we only test loop plumbing
        lastTime: 0,
        justPressed: {},
        render() {},
        update() {},
        gameLoop: Game.prototype.gameLoop
    };

    // Start two "new game" loops in a row (simulating rapid clicks).
    ctx.loopId++; const gen1 = ctx.loopId; ctx.gameLoop(gen1);
    ctx.loopId++; const gen2 = ctx.loopId; ctx.gameLoop(gen2);

    check('each started loop schedules one rAF callback', scheduled.length === 2);

    // Run every scheduled callback once. The stale (gen1) chain must die; only
    // the current (gen2) chain should re-schedule itself.
    const firstBatch = scheduled.splice(0, scheduled.length);
    for (const cb of firstBatch) cb(0);

    check('stale loop retired, exactly one active loop remains after new game',
        scheduled.length === 1);

    // And it stays at exactly one on subsequent frames (no growth).
    const secondBatch = scheduled.splice(0, scheduled.length);
    for (const cb of secondBatch) cb(0);
    check('active loop count stays at one across frames', scheduled.length === 1);

    globalThis.requestAnimationFrame = realRAF;
    globalThis.performance = realPerf;
}

console.log(`\n${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);