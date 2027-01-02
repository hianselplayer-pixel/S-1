/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SerpentAvatar, Talisman, GachaInventory, RARITY_CONFIG, SnakeSkinStyle, ElementalAffixType } from '../types/gacha';

export const SERPENT_AVATARS: Record<string, SerpentAvatar> = {
  vanguard_striker: {
    id: 'vanguard_striker',
    name: 'SV-01 先鋒獵手',
    title: '超導巡航先鋒機體',
    rarity: 'SR',
    color: '#00f0ff',
    glowColor: 'rgba(0, 240, 255, 0.4)',
    accentColor: '#38bdf8',
    skinStyle: 'striker',
    description: '巡航型高速截擊巨蛇。雙軌超導雷射滑軌，身軀輕盈靈動，破空疾馳。',
    combatPower: 880,
    stats: {
      hpBonus: 60,
      speedBonus: 30,
      damageMult: 1.15,
      fireRateMult: 1.12,
      critBonus: 0.08,
      specialDesc: '機關槍初始射速 +20%，巡航速度提高。',
    },
  },
  titan_aegis: {
    id: 'titan_aegis',
    name: 'SV-02 泰坦重盾',
    title: '奈米超密重裝堡壘',
    rarity: 'SSR',
    color: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.45)',
    accentColor: '#fbbf24',
    skinStyle: 'titan',
    description: '黃金重甲厚重戰艦。六角加厚裝甲板與重型護盾格柵，肉身阻攔極限減傷。',
    combatPower: 1720,
    stats: {
      hpBonus: 380,
      speedBonus: 0,
      damageMult: 1.25,
      fireRateMult: 1.0,
      critBonus: 0.05,
      specialDesc: '肉身擋彈減傷 40%，衝撞傷害 +80%。',
    },
  },
  void_conductor: {
    id: 'void_conductor',
    name: 'SV-03 虛空超導',
    title: '量子引力暴風原型機',
    rarity: 'SSR',
    color: '#a855f7',
    glowColor: 'rgba(168, 85, 247, 0.5)',
    accentColor: '#c084fc',
    skinStyle: 'void',
    description: '紫晶空間折疊機型。搭載暗物質奇異點核心，特斯拉電弧與連鎖反應威能激增。',
    combatPower: 1850,
    stats: {
      hpBonus: 140,
      speedBonus: 35,
      damageMult: 1.35,
      fireRateMult: 1.25,
      critBonus: 0.16,
      specialDesc: '特斯拉跳躍數 +2，暴擊傷害額外提升。',
    },
  },
  fission_archon: {
    id: 'fission_archon',
    name: 'SV-04 裂變巨神',
    title: '原初終焉殲滅帝王',
    rarity: 'UR',
    color: '#ec4899',
    glowColor: 'rgba(236, 72, 153, 0.6)',
    accentColor: '#ef4444',
    skinStyle: 'fission',
    description: '緋紅星蝕原初巨神。覆蓋鋸齒毀滅晶核外殼，全武器附帶星蝕毀滅烈焰。',
    combatPower: 3400,
    stats: {
      hpBonus: 550,
      speedBonus: 55,
      damageMult: 1.75,
      fireRateMult: 1.4,
      critBonus: 0.28,
      specialDesc: '全武器射程 +30%，電漿與雷射附帶星蝕毀滅爆炸。',
    },
  },
  jade_dragon: {
    id: 'jade_dragon',
    name: 'SV-05 蒼龍星鱗',
    title: '翡翠星穹東方神龍',
    rarity: 'SR',
    color: '#10b981',
    glowColor: 'rgba(16, 185, 129, 0.5)',
    accentColor: '#fde047',
    skinStyle: 'jade_dragon',
    description: '覆蓋翡翠菱形龍鱗的東方星龍機體。雙金龍角與飄逸龍鬚隨風翻騰，近戰靈巧強韌。',
    combatPower: 1120,
    stats: {
      hpBonus: 180,
      speedBonus: 42,
      damageMult: 1.24,
      fireRateMult: 1.18,
      critBonus: 0.12,
      specialDesc: '蛇身游動加速 +15%，近戰衝撞與包圍絞殺更流暢。',
    },
  },
  frost_wyrm: {
    id: 'frost_wyrm',
    name: 'SV-06 霜穹冰龍',
    title: '絕對零度晶簇巨龍',
    rarity: 'SSR',
    color: '#38bdf8',
    glowColor: 'rgba(56, 189, 248, 0.55)',
    accentColor: '#e0f2fe',
    skinStyle: 'frost_wyrm',
    description: '極地冰晶鍛造的霜龍骨架。全身覆蓋向後延伸的極寒冰棘，所過之處寒霜封鎖敵軍。',
    combatPower: 1920,
    stats: {
      hpBonus: 260,
      speedBonus: 28,
      damageMult: 1.38,
      fireRateMult: 1.22,
      critBonus: 0.18,
      specialDesc: '強化冰霜控場與暴擊穿透，極寒晶甲大幅提升續航。',
    },
  },
  solar_phoenix: {
    id: 'solar_phoenix',
    name: 'SV-07 熾陽鳳凰',
    title: '恆星日冕翼神機體',
    rarity: 'SSR',
    color: '#f97316',
    glowColor: 'rgba(249, 115, 22, 0.58)',
    accentColor: '#facc15',
    skinStyle: 'solar_phoenix',
    description: '雙肩展開熾烈光翼的恆星火鳳。金紅羽翼劃破戰場，爆發火力與高速機動兼備。',
    combatPower: 2150,
    stats: {
      hpBonus: 240,
      speedBonus: 52,
      damageMult: 1.48,
      fireRateMult: 1.32,
      critBonus: 0.22,
      specialDesc: '高速熾焰突襲機體，大幅提升射速與近戰爆發傷害。',
    },
  },
  cyber_samurai: {
    id: 'cyber_samurai',
    name: 'SV-08 朧月機武',
    title: '白銀櫻刃近戰武神',
    rarity: 'SSR',
    color: '#f43f5e',
    glowColor: 'rgba(244, 63, 94, 0.55)',
    accentColor: '#f8fafc',
    skinStyle: 'cyber_samurai',
    description: '銀白武士札甲搭配緋櫻光刃側翼，頭戴新月前立兜冠，專為極致近戰斬擊而生。',
    combatPower: 2280,
    stats: {
      hpBonus: 310,
      speedBonus: 48,
      damageMult: 1.52,
      fireRateMult: 1.28,
      critBonus: 0.25,
      specialDesc: '高暴擊近戰特化機體，弧光斬擊與衝撞破甲極致強化。',
    },
  },
  prism_overlord: {
    id: 'prism_overlord',
    name: 'SV-09 虹彩星神',
    title: '🌈 真霓虹・全光譜創世巨蛇',
    rarity: 'NEON',
    color: '#ec4899',
    glowColor: 'rgba(236, 72, 153, 0.7)',
    accentColor: '#38bdf8',
    skinStyle: 'prism_overlord',
    description: '全身流轉動態彩虹全光譜的創世神機。多層旋轉星環光冠環繞，統御一切星域。',
    combatPower: 3850,
    stats: {
      hpBonus: 680,
      speedBonus: 68,
      damageMult: 1.92,
      fireRateMult: 1.5,
      critBonus: 0.34,
      specialDesc: '全屬性巔峰加成，動態虹彩流光身軀與極限過載共振。',
    },
  },
};

