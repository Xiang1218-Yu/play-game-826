import { Game } from './game.js';
import '../css/style.css';

window.addEventListener('DOMContentLoaded', () => {
    const game = new Game();
    game.init();
    
    console.log('=== 星际征途 - 硬核太空沙盒RPG ===');
    console.log('操作指南:');
    console.log('  W/↑ - 前进');
    console.log('  S/↓ - 后退');
    console.log('  A/← - 左转');
    console.log('  D/→ - 右转');
    console.log('  空格 - 发射武器');
    console.log('  E - 与空间站交互');
    console.log('  M - 开始采矿');
    console.log('  鼠标滚轮 - 缩放视野');
    console.log('  ESC - 暂停菜单');
    console.log('');
    console.log('游戏特色:');
    console.log('  ✓ 引力弹弓物理系统');
    console.log('  ✓ 动态文明演化机制');
    console.log('  ✓ 飞船自由改装系统');
    console.log('  ✓ 实时势力平衡');
    console.log('  ✓ 资源采集与贸易');
    console.log('');
    console.log('点击"新游戏"开始你的太空冒险！');
});
