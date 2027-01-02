/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ArrowLeft, Crosshair, Bug, Lightbulb, Zap, Swords } from 'lucide-react';
import { TURRET_CATALOG } from '../game/constants';
import { BIOMES } from '../game/InfiniteWorld';
import { TurretType } from '../types/game';

interface CodexModalProps {
  onClose: () => void;
}

export const CodexModal: React.FC<CodexModalProps> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<'modules' | 'enemies' | 'tactics'>('modules');

  const enemyData = [
    {
      name: '銳角三角追獵者 (Triangle Rusher)',
      shape: '正三角形 ▲',
      threat: '高移速穿刺',
      hp: '中等',
      speed: '極高 (155 px/s)',
      color: '#ef4444',
      desc: '由高銳度紅色幾何三角面構成的極速單位。常以楔形突擊隊形從邊界衝鋒，以尖端直刺蛇體。',
    },
    {
      name: '重方甲重裝堡壘 (Square Bastion)',
      shape: '重裝正方形 ■',
      threat: '重型衝撞坦克',
      hp: '極高 (130+ HP)',
      speed: '緩慢 (75 px/s)',
      color: '#f59e0b',
      desc: '厚重晶體方塊，內嵌旋轉防護菱形，無視一般撞擊硬直，是前線高壓推進的裝甲單位。',
    },
    {
      name: '五角散彈晶體 (Pentagon Sharder)',
      shape: '正五邊形 ⬟',
      threat: '遠程三向彈幕',
      hp: '中高',
      speed: '中等 (90 px/s)',
      color: '#a855f7',
      desc: '在安全距離外懸浮旋轉，週期性向前方發射 3 道分裂幾何晶片彈丸，阻礙巨蛇遊走。',
    },
    {
      name: '六角晶簇蜂群 (Hexagon Swarmer)',
      shape: '六角蜂巢晶體 ⬢',
      threat: '超密集集群淹沒',
      hp: '低',
      speed: '高速 (120 px/s)',
      color: '#06b6d4',
      desc: '成群結隊湧現的青色幾何蜂群，數量可達數十隻。利用蛇頭噴火器或電漿迫擊砲可瞬間成片收割！',
    },
    {
      name: '菱形相位幽影 (Diamond Infiltrator)',
      shape: '銳利菱形 ◆',
      threat: '閃避暗殺刺客',
      hp: '中等',
      speed: '高速 (140 px/s)',
      color: '#10b981',
      desc: '具備頻率相位轉移能力，移動飄忽，擅長穿插至蛇身盲區發動啃咬。',
    },
    {
      name: '八角暴君巨怪 (Octagon Juggernaut)',
      shape: '八邊形暴君 ⯃',
      threat: '精英怪 (巨額血量)',
      hp: '超厚 (220+ HP)',
      speed: '沉穩 (70 px/s)',
      color: '#f97316',
      desc: '擁有外環圍繞力場的重裝幾何霸主，擊殺必掉落多枚零件與海量經驗核心！',
    },
    {
      name: '十二芒自爆星核 (Star Supernova)',
      shape: '十二芒尖刺星 ✹',
      threat: '自爆高額 AOE',
      hp: '脆弱',
      speed: '超高速 (180 px/s)',
      color: '#eab308',
      desc: '金色高速旋轉星核，靠近目標後引發強烈幾何連鎖超新星大爆炸！務必優先長程狙殺。',
    },
    {
      name: '旋風三稜旋刃 (Vortex Tri-Blades)',
      shape: '弧刃三芒旋輪 🌀',
      threat: '螺旋軌跡 + 雙重弧線飛鏢',
      hp: '中等 (65+ HP)',
      speed: '變速迴旋 (130 px/s)',
      color: '#06b6d4',
      desc: '以向內收縮的阿基米德螺旋軌跡移動，邊旋轉邊射出兩道向外弧線彎曲的雙子飛鏢，難以單純直線預判。',
    },
    {
      name: '脈衝光環·星環幾何 (Pulsar Torus Ring)',
      shape: '懸浮同心光環 🔘',
      threat: '環狀擴散衝擊波 + 軌道巡遊',
      hp: '高 (95+ HP)',
      speed: '環形遊弋 (85 px/s)',
      color: '#ec4899',
      desc: '保持在外圍 360px 圓周軌道繞行，定期釋放由內向外擴散的環形能量光圈，需要蛇身精確阻擋或穿透。',
    },
    {
      name: '晶棱疾刺·雙角刃 (Prism Dive-Dart)',
      shape: '雙角裂晶尖棱 ⚔️',
      threat: '超音速俯衝 + 加速晶片',
      hp: '中等 (75+ HP)',
      speed: '蓄力暴衝 (420 px/s)',
      color: '#38bdf8',
      desc: '先短暫懸停鎖定目標，隨後噴射高能藍焰進行超音速直線穿刺，並發射初速慢但迅速二段加速的高能晶片。',
    },
    {
      name: '雙螺旋共振體 (Twin Helix Swarm)',
      shape: '雙絞DNA共振晶格 🧬',
      threat: '正弦正交波浪走位 + 弧形電漿',
      hp: '中等 (80+ HP)',
      speed: '正弦蛇行 (115 px/s)',
      color: '#a855f7',
      desc: '雙晶核心以正弦 S 形波動前進，左右輪流發射波浪式擺動的雙向電漿球，封鎖大面積空域。',
    },
    {
      name: '懸浮聖方·禁衛方碑 (Monolith Sentinel Cube)',
      shape: '重空心超立方體 ◫',
      threat: '方陣聯防 + 4向十字重砲',
      hp: '極高 (180+ HP)',
      speed: '緩慢沉穩 (65 px/s)',
      color: '#10b981',
      desc: '成橫列方陣推進的禁衛重方，周身有旋轉折射護甲，每隔數秒同時向四個正交方向發射十字光束或方菱破片。',
    },
    {
      name: '超維超正方體·泰坦 (Boss Tesseract)',
      shape: '四維超立方投影',
      threat: '第 3 波超級首領',
      hp: '6,800+ HP',
      speed: '穩固行進',
      color: '#ec4899',
      desc: '將四維空間摺疊投射於二維平面的終極幾何體！內外方塊反向旋轉，發射十字激光陣列並召喚三角突擊群。',
    },
    {
      name: '虛空湮滅星核·主宰 (Boss Void Star)',
      shape: '十六芒雙環星核',
      threat: '第 4 波災難首領',
      hp: '15,000+ HP',
      speed: '全場遊弋',
      color: '#8b5cf6',
      desc: '釋放螺旋幾何彈幕風暴與雙向貫穿死光，擁有外層幾何能量護盾，考驗蛇身共振與走位技巧。',
    },
    {
      name: '萬象幾何母體·原初 (Boss World Eater)',
      shape: '十邊母體多面體',
      threat: '第 5 波終極天災',
      hp: '24,000+ HP',
      speed: '壓迫式行進',
      color: '#dc2626',
      desc: '幾何蟲潮的起源母體！全螢幕 20 向高能電漿齊射，並源源不絕分裂孵化各類幾何衛兵。',
    },
  ];

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden touch-pan-y bg-slate-950 p-4 sm:p-8 flex flex-col items-center">
      <div className="w-full max-w-4xl flex flex-col">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-5 border-b border-slate-800 gap-4">
          <div>
            <div className="text-xs uppercase tracking-widest text-cyan-400 font-mono mb-1">
              TACTICAL INTEL & CODEX
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-100">
              戰術情報庫 · 幾何敵軍與主砲圖鑑
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              查閱蛇頭戰艦旗艦火網、各幾何怪物行為模式與超級泰坦首領應對策略。
            </p>
          </div>

          <button
            onClick={onClose}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-700 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回</span>
          </button>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center gap-2 my-5 p-1 bg-slate-900 rounded-lg border border-slate-800 max-w-md">
          <button
            onClick={() => setActiveTab('modules')}
            className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'modules' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>蛇頭主砲與身軀武裝</span>
          </button>
          <button
            onClick={() => setActiveTab('enemies')}
            className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'enemies' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Bug className="w-3.5 h-3.5" />
            <span>幾何怪與超強Boss</span>
          </button>
          <button
            onClick={() => setActiveTab('tactics')}
            className={`flex-1 flex items-center justify-center gap-2 py-1.5 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'tactics' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>超導環形共振戰術</span>
          </button>
        </div>

        {/* Tab 1: Modules */}
        {activeTab === 'modules' && (
          <div className="space-y-4 pb-8">
            <div className="p-4 bg-cyan-950/20 border border-cyan-500/40 rounded-xl flex items-center gap-3">
              <Swords className="w-6 h-6 text-cyan-400 flex-shrink-0" />
              <div className="text-xs sm:text-sm text-slate-300">
                <span className="font-bold text-cyan-300">蛇頭重型艦載架構：</span>
                戰艦蛇頭集結了大部分核心重型火砲（雙聯火神機砲、高能雷射、重型電漿迫擊砲），射程高達 500~720px！
                蛇身各節段則負責側翼壓制（泰斯拉閃電、火焰、急凍、尾部地雷與共振力場）。
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(Object.keys(TURRET_CATALOG) as TurretType[]).map((type) => {
                const def = TURRET_CATALOG[type];
                return (
                  <div
                    key={type}
                    className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2.5">
                          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: def.color }} />
                          <h3 className="text-sm font-bold text-slate-100">{def.nameZh}</h3>
                        </div>
                        <span className="text-[11px] font-mono uppercase text-slate-500">{def.name}</span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed mb-3">{def.description}</p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-[11px] font-mono text-slate-400">
                      <div>基礎傷害: <span className="text-slate-200 font-semibold">{def.baseDamage}</span></div>
                      <div>射擊間隔: <span className="text-slate-200 font-semibold">{def.fireInterval}s</span></div>
                      <div>超長射程: <span className="text-cyan-400 font-semibold">{def.range}px</span></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Enemies */}
        {activeTab === 'enemies' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-8">
            {enemyData.map((e) => (
              <div
                key={e.name}
                className={`bg-slate-900/60 border rounded-xl p-4 ${
                  e.threat.includes('首領') || e.threat.includes('終極')
                    ? 'border-red-500/60 bg-red-950/15'
                    : 'border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: e.color }} />
                    <h3 className="text-sm font-bold text-slate-100">{e.name}</h3>
                  </div>
                  <span className="text-[11px] text-cyan-400 font-mono font-semibold">{e.shape}</span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed mb-3">{e.desc}</p>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-[11px] font-mono text-slate-400">
                  <div>生命: <span className="text-slate-200">{e.hp}</span></div>
                  <div>移速: <span className="text-slate-200">{e.speed}</span></div>
                  <div>特徵: <span className="text-amber-400">{e.threat}</span></div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tab 3: Tactics & World Mechanics */}
        {activeTab === 'tactics' && (
          <div className="space-y-4 pb-8">
            <div className="bg-slate-900/70 border border-cyan-500/40 rounded-xl p-5">
              <div className="flex items-center gap-2.5 mb-2 text-cyan-400">
                <Crosshair className="w-5 h-5" />
                <h3 className="text-base font-bold">長按瞄準子彈時間 · 單一彈道連射與戰術卡牌</h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-2">
                按住滑鼠左鍵（或手機右側射擊搖桿）超過 0.18 秒即可進入 <span className="text-cyan-300 font-bold">⏱️ 0.22× 子彈時間</span>，並於地面顯示 1:1 真正實際傷害範圍，放開即發射、右鍵可取消。
              </p>
              <ul className="text-xs text-slate-400 space-y-1 list-disc pl-4">
                <li>普攻為高速 5 連發單一彈道重光彈＋前方近戰月牙揮砍；蛇身衝撞與弧光三連斬亦附帶吸血與清彈。</li>
                <li>下方扇形手牌可往上拉打出至出牌區（不限時、不自動扣次數），同款牌拖曳重疊可合成升星（最高 ★3），並有機率抽中永久強化金卡與 8 秒無敵秒殺彩虹神卡！</li>
              </ul>
            </div>

            <div className="bg-slate-900/70 border border-amber-500/40 rounded-xl p-5">
              <div className="flex items-center gap-2.5 mb-2 text-amber-400">
                <Zap className="w-5 h-5" />
                <h3 className="text-base font-bold">蛇環包圍絞殺 · 星石喚醒 · 鎖血紅柱破防必爆</h3>
              </div>
              <ul className="text-xs sm:text-sm text-slate-300 space-y-1.5 list-disc pl-4">
                <li><span className="text-amber-300 font-bold">包圍敵人</span>：用蛇身繞成封閉多邊形包圍敵人，可對圈內目標造成毀滅性絞殺傷害並獲得 +50% 臨時增傷。</li>
                <li><span className="text-emerald-300 font-bold">包圍星石</span>：繞圈包圍場上的發光星石可獲得 12 秒強力 Buff 並啟動 24 秒自動援護開火。</li>
                <li><span className="text-rose-300 font-bold">鎖血 Boss 破柱</span>：高階 Boss 與仿生巨獸在 65%／30% 血量會啟動鎖血護盾並召喚紅柱；用蛇身包圍粉碎全部紅柱後，Boss 將暈眩並進入 9 秒 <span className="text-amber-300 font-bold">💥 全攻擊必爆 ×2.5</span> 虛弱期！</li>
              </ul>
            </div>

            <div className="bg-slate-900/70 border border-purple-500/40 rounded-xl p-5">
              <div className="flex items-center gap-2.5 mb-2 text-purple-400">
                <Swords className="w-5 h-5" />
                <h3 className="text-base font-bold">無限屬性疊層詞條 · 開放世界等級壓制</h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-2">
                裝備帶有屬性詞條的護符（🔥熾焰／❄️極寒／⚡雷鳴／☣️蝕甲／🌌虛空）可在敵人身上<span className="text-amber-300 font-bold">無限連續疊層</span>（每層 +4% 持續增傷），且每跨 5 層（5、10、15…）引爆一次遞增範圍屬性大爆破！
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                出生點周圍 3000px 為 0～10 等新手遺跡圈；若挑戰高於自身 15 級以上的深淵強敵將觸發「等級壓制」打不動，建議循序漸進農等並善用按 <kbd className="px-1 bg-slate-800 rounded font-mono text-cyan-300">M</kbd> 邊移動邊看即時世界地圖！
              </p>
            </div>

            <div className="bg-slate-900/70 border border-slate-700 rounded-xl p-5">
              <h3 className="text-sm font-bold text-slate-100 mb-3">🌍 10 大有機生態域與仿生巨獸分布</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {Object.values(BIOMES).map((b) => (
                  <div key={b.id} className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 flex items-start gap-2.5">
                    <span className="w-3 h-3 rounded-full mt-1 shrink-0" style={{ backgroundColor: b.color }} />
                    <div className="text-xs">
                      <div className="font-bold text-slate-100 flex items-center gap-1.5">
                        <span>{b.name}</span>
                        <span className="text-[10px] font-mono text-slate-400">×{b.difficultyMult}</span>
                        {b.bionicBoss && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/50 text-fuchsia-300 font-bold">
                            🧬 仿生巨獸
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{b.subtitle}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