// 42 Diverse Talismans across R, SR, SSR, and UR
export const TALISMANS: Record<string, Talisman> = {
  // --- UR TIER (Pink/Red Neon Rainbow, #ec4899) ---
  tesseract_core: {
    id: 'tesseract_core',
    name: '超立方體共振核心',
    title: '四維高壓樞紐',
    rarity: 'UR',
    color: '#ec4899',
    icon: 'Box',
    description: '四維空間能量共振，全武器攻擊力大幅暴增 45%，命中疊加【🌌虛空印記】（滿5層觸發奇點坍縮大傷）！',
    combatPower: 960,
    stats: { damageMult: 0.45, critBonus: 0.15, onHitElement: { element: 'VOID', chance: 0.55 } },
  },
  primal_geometry_jewel: {
    id: 'primal_geometry_jewel',
    name: '萬象幾何原石',
    title: '太初晶體基質',
    rarity: 'UR',
    color: '#ec4899',
    icon: 'Hexagon',
    description: '遠古幾何巨擘體內的太初晶核，提供全面的高額戰力提升！',
    combatPower: 1150,
    stats: { damageMult: 0.35, hpBonus: 400, critBonus: 0.18, fireRateMult: 0.22 },
  },
  void_singularity_eye: {
    id: 'void_singularity_eye',
    name: '虛空奇點之眼',
    title: '重力坍縮核心',
    rarity: 'UR',
    color: '#ec4899',
    icon: 'Disc',
    description: '引力奇點撕裂空間，對首領 +40% 傷害，命中必定疊加【🌌虛空印記】（滿5層空間坍縮爆傷）！',
    combatPower: 1020,
    stats: { bossDamageBonus: 0.40, magnetBonus: 200, damageMult: 0.25, onHitElement: { element: 'VOID', chance: 0.75 } },
  },
  quantum_chronos_gear: {
    id: 'quantum_chronos_gear',
    name: '量子時之齒輪',
    title: '時空相位閥門',
    rarity: 'UR',
    color: '#ec4899',
    icon: 'Zap',
    description: '扭曲局部時間流速，衝刺冷卻大幅縮減 40%，射速暴增！',
    combatPower: 980,
    stats: { dashCooldownMult: 0.60, fireRateMult: 0.35, damageMult: 0.2 },
  },
  ouroboros_coil: {
    id: 'ouroboros_coil',
    name: '銜尾蛇・無盡絞殺環',
    title: '永恆星環絞索',
    rarity: 'UR',
    color: '#ec4899',
    icon: 'Disc',
    description: '大幅增幅近戰衝撞與蛇環絞殺爆發，附帶超高暴擊與全傷加成！',
    combatPower: 1180,
    stats: { damageMult: 0.42, ramDamageMult: 1.8, critBonus: 0.22 },
  },
  astral_dragon_heart: {
    id: 'astral_dragon_heart',
    name: '星龍之心',
    title: '太古蒼龍龍核',
    rarity: 'UR',
    color: '#ec4899',
    icon: 'Flame',
    description: '星龍心核跳動不息，全傷 +40%、生命 +380、命中疊加【🔥熾焰烙印】（滿5層烈焰核爆）！',
    combatPower: 1220,
    stats: { damageMult: 0.40, hpBonus: 380, regenHpPerSec: 14, bossDamageBonus: 0.25, onHitElement: { element: 'BURN', chance: 0.70 } },
  },
  eclipse_crown_sigil: {
    id: 'eclipse_crown_sigil',
    name: '星蝕王冠聖印',
    title: '終焉皇權星紋',
    rarity: 'UR',
    color: '#ec4899',
    icon: 'Sparkles',
    description: '星蝕君王之印，全傷 +48%、暴擊 +24%、首領傷 +30%，命中疊加【🌌虛空印記】！',
    combatPower: 1260,
    stats: { damageMult: 0.48, critBonus: 0.24, bossDamageBonus: 0.30, onHitElement: { element: 'VOID', chance: 0.65 } },
  },
  tempest_god_core: {
    id: 'tempest_god_core',
    name: '天雷御神核',
    title: '九霄雷霆主樞',
    rarity: 'UR',
    color: '#ec4899',
    icon: 'Zap',
    description: '掌控九霄狂雷，攻速 +45%、彈藥貫穿 +3、衝刺冷卻 -35%，命中高機率疊加【⚡雷鳴印記】！',
    combatPower: 1210,
    stats: { fireRateMult: 0.45, pierceBonus: 3, dashCooldownMult: 0.65, onHitElement: { element: 'SHOCK', chance: 0.75 } },
  },
  crimson_nova_reactor: {
    id: 'crimson_nova_reactor',
    name: '超新星赤核',
    title: '恆星坍縮爐心',
    rarity: 'UR',
    color: '#ec4899',
    icon: 'Flame',
    description: '封存微型超新星的赤紅爐心，全傷暴增 +52%、生命 +320，命中高機率疊加【🔥熾焰烙印】！',
    combatPower: 1240,
    stats: { damageMult: 0.52, hpBonus: 320, critBonus: 0.16, onHitElement: { element: 'BURN', chance: 0.75 } },
  },
  eternal_glacier_throne: {
    id: 'eternal_glacier_throne',
    name: '永劫冰封王座',
    title: '絕對零度神座',
    rarity: 'UR',
    color: '#ec4899',
    icon: 'Snowflake',
    description: '永劫霜華護體，生命 +520、回血 +16/s、全傷 +32%，命中高機率疊加【❄️極寒霜印】！',
    combatPower: 1200,
    stats: { hpBonus: 520, regenHpPerSec: 16, damageMult: 0.32, onHitElement: { element: 'FROST', chance: 0.75 } },
  },

  // --- SSR TIER (Gold / Amber, #f59e0b) ---
  singularity_lens: {
    id: 'singularity_lens',
    name: '奇異重力透鏡',
    title: '微型黑洞磁吸器',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Disc',
    description: '全螢幕範圍內經驗核心與零件產生極限重力牽引，磁吸半徑激增！',
    combatPower: 620,
    stats: { magnetBonus: 180, damageMult: 0.18 },
  },
  quantum_flux_coil: {
    id: 'quantum_flux_coil',
    name: '超頻量子線圈',
    title: '光速激發電樞',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Zap',
    description: '突破熱能發射極限，巨幅加速全砲塔射擊頻率與衝刺冷卻！',
    combatPower: 680,
    stats: { fireRateMult: 0.32, dashCooldownMult: 0.75 },
  },
  aurora_prism: {
    id: 'aurora_prism',
    name: '極光高能棱鏡',
    title: '相干光學分束鏡',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Sparkles',
    description: '折射所有動能與雷射光束，全彈藥貫穿能力 +2，暴擊率激增！',
    combatPower: 720,
    stats: { pierceBonus: 2, critBonus: 0.2 },
  },
  hyperdrive_resonator: {
    id: 'hyperdrive_resonator',
    name: '超空間共振腔',
    title: '曲率激波發電機',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Flame',
    description: '蛇身衝撞與肉身掃擊威力提高 150%，附帶巨大擊退衝擊波！',
    combatPower: 650,
    stats: { ramDamageMult: 1.5, damageMult: 0.2 },
  },
  plasma_overdrive_cell: {
    id: 'plasma_overdrive_cell',
    name: '電漿過載電池',
    title: '高密聚變儲能罐',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Radio',
    description: '爆炸範圍擴大 50%、威力 +25%，命中疊加【🔥熾焰烙印】（滿5層引爆烈焰核爆）！',
    combatPower: 660,
    stats: { damageMult: 0.25, fireRateMult: 0.15, onHitElement: { element: 'BURN', chance: 0.55 } },
  },
  aegis_bulwark_rune: {
    id: 'aegis_bulwark_rune',
    name: '神盾壁壘符文',
    title: '絕對防禦銘文',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Shield',
    description: '蛇體防護耐久增加 300 點，肉身擋彈阻截效率大幅提升！',
    combatPower: 640,
    stats: { hpBonus: 300, regenHpPerSec: 6 },
  },
  crimson_frenzy_sigil: {
    id: 'crimson_frenzy_sigil',
    name: '緋紅狂襲印',
    title: '血月超頻戰紋',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Flame',
    description: '攻速 +38%、暴擊 +18%、命中疊加【🔥熾焰烙印】（滿5層引爆烈焰大傷）！',
    combatPower: 740,
    stats: { fireRateMult: 0.38, critBonus: 0.18, damageMult: 0.16, onHitElement: { element: 'BURN', chance: 0.50 } },
  },
  glacial_domain_core: {
    id: 'glacial_domain_core',
    name: '永凍領域核',
    title: '極寒結界晶柱',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Snowflake',
    description: '傷害 +26%、生命 +260，命中疊加【❄️極寒霜印】（滿5層觸發碎冰大爆傷）！',
    combatPower: 710,
    stats: { damageMult: 0.26, hpBonus: 260, magnetBonus: 140, onHitElement: { element: 'FROST', chance: 0.60 } },
  },
  thunder_chain_matrix: {
    id: 'thunder_chain_matrix',
    name: '雷鏈矩陣',
    title: '高壓連鎖導軌',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Zap',
    description: '貫穿 +2、連射 +28%，命中疊加【⚡雷鳴印記】（滿5層引爆連鎖天雷）！',
    combatPower: 730,
    stats: { pierceBonus: 2, fireRateMult: 0.28, critBonus: 0.14, onHitElement: { element: 'SHOCK', chance: 0.60 } },
  },
  venom_abyss_fang: {
    id: 'venom_abyss_fang',
    name: '深淵蝕毒蛇牙',
    title: '劇毒破甲毒囊',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Flame',
    description: '全傷 +30%、暴擊 +16%，命中疊加【☣️蝕甲毒素】（滿5層觸發酸蝕崩解大傷）！',
    combatPower: 740,
    stats: { damageMult: 0.30, critBonus: 0.16, onHitElement: { element: 'CORRODE', chance: 0.65 } },
  },
  celestial_rail_sight: {
    id: 'celestial_rail_sight',
    name: '天穹狙擊瞄具',
    title: '量子鎖敵光鏡',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Crosshair',
    description: '精準狙殺弱點，暴擊 +26%、彈藥貫穿 +2、對首領增傷 +22%！',
    combatPower: 750,
    stats: { critBonus: 0.26, pierceBonus: 2, bossDamageBonus: 0.22 },
  },
  astral_barrier_matrix: {
    id: 'astral_barrier_matrix',
    name: '星輝絕對屏障',
    title: '高維力場矩陣',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Shield',
    description: '極致坦度與反衝力場，生命 +420、每秒回血 +11、近戰衝撞 +110%！',
    combatPower: 720,
    stats: { hpBonus: 420, regenHpPerSec: 11, ramDamageMult: 1.1 },
  },
  photon_burst_turbine: {
    id: 'photon_burst_turbine',
    name: '光子爆發渦輪',
    title: '超光速脈衝機',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Zap',
    description: '全武器攻速 +42%、衝刺冷卻 -30%、磁吸半徑 +120！',
    combatPower: 735,
    stats: { fireRateMult: 0.42, dashCooldownMult: 0.70, magnetBonus: 120 },
  },
  void_rift_prism: {
    id: 'void_rift_prism',
    name: '虛空裂隙稜鏡',
    title: '次元折射晶體',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Hexagon',
    description: '撕開次元裂口，全傷 +24%、首領傷 +28%，命中疊加【🌌虛空印記】！',
    combatPower: 760,
    stats: { damageMult: 0.24, bossDamageBonus: 0.28, onHitElement: { element: 'VOID', chance: 0.55 } },
  },

  // --- SR TIER (Neon Purple, #a855f7) ---
  nanite_hull_matrix: {
    id: 'nanite_hull_matrix',
    name: '奈米重構甲片',
    title: '自我修復骨架',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Shield',
    description: '活體奈米蟲強化耐久，命中疊加【☣️蝕甲毒素】（滿5層引爆酸蝕崩解）！',
    combatPower: 460,
    stats: { hpBonus: 280, regenHpPerSec: 4, onHitElement: { element: 'CORRODE', chance: 0.45 } },
  },
  absolute_zero_shard: {
    id: 'absolute_zero_shard',
    name: '零點低溫晶簇',
    title: '絕對零度碎屑',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Snowflake',
    description: '傷害 +22%，命中疊加【❄️極寒霜印】（滿5層凍結引爆碎冰大傷）！',
    combatPower: 450,
    stats: { damageMult: 0.22, onHitElement: { element: 'FROST', chance: 0.45 } },
  },
  antimatter_thruster: {
    id: 'antimatter_thruster',
    name: '反物質推進噴口',
    title: '強衝量定向引擎',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Flame',
    description: '蛇身衝撞與肉身掃擊威力提高 100%，衝刺速度大幅增加。',
    combatPower: 480,
    stats: { ramDamageMult: 1.0, damageMult: 0.16 },
  },
  vampiric_siphon_node: {
    id: 'vampiric_siphon_node',
    name: '奈米汲能節點',
    title: '生物電汲取電極',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Zap',
    description: '每擊潰一組幾何敵人即時轉換微量生命，並提供 4 HP/s 自動修復！',
    combatPower: 490,
    stats: { regenHpPerSec: 8, hpBonus: 160 },
  },
  shadow_step_crest: {
    id: 'shadow_step_crest',
    name: '瞬影步紋',
    title: '相位閃襲徽章',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Zap',
    description: '大幅縮減衝刺冷卻 28%，並賦予 +14% 致命暴擊！',
    combatPower: 510,
    stats: { dashCooldownMult: 0.72, critBonus: 0.14 },
  },
  titan_ram_emblem: {
    id: 'titan_ram_emblem',
    name: '破城衝角章',
    title: '重裝近戰印記',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Shield',
    description: '近戰衝撞威力暴增 130%，額外提供 +240 最大生命！',
    combatPower: 520,
    stats: { ramDamageMult: 1.3, hpBonus: 240 },
  },
  star_harvest_orb: {
    id: 'star_harvest_orb',
    name: '星屑汲取珠',
    title: '星輝能量收集核',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Sparkles',
    description: '大幅擴大磁吸半徑 +180，兼顧 +14% 傷害與 +6 HP/s 再生！',
    combatPower: 470,
    stats: { magnetBonus: 180, damageMult: 0.14, regenHpPerSec: 6 },
  },
  kinetic_accelerator: {
    id: 'kinetic_accelerator',
    name: '動能彈道加速器',
    title: '電磁軌道激發管',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Crosshair',
    description: '全彈藥射速與飛行速度提高，機砲貫穿數 +1。',
    combatPower: 470,
    stats: { pierceBonus: 1, fireRateMult: 0.18, damageMult: 0.14 },
  },
  voltaic_arc_coil: {
    id: 'voltaic_arc_coil',
    name: '伏特電弧線圈',
    title: '高壓放電線環',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Zap',
    description: '攻速 +22%、暴擊 +12%，命中疊加【⚡雷鳴印記】（滿5層觸發連鎖天雷）！',
    combatPower: 495,
    stats: { fireRateMult: 0.22, critBonus: 0.12, onHitElement: { element: 'SHOCK', chance: 0.48 } },
  },
  magma_core_shard: {
    id: 'magma_core_shard',
    name: '熔岩核心碎片',
    title: '炙熱地核晶塊',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Flame',
    description: '全傷 +20%、衝撞 +90%，命中疊加【🔥熾焰烙印】（滿5層引爆烈焰核爆）！',
    combatPower: 505,
    stats: { damageMult: 0.20, ramDamageMult: 0.9, onHitElement: { element: 'BURN', chance: 0.48 } },
  },
  acidic_nanoswarm: {
    id: 'acidic_nanoswarm',
    name: '酸蝕奈米蟲群',
    title: '腐蝕微機矩陣',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Radio',
    description: '貫穿 +1、全傷 +18%，命中疊加【☣️蝕甲毒素】（滿5層酸蝕崩解）！',
    combatPower: 490,
    stats: { pierceBonus: 1, damageMult: 0.18, onHitElement: { element: 'CORRODE', chance: 0.50 } },
  },
  phase_warp_beacon: {
    id: 'phase_warp_beacon',
    name: '相位折躍信標',
    title: '微距空間導航器',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Disc',
    description: '衝刺冷卻 -26%、磁吸半徑 +160、最大生命 +180！',
    combatPower: 485,
    stats: { dashCooldownMult: 0.74, magnetBonus: 160, hpBonus: 180 },
  },

  // --- R TIER (Sky Blue, #38bdf8) ---
  reactive_armor_plate: {
    id: 'reactive_armor_plate',
    name: '反應裝甲護板',
    title: '外掛複合鋼板',
    rarity: 'R',
    color: '#38bdf8',
    icon: 'Shield',
    description: '抵擋幾何衝擊，巨蛇血量上限 +150。',
    combatPower: 260,
    stats: { hpBonus: 150 },
  },
  energy_recycler: {
    id: 'energy_recycler',
    name: '能量回收線圈',
    title: '磁場集能環',
    rarity: 'R',
    color: '#38bdf8',
    icon: 'Disc',
    description: '提高戰場能量利用率，經驗吸附範圍 +80。',
    combatPower: 250,
    stats: { magnetBonus: 80, damageMult: 0.08 },
  },
  overcharged_capacitor: {
    id: 'overcharged_capacitor',
    name: '過載電容組',
    title: '高頻放電器',
    rarity: 'R',
    color: '#38bdf8',
    icon: 'Zap',
    description: '提升放電頻率，暴擊率 +10%，傷害 +10%。',
    combatPower: 280,
    stats: { critBonus: 0.10, damageMult: 0.10 },
  },
  cryo_cooling_fin: {
    id: 'cryo_cooling_fin',
    name: '極寒散熱鰭片',
    title: '低溫冷卻翼片',
    rarity: 'R',
    color: '#38bdf8',
    icon: 'Snowflake',
    description: '生命 +130，命中機率疊加【❄️極寒霜印】緩速敵軍。',
    combatPower: 270,
    stats: { hpBonus: 130, onHitElement: { element: 'FROST', chance: 0.28 } },
  },
  spark_igniter_chip: {
    id: 'spark_igniter_chip',
    name: '高壓點火晶片',
    title: '脈衝觸發模組',
    rarity: 'R',
    color: '#38bdf8',
    icon: 'Zap',
    description: '強化火力節奏，攻速 +16%、暴擊 +8%。',
    combatPower: 275,
    stats: { fireRateMult: 0.16, critBonus: 0.08 },
  },
  titan_alloy_scale: {
    id: 'titan_alloy_scale',
    name: '泰坦合金鱗片',
    title: '強化衝撞外甲',
    rarity: 'R',
    color: '#38bdf8',
    icon: 'Shield',
    description: '蛇身近戰衝撞 +75%、最大生命 +140。',
    combatPower: 285,
    stats: { ramDamageMult: 0.75, hpBonus: 140 },
  },
  // --- 12 NEW RUNE STONES (武器專屬符文石 + 深淵奇石) ---
  gatling_overclock_stone: {
    id: 'gatling_overclock_stone',
    name: '火神彈鏈符文石',
    title: '【火神機砲】專屬符文石',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Crosshair',
    description: '火神機砲與全射速 +24%、彈體穿透 +2，傾瀉彈幕更致命。',
    combatPower: 760,
    stats: { fireRateMult: 0.24, pierceBonus: 2, damageMult: 0.14 },
  },
  laser_prism_stone: {
    id: 'laser_prism_stone',
    name: '極光折射符文石',
    title: '【貫穿雷射】專屬符文石',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Zap',
    description: '貫穿雷射與全傷害 +34%、暴擊率 +16%、對首領傷害 +28%。',
    combatPower: 1480,
    stats: { damageMult: 0.34, critBonus: 0.16, bossDamageBonus: 0.28 },
  },
  cryo_zero_stone: {
    id: 'cryo_zero_stone',
    name: '絕對霜裂符文石',
    title: '【急凍射線】專屬符文石',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Snowflake',
    description: '急凍射線與寒霜共振強化，生命 +260、命中 42% 疊加【❄️極寒霜印】。',
    combatPower: 790,
    stats: { hpBonus: 260, damageMult: 0.18, onHitElement: { element: 'FROST', chance: 0.42 } },
  },
  tesla_arc_stone: {
    id: 'tesla_arc_stone',
    name: '高壓連鎖符文石',
    title: '【泰斯拉電弧】專屬符文石',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Zap',
    description: '泰斯拉電弧跳躍增幅，攻速 +20%、命中 42% 疊加【⚡高壓雷印】。',
    combatPower: 810,
    stats: { fireRateMult: 0.2, critBonus: 0.1, onHitElement: { element: 'SHOCK', chance: 0.42 } },
  },
  plasma_nova_stone: {
    id: 'plasma_nova_stone',
    name: '聚變星核符文石',
    title: '【電漿迫擊砲】專屬符文石',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Flame',
    description: '電漿迫擊砲爆破增幅，傷害 +38%、命中 48% 疊加【🔥熾熱炎印】。',
    combatPower: 1520,
    stats: { damageMult: 0.38, bossDamageBonus: 0.24, onHitElement: { element: 'BURN', chance: 0.48 } },
  },
  drone_swarm_stone: {
    id: 'drone_swarm_stone',
    name: '蜂群協同符文石',
    title: '【無人機群】專屬符文石',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Disc',
    description: '浮游無人機與機動同步強化，攻速 +22%、移速 +34、磁吸 +120。',
    combatPower: 780,
    stats: { fireRateMult: 0.22, dashCooldownMult: 0.86, magnetBonus: 120 },
  },
  void_mirror_shard: {
    id: 'void_mirror_shard',
    name: '虛無鏡界原石',
    title: '深淵五萬米禁忌結晶',
    rarity: 'UR',
    color: '#ef4444',
    icon: 'Hexagon',
    description: '全傷害 +52%、暴擊 +22%、命中 58% 施加【🌌虛無蝕印】並對首領 +45% 傷害！',
    combatPower: 2680,
    stats: { damageMult: 0.52, critBonus: 0.22, bossDamageBonus: 0.45, onHitElement: { element: 'VOID', chance: 0.58 } },
  },
  slither_coil_stone: {
    id: 'slither_coil_stone',
    name: '盤蛇絞殺靈石',
    title: '包圍藝術大師之石',
    rarity: 'SSR',
    color: '#f59e0b',
    icon: 'Shield',
    description: '近戰衝撞 +140%、移速 +48、生命 +360，包圍截殺無往不利！',
    combatPower: 1440,
    stats: { ramDamageMult: 1.4, dashCooldownMult: 0.82, hpBonus: 360 },
  },
  crimson_fang_stone: {
    id: 'crimson_fang_stone',
    name: '緋紅毒牙晶石',
    title: '腐蝕貫穿原石',
    rarity: 'SR',
    color: '#a855f7',
    icon: 'Flame',
    description: '穿透 +2、傷害 +22%、命中 40% 疊加【☠️腐蝕毒印】瓦解敵軍裝甲。',
    combatPower: 740,
    stats: { pierceBonus: 2, damageMult: 0.22, onHitElement: { element: 'CORRODE', chance: 0.4 } },
  },
  starlight_prism_stone: {
    id: 'starlight_prism_stone',
    name: '星輝折射原石',
    title: '入門星辰結晶',
    rarity: 'R',
    color: '#38bdf8',
    icon: 'Sparkles',
    description: '傷害 +14%、暴擊率 +9%，穩定提升全武器輸出。',
    combatPower: 295,
    stats: { damageMult: 0.14, critBonus: 0.09 },
  },
  gravity_anchor_stone: {
    id: 'gravity_anchor_stone',
    name: '重力錨定原石',
    title: '穩態防禦結晶',
    rarity: 'R',
    color: '#38bdf8',
    icon: 'Shield',
    description: '生命 +180、每秒回復 +12 HP、磁吸半徑 +85。',
    combatPower: 290,
    stats: { hpBonus: 180, regenHpPerSec: 12, magnetBonus: 85 },
  },
  abyssal_crown_stone: {
    id: 'abyssal_crown_stone',
    name: '深淵王冠聖石',
    title: '終焉幾何至高核心',
    rarity: 'UR',
    color: '#ef4444',
    icon: 'Award',
    description: '生命 +520、全傷害 +46%、射速 +32%、對首領 +55% 傷害！',
    combatPower: 2820,
    stats: { hpBonus: 520, damageMult: 0.46, fireRateMult: 0.32, bossDamageBonus: 0.55 },
  },
  // --- 6 ULTRA-MYTHIC 【NEON 真霓虹】 RAINBOW RUNE STONES (超越 UR 猩紅的至高虹彩神石!) ---
  neon_prism_genesis: {
    id: 'neon_prism_genesis',
    name: '真霓虹・創世虹核',
    title: '🌈 真霓虹至高創世石',
    rarity: 'NEON',
    color: '#22d3ee',
    icon: 'Sparkles',
    description: '全傷害 +88%、射速 +45%、暴擊 +30%、對首領 +80%，命中 75% 施加【🌌虛無蝕印】！',
    combatPower: 5200,
    stats: { damageMult: 0.88, fireRateMult: 0.45, critBonus: 0.30, bossDamageBonus: 0.80, onHitElement: { element: 'VOID', chance: 0.75 } },
  },
  neon_ouroboros_infinity: {
    id: 'neon_ouroboros_infinity',
    name: '真霓虹・無限銜尾環',
    title: '🌈 真霓虹永恆循環石',
    rarity: 'NEON',
    color: '#f472b6',
    icon: 'Hexagon',
    description: '最大生命 +1,200、每秒回復 +45 HP、衝撞傷害 +260%、衝刺冷卻 -35%！',
    combatPower: 4950,
    stats: { hpBonus: 1200, regenHpPerSec: 45, ramDamageMult: 2.6, dashCooldownMult: 0.65 },
  },
  neon_hypernova_lens: {
    id: 'neon_hypernova_lens',
    name: '真霓虹・極光超新星',
    title: '🌈 真霓虹極光折射石',
    rarity: 'NEON',
    color: '#facc15',
    icon: 'Zap',
    description: '全傷害 +78%、穿透 +5、暴擊 +35%，命中 70% 疊加【⚡高壓雷印】引爆連鎖雷暴！',
    combatPower: 5100,
    stats: { damageMult: 0.78, pierceBonus: 5, critBonus: 0.35, onHitElement: { element: 'SHOCK', chance: 0.70 } },
  },
  neon_absolute_eclipse: {
    id: 'neon_absolute_eclipse',
    name: '真霓虹・虹蝕星火石',
    title: '🌈 真霓虹焚星原石',
    rarity: 'NEON',
    color: '#fb923c',
    icon: 'Flame',
    description: '全傷害 +82%、對首領 +95%、生命 +680，命中 72% 疊加【🔥熾熱炎印】焚毀萬物！',
    combatPower: 5050,
    stats: { damageMult: 0.82, bossDamageBonus: 0.95, hpBonus: 680, onHitElement: { element: 'BURN', chance: 0.72 } },
  },
  neon_glacial_aurora: {
    id: 'neon_glacial_aurora',
    name: '真霓虹・極光永凍晶',
    title: '🌈 真霓虹極地神晶',
    rarity: 'NEON',
    color: '#38bdf8',
    icon: 'Snowflake',
    description: '生命 +950、全傷害 +68%、射速 +40%，命中 72% 施加【❄️極寒霜印】瞬凍全場！',
    combatPower: 4880,
    stats: { hpBonus: 950, damageMult: 0.68, fireRateMult: 0.40, onHitElement: { element: 'FROST', chance: 0.72 } },
  },
  neon_celestial_singularity: {
    id: 'neon_celestial_singularity',
    name: '真霓虹・天穹奇點石',
    title: '🌈 真霓虹全維奇點',
    rarity: 'NEON',
    color: '#c084fc',
    icon: 'Award',
    description: '全傷害 +75%、射速 +42%、暴擊 +28%、磁吸 +300、穿透 +4，全能無雙神石！',
    combatPower: 5350,
    stats: { damageMult: 0.75, fireRateMult: 0.42, critBonus: 0.28, magnetBonus: 300, pierceBonus: 4 },
  },
};

export const DEFAULT_INVENTORY: GachaInventory = {
  ownedAvatars: ['vanguard_striker', 'jade_dragon', 'cyber_samurai'],
  equippedAvatar: 'vanguard_striker',
  ownedTalismans: ['reactive_armor_plate', 'nanite_hull_matrix'],
  talismanLevels: {
    reactive_armor_plate: 1,
    nanite_hull_matrix: 1,
  },
  equippedTalismans: ['reactive_armor_plate', 'nanite_hull_matrix'],
  pityCounter: 0,
};

export function calculateCombatPower(inventory: GachaInventory): number {
  const avatar = SERPENT_AVATARS[inventory.equippedAvatar] || SERPENT_AVATARS.vanguard_striker;
  let cp = avatar.combatPower;

  for (const tid of inventory.equippedTalismans) {
    const t = TALISMANS[tid];
    if (t) {
      const lvl = inventory.talismanLevels[tid] || 1;
      // Multiplied by duplicate level stack
      cp += Math.round(t.combatPower * (1 + (lvl - 1) * 0.3));
    }
  }

  return cp;
}

export interface CombinedGachaStats {
  avatarId: string;
  avatarColor: string;
  avatarAccent: string;
  skinStyle: SnakeSkinStyle;
  hpBonus: number;
  speedBonus: number;
  damageMult: number;
  fireRateMult: number;
  critBonus: number;
  magnetBonus: number;
  dashCooldownMult: number;
  ramDamageMult: number;
  pierceBonus: number;
  bossDamageBonus: number;
  regenHpPerSec: number;
  specialDesc: string;
  overdriveGainMult: number;
  parryWindowBonus: number;
  dodgeHealBonus: number;
  activeCombos: TalismanCombo[];
  elementalInflictRates: Record<ElementalAffixType, number>;
}

export interface HexStats {
  atk: number;       // 攻擊
  def: number;       // 防禦/血量
  spd: number;       // 機動/冷卻
  crit: number;      // 暴擊
  overdrive: number; // 過載充能
  regen: number;     // 回復/磁吸
}

export type TalismanTag = '虛空' | '星蝕' | '雷霆' | '疾風' | '鐵壁';

export interface TalismanProfile {
  tag: TalismanTag;
  affixes: string[];
  hex: HexStats;
}

export interface TalismanCombo {
  id: string;
  name: string;
  requirement: string;
  effect: string;
  color: string;
}

export function getTalismanProfile(talismanId: string): TalismanProfile {
  const t = TALISMANS[talismanId];
  if (!t) {
    return { tag: '虛空', affixes: [], hex: { atk: 20, def: 20, spd: 20, crit: 20, overdrive: 20, regen: 20 } };
  }
  const s = t.stats;
  const rarityBase = t.rarity === 'UR' ? 42 : t.rarity === 'SSR' ? 32 : t.rarity === 'SR' ? 22 : 14;

  // Determine elemental/synergy tag from stats
  let tag: TalismanTag = '雷霆';
  if (s.bossDamageBonus || t.id.includes('void') || t.id.includes('tesseract')) tag = '虛空';
  else if (s.damageMult && s.critBonus) tag = '星蝕';
  else if (s.dashCooldownMult || s.fireRateMult) tag = '疾風';
  else if (s.hpBonus || s.regenHpPerSec || s.ramDamageMult) tag = '鐵壁';

  const affixes: string[] = [];
  if (s.damageMult) affixes.push(`【破軍】攻擊 +${Math.round(s.damageMult * 100)}%`);
  if (s.critBonus) affixes.push(`【致命】暴擊 +${Math.round(s.critBonus * 100)}%`);
  if (s.hpBonus) affixes.push(`【鐵壁】生命 +${s.hpBonus}`);
  if (s.fireRateMult) affixes.push(`【連射】攻速 +${Math.round(s.fireRateMult * 100)}%`);
  if (s.dashCooldownMult) affixes.push(`【時空】閃避冷卻 -${Math.round((1 - s.dashCooldownMult) * 100)}%`);
  if (s.bossDamageBonus) affixes.push(`【弒神】首領傷 +${Math.round(s.bossDamageBonus * 100)}%`);
  if (s.magnetBonus) affixes.push(`【引力】磁吸 +${s.magnetBonus}`);
  if (s.regenHpPerSec) affixes.push(`【再生】回血 +${s.regenHpPerSec}/s`);
  if (s.ramDamageMult) affixes.push(`【破城】衝撞 +${Math.round(s.ramDamageMult * 100)}%`);
  if (s.onHitElement) {
    const elLabels: Record<ElementalAffixType, string> = {
      BURN: '【🔥熾焰疊層】滿5層烈焰核爆',
      FROST: '【❄️極寒疊層】滿5層碎冰爆傷',
      SHOCK: '【⚡雷鳴疊層】滿5層天雷連鎖',
      CORRODE: '【☣️蝕甲疊層】滿5層酸蝕崩解',
      VOID: '【🌌虛空疊層】滿5層奇點坍縮',
    };
    affixes.push(elLabels[s.onHitElement.element]);
  }
  if (affixes.length === 0) affixes.push('【共振】過載充能 +15%');

  const hex: HexStats = {
    atk: Math.min(100, Math.round(rarityBase + (s.damageMult || 0) * 140 + (s.bossDamageBonus || 0) * 90)),
    def: Math.min(100, Math.round(rarityBase + (s.hpBonus || 0) * 0.14 + (s.ramDamageMult || 0) * 50)),
    spd: Math.min(100, Math.round(rarityBase + (s.fireRateMult || 0) * 140 + (s.dashCooldownMult ? (1 - s.dashCooldownMult) * 140 : 0))),
    crit: Math.min(100, Math.round(rarityBase + (s.critBonus || 0) * 260)),
    overdrive: Math.min(100, Math.round(rarityBase + (t.rarity === 'UR' ? 38 : t.rarity === 'SSR' ? 28 : 18))),
    regen: Math.min(100, Math.round(rarityBase + (s.regenHpPerSec || 0) * 14 + (s.magnetBonus || 0) * 0.22)),
  };

  return { tag, affixes, hex };
}

export function getActiveTalismanCombos(equippedIds: string[]): TalismanCombo[] {
  const combos: TalismanCombo[] = [];
  const tagCounts: Record<string, number> = {};
  for (const id of equippedIds) {
    const p = getTalismanProfile(id);
    tagCounts[p.tag] = (tagCounts[p.tag] || 0) + 1;
  }

  if ((tagCounts['虛空'] || 0) + (tagCounts['星蝕'] || 0) >= 2) {
    combos.push({
      id: 'void_eclipse',
      name: '組合技：虛空星蝕・滅神斬',
      requirement: '虛空 / 星蝕 護符 ≥ 2',
      effect: '過載充能 +35% · 首領增傷 +20%',
      color: '#ec4899',
    });
  }
  if ((tagCounts['疾風'] || 0) + (tagCounts['雷霆'] || 0) >= 2) {
    combos.push({
      id: 'gale_thunder',
      name: '組合技：疾風雷霆・瞬影連擊',
      requirement: '疾風 / 雷霆 護符 ≥ 2',
      effect: '閃避額外回血 +12 HP · 攻速 +15%',
      color: '#38bdf8',
    });
  }
  if ((tagCounts['鐵壁'] || 0) >= 2) {
    combos.push({
      id: 'iron_bastion',
      name: '組合技：鐵壁霸體・完美彈反',
      requirement: '鐵壁 護符 ≥ 2',
      effect: '完美格擋窗口 +0.12 秒 · 生命 +200',
      color: '#f59e0b',
    });
  }
  if ((tagCounts['雷霆'] || 0) >= 1 && (tagCounts['星蝕'] || 0) >= 1) {
    combos.push({
      id: 'thunder_eclipse',
      name: '連鎖符文：雷霆星蝕・超導核爆',
      requirement: '雷霆 ≥ 1 且 星蝕 ≥ 1',
      effect: '暴擊 +14% · 全傷害 +18%',
      color: '#fb923c',
    });
  }
  if ((tagCounts['鐵壁'] || 0) >= 1 && (tagCounts['疾風'] || 0) >= 1) {
    combos.push({
      id: 'bastion_gale',
      name: '連鎖符文：鐵壁疾風・霸體突擊',
      requirement: '鐵壁 ≥ 1 且 疾風 ≥ 1',
      effect: '近戰衝撞 +80% · 閃避冷卻 -15%',
      color: '#34d399',
    });
  }
  const maxSameTag = Math.max(0, ...Object.values(tagCounts));
  if (maxSameTag >= 4) {
    combos.push({
      id: 'mono_domain',
      name: '連鎖符文：四星同源・極限領域',
      requirement: '任一同系護符 ≥ 4',
      effect: '全傷害 +32% · 暴擊 +12%',
      color: '#c084fc',
    });
  }
  if (equippedIds.length >= 6) {
    combos.push({
      id: 'hex_array',
      name: '連鎖符文：六星萬象・星穹大陣',
      requirement: '裝備滿 6 個護符槽位',
      effect: '全傷害 +22% · 攻速 +18% · 生命 +250',
      color: '#22d3ee',
    });
  }
  if (equippedIds.length >= 3) {
    combos.push({
      id: 'trinity_overdrive',
      name: '組合技：三星共振・核心過載',
      requirement: '裝備 3 個以上護符',
      effect: '全傷害 +15% · 過載充能 +25%',
      color: '#facc15',
    });
  }
  return combos;
}

function prestigeHexCurve(raw: number, halfPoint: number): number {
  if (raw <= 0) return 6;
  // Steep asymptotic curve: starter ~15-25, SSR ~45-65, only full high-star UR + Chain Combos can approach 90-100!
  const v = 6 + 94 * (raw / (raw + halfPoint));
  return Math.min(100, Math.round(v));
}

export function getCombinedHexStats(inventory: GachaInventory): HexStats {
  const stats = getCombinedGachaStats(inventory);
  return {
    atk: prestigeHexCurve(Math.max(0, stats.damageMult - 1) * 1.1 + stats.bossDamageBonus * 0.9 + stats.pierceBonus * 0.08, 3.6),
    def: prestigeHexCurve(stats.hpBonus / 950 + Math.max(0, stats.ramDamageMult - 1) * 0.45, 3.4),
    spd: prestigeHexCurve(Math.max(0, stats.fireRateMult - 1) * 1.1 + Math.max(0, 1 - stats.dashCooldownMult) * 1.8 + stats.speedBonus / 120, 3.2),
    crit: prestigeHexCurve(stats.critBonus * 2.2, 2.8),
    overdrive: prestigeHexCurve(Math.max(0, stats.overdriveGainMult - 1) * 1.4 + stats.activeCombos.length * 0.55, 4.2),
    regen: prestigeHexCurve(stats.regenHpPerSec * 0.09 + stats.dodgeHealBonus * 0.05 + stats.magnetBonus / 650, 3.5),
  };
}

export function getCombinedGachaStats(inventory: GachaInventory): CombinedGachaStats {
  const avatar = SERPENT_AVATARS[inventory.equippedAvatar] || SERPENT_AVATARS.vanguard_striker;
  
  let hpBonus = avatar.stats.hpBonus;
  let speedBonus = avatar.stats.speedBonus;
  let damageMult = avatar.stats.damageMult;
  let fireRateMult = avatar.stats.fireRateMult;
  let critBonus = avatar.stats.critBonus;
  let magnetBonus = 0;
  let dashCooldownMult = 1.0;
  let ramDamageMult = 1.0;
  let pierceBonus = 0;
  let bossDamageBonus = 0;
  let regenHpPerSec = 0;
  const elementalInflictRates: Record<ElementalAffixType, number> = {
    BURN: 0,
    FROST: 0,
    SHOCK: 0,
    CORRODE: 0,
    VOID: 0,
  };

  for (const tid of inventory.equippedTalismans) {
    const t = TALISMANS[tid];
    if (!t) continue;
    const lvl = inventory.talismanLevels[tid] || 1;
    const stackFactor = 1 + (lvl - 1) * 0.25;

    if (t.stats.damageMult) damageMult += t.stats.damageMult * stackFactor;
    if (t.stats.fireRateMult) fireRateMult += t.stats.fireRateMult * stackFactor;
    if (t.stats.hpBonus) hpBonus += Math.round(t.stats.hpBonus * stackFactor);
    if (t.stats.magnetBonus) magnetBonus += Math.round(t.stats.magnetBonus * stackFactor);
    if (t.stats.critBonus) critBonus += t.stats.critBonus * stackFactor;
    if (t.stats.dashCooldownMult) dashCooldownMult *= Math.pow(t.stats.dashCooldownMult, 1 + (lvl - 1) * 0.1);
    if (t.stats.ramDamageMult) ramDamageMult += t.stats.ramDamageMult * stackFactor;
    if (t.stats.pierceBonus) pierceBonus += t.stats.pierceBonus;
    if (t.stats.bossDamageBonus) bossDamageBonus += t.stats.bossDamageBonus * stackFactor;
    if (t.stats.regenHpPerSec) regenHpPerSec += t.stats.regenHpPerSec * stackFactor;
    if (t.stats.onHitElement) {
      elementalInflictRates[t.stats.onHitElement.element] += t.stats.onHitElement.chance * stackFactor;
    }
  }

  const activeCombos = getActiveTalismanCombos(inventory.equippedTalismans);
  let overdriveGainMult = 1.0;
  let parryWindowBonus = 0;
  let dodgeHealBonus = 0;

  for (const combo of activeCombos) {
    if (combo.id === 'void_eclipse') {
      overdriveGainMult += 0.35;
      bossDamageBonus += 0.20;
    } else if (combo.id === 'gale_thunder') {
      dodgeHealBonus += 12;
      fireRateMult += 0.15;
    } else if (combo.id === 'iron_bastion') {
      parryWindowBonus += 0.12;
      hpBonus += 200;
    } else if (combo.id === 'trinity_overdrive') {
      damageMult += 0.15;
      overdriveGainMult += 0.25;
    } else if (combo.id === 'thunder_eclipse') {
      critBonus += 0.14;
      damageMult += 0.18;
    } else if (combo.id === 'bastion_gale') {
      ramDamageMult += 0.80;
      dashCooldownMult *= 0.85;
    } else if (combo.id === 'mono_domain') {
      damageMult += 0.32;
      critBonus += 0.12;
    } else if (combo.id === 'hex_array') {
      damageMult += 0.22;
      fireRateMult += 0.18;
      hpBonus += 250;
    }
  }

  return {
    avatarId: avatar.id,
    avatarColor: avatar.color,
    avatarAccent: avatar.accentColor,
    skinStyle: avatar.skinStyle,
    hpBonus,
    speedBonus,
    damageMult,
    fireRateMult,
    critBonus,
    magnetBonus,
    dashCooldownMult,
    ramDamageMult,
    pierceBonus,
    bossDamageBonus,
    regenHpPerSec,
    specialDesc: avatar.stats.specialDesc,
    overdriveGainMult,
    parryWindowBonus,
    dodgeHealBonus,
    activeCombos,
    elementalInflictRates,
  };
}

export interface OptimalLoadoutResult {
  equippedTalismans: string[];
  score: number;
  activeCombos: TalismanCombo[];
  effectiveDpsMult: number;
}

function evaluateLoadoutScore(inventory: GachaInventory, equipped: string[]): { score: number; dpsMult: number; combos: TalismanCombo[] } {
  const stats = getCombinedGachaStats({ ...inventory, equippedTalismans: equipped });
  const effCrit = Math.min(1, 0.15 + stats.critBonus);
  const dpsMult =
    stats.damageMult *
    stats.fireRateMult *
    (1 + effCrit * 0.85) *
    (1 + stats.bossDamageBonus * 0.45) *
    (1 + stats.pierceBonus * 0.07);
  const sustainMult =
    1 +
    stats.hpBonus / 3200 +
    stats.regenHpPerSec * 0.012 +
    Math.max(0, stats.ramDamageMult - 1) * 0.12 +
    (1 - stats.dashCooldownMult) * 0.15;
  const elemRates = stats.elementalInflictRates;
  const elemSynergy = 1 + (elemRates.BURN + elemRates.FROST + elemRates.SHOCK + elemRates.CORRODE + elemRates.VOID * 1.35) * 0.14;
  const comboSynergy = 1 + stats.activeCombos.length * 0.06;
  return {
    score: Math.round(dpsMult * sustainMult * comboSynergy * elemSynergy * 1000),
    dpsMult: dpsMult * elemSynergy,
    combos: stats.activeCombos,
  };
}

/**
 * Computes the mathematically strongest 6-slot Talisman loadout from owned talismans,
 * factoring in Star Levels (stackFactor), Damage × FireRate × Crit × BossDmg, Affixes, and Chain Combos!
 */
export function computeOptimalTalismanLoadout(inventory: GachaInventory, maxSlots: number = 6): OptimalLoadoutResult {
  const owned = inventory.ownedTalismans.filter((id) => Boolean(TALISMANS[id]));
  if (owned.length === 0) {
    return { equippedTalismans: [], score: 0, activeCombos: [], effectiveDpsMult: 1 };
  }

  // Step 1: Greedy build slot-by-slot (allows both diverse Chain Combos AND high-star stacking!)
  const best: string[] = [];
  for (let slot = 0; slot < maxSlots; slot++) {
    let bestId = owned[0];
    let bestVal = -1;
    for (const id of owned) {
      const ev = evaluateLoadoutScore(inventory, [...best, id]);
      if (ev.score > bestVal) {
        bestVal = ev.score;
        bestId = id;
      }
    }
    best.push(bestId);
  }

  // Step 2: Coordinate-descent local swap search to unlock multi-piece Chain Combos (e.g. 4-piece Mono Domain)
  let currentEval = evaluateLoadoutScore(inventory, best);
  for (let round = 0; round < 3; round++) {
    let improved = false;
    for (let s = 0; s < best.length; s++) {
      for (const id of owned) {
        if (best[s] === id) continue;
        const trial = [...best];
        trial[s] = id;
        const ev = evaluateLoadoutScore(inventory, trial);
        if (ev.score > currentEval.score) {
          best[s] = id;
          currentEval = ev;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }

  return {
    equippedTalismans: best,
    score: currentEval.score,
    activeCombos: currentEval.combos,
    effectiveDpsMult: currentEval.dpsMult,
  };
}
