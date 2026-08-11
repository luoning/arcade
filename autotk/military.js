// ⚔️ 汉末三国「部众三维矩阵」军事模型 (military.js)
// 由 demo/military_model.js 提炼的正式模块,游戏本体与沙盘共用。
// 设计规范见 docs/plans 关联文档:autotk/docs/military_system.md
(function (global) {
  'use strict';

  // 1. 基础兵科配置
  const CORE_BRANCHES = {
    SWD: { name: "短兵", baseAttack: 2.0, baseDefense: 1.5, weight: 1 },
    LNC: { name: "长兵", baseAttack: 1.0, baseDefense: 2.5, weight: 2 },
    RNG: { name: "远射", baseAttack: 2.5, baseDefense: 0.8, weight: 1 },
    CAV: { name: "突骑", baseAttack: 3.0, baseDefense: 1.0, weight: 3 }
  };

  // 2. 护甲制式
  const ARMOR_CLASSES = {
    ARM_NONE: { name: "无甲", defenseMod: 0.0, speedMod: 0.0 },
    ARM_LEATHER: { name: "犀皮甲", defenseMod: 0.25, speedMod: 0.0 },
    "ARM_扎甲": { name: "扎甲", defenseMod: 0.60, speedMod: -0.03 },
    "ARM_具装": { name: "马铠具装", defenseMod: 1.20, speedMod: -0.25 } // 仅骑兵
  };

  // 3. 兵刃与远射制式
  const WEAPON_SYSTEMS = {
    WEP_STANDARD: { name: "普通武器", attackMod: 0.0, tags: [] },
    "WEP_鋼铤": { name: "百炼钢铤", attackMod: 0.5, tags: ["pierce"] }, // 破甲
    "WEP_劈山斧": { name: "重劈大斧", attackMod: 0.4, tags: ["axe_shield_breaker"] },
    "WEP_大黄弩": { name: "大黄弩", attackMod: 0.8, tags: ["volley_boost"] },
    "WEP_连弩": { name: "元戎连弩", attackMod: 0.3, tags: ["double_shoot"] },
    "WEP_马槊": { name: "马槊", attackMod: 0.6, tags: ["charge"] }
  };

  // 4. 训练体系
  const TRAINING_DOCTRINES = {
    DOC_STANDARD: { name: "寻常训法", attackMod: 0.0, defenseMod: 0.0, speedMod: 0.0 },
    DOC_OFFENSIVE: { name: "攻坚先登", attackMod: 0.25, defenseMod: -0.10, speedMod: 0.0 },
    DOC_DEFENSIVE: { name: "牙门固守", attackMod: 0.0, defenseMod: 0.30, speedMod: -0.15 },
    DOC_SKIRMISH: { name: "袭掠飞骑", attackMod: 0.0, defenseMod: -0.15, speedMod: 0.15 }
  };

  // 5. 各兵科等级上下限(等级下限 / 上限)
  const BRANCH_LEVEL_RANGES = {
    SWD: [1, 3],
    LNC: [1, 4],
    RNG: [1, 3],
    CAV: [2, 4]
  };

  // 5.5 势力专属特种部队(转换条件与特权)
  // city: "陈留" 表示需占领【陈留】或本势力都城
  const SPECIAL_TROOPS = [
    { id: "huba", faction: "曹操", branch: "CAV", armor: "ARM_具装", weapon: "WEP_马槊", levelMin: 3, city: "陈留", name: "重装虎豹骑", attackMult: 2.0, desc: "野战强攻战力翻倍,破城不乱" },
    { id: "baier", faction: "刘备", branch: "LNC", armor: "ARM_扎甲", weapon: "WEP_鋼铤", levelMin: 3, name: "白耳兵", defenseMult: 1.8, desc: "固守防御 +80%,防线不崩" },
    { id: "daji", faction: "袁绍", branch: "LNC", armor: "ARM_扎甲", weapon: "WEP_劈山斧", levelMin: 3, name: "大戟士", pikeVsCav: 2.5, desc: "对攻方突骑 250% 克制阻滞" },
    { id: "feijiang", faction: "吕布", branch: "CAV", armor: "ARM_LEATHER", weapon: "WEP_大黄弩", levelMin: 3, name: "并州飞将", attackMult: 1.5, desc: "骑射袭掠,强攻战力 +50%" }
  ];

  // 5.6 势力被动战斗加成(绝地反击等)
  const FACTION_PASSIVES = {
    "曹操": { defenseMult: 1.35 } // 绝地反击:守城防御战力 +35%
  };

  // 6. 动态历史称谓生成引擎
  function getUnitHistoricalName(branch, armor, weapon, doctrine, faction) {
    if (faction === "曹操" && branch === "CAV" && armor === "ARM_具装" && weapon === "WEP_马槊") {
      return "重装虎豹骑";
    }
    if (faction === "刘备" && branch === "LNC" && armor === "ARM_扎甲" && weapon === "WEP_鋼铤") {
      return "白耳兵";
    }
    if (faction === "袁绍" && branch === "LNC" && armor === "ARM_扎甲" && weapon === "WEP_劈山斧") {
      return "大戟士";
    }
    if (faction === "吕布" && branch === "CAV" && armor === "ARM_LEATHER" && weapon === "WEP_大黄弩") {
      return "并州飞将";
    }
    if (faction === "孙权" && branch === "SWD" && armor === "ARM_扎甲" && weapon === "WEP_劈山斧") {
      return "丹阳精兵";
    }
    if (faction === "孟获" && branch === "LNC" && armor === "ARM_NONE" && weapon === "WEP_STANDARD") {
      return "南蛮藤甲军";
    }
    if (faction === "公孙瓒" && branch === "CAV" && armor === "ARM_LEATHER" && weapon === "WEP_大黄弩") {
      return "白马义从";
    }

    if (branch === "SWD") {
      if (doctrine === "DOC_OFFENSIVE") return "先登锐士";
      if (armor === "ARM_扎甲" && weapon === "WEP_劈山斧") return "重甲破阵士";
      if (armor === "ARM_扎甲") return "扎甲先锋";
      if (armor === "ARM_LEATHER" && weapon === "WEP_劈山斧") return "白刃解烦卫";
      if (armor === "ARM_LEATHER") return "环首刀手";
      return "轻装刀手";
    }
    if (branch === "LNC") {
      if (doctrine === "DOC_DEFENSIVE") return "牙门御寇卫";
      if (weapon === "WEP_鋼铤") return "百炼破甲士";
      if (weapon === "WEP_劈山斧") return "积弩戟盾兵";
      if (armor === "ARM_扎甲") return "持戟甲卫";
      if (armor === "ARM_NONE") return "持矛役从";
      return "列阵矛士";
    }
    if (branch === "RNG") {
      if (weapon === "WEP_大黄弩") return "大黄弩士";
      if (weapon === "WEP_连弩") return "元戎弩卫";
      if (armor === "ARM_扎甲") return "扎甲控弦士";
      if (armor === "ARM_NONE") return "散地弓手";
      return "控弦弩手";
    }
    if (branch === "CAV") {
      if (doctrine === "DOC_SKIRMISH") return "并州飞骑";
      if (weapon === "WEP_马槊" && armor === "ARM_具装") return "重装虎豹骑";
      if (weapon === "WEP_马槊" && armor === "ARM_扎甲") return "槊血铁骑";
      if (armor === "ARM_NONE") return "游侠突骑";
      return "轻装骁骑";
    }
    return "役卒";
  }

  // 查询某势力在该配置下是否可形成特种部队
  function getSpecialTroop(faction, branch, armor, weapon, level) {
    if (!faction) return null;
    return SPECIAL_TROOPS.find(t =>
      t.faction === faction && t.branch === branch &&
      t.armor === armor && t.weapon === weapon && level >= t.levelMin
    ) || null;
  }

  // 7. 单兵战力计算
  function calculateSingleUnitStats(branchId, armorId, weaponId, doctrineId, level) {
    const branch = CORE_BRANCHES[branchId];
    const armor = ARMOR_CLASSES[armorId] || { defenseMod: 0, speedMod: 0 };
    const weapon = WEAPON_SYSTEMS[weaponId] || { attackMod: 0, tags: [] };
    const doctrine = TRAINING_DOCTRINES[doctrineId] || { attackMod: 0, defenseMod: 0, speedMod: 0 };

    if (!branch) return { attack: 0, defense: 0, speed: 0 };

    // 等级加成 (一阶0%，二阶20%，三阶45%，四阶75%)
    let lvlBonus = 0;
    if (level === 2) lvlBonus = 0.20;
    if (level === 3) lvlBonus = 0.45;
    if (level === 4) lvlBonus = 0.75;

    let attack = branch.baseAttack;
    let defense = branch.baseDefense;

    attack = attack * (1 + lvlBonus) * (1 + weapon.attackMod + doctrine.attackMod);
    defense = defense * (1 + lvlBonus) * (1 + armor.defenseMod + doctrine.defenseMod);

    let speed = 1.0 + armor.speedMod + doctrine.speedMod;

    return {
      attack: parseFloat(attack.toFixed(2)),
      defense: parseFloat(defense.toFixed(2)),
      speed: parseFloat(speed.toFixed(2))
    };
  }

  // 8. 攻守两军总战力与胜率结算引擎
  function runBattleSimulation(attacker, defender) {
    let attPower = 0;
    let defPower = 0;

    attacker.troops.forEach(t => {
      const stats = calculateSingleUnitStats(t.branch, t.armor, t.weapon, t.doctrine, t.level);
      let troopPower = stats.attack * t.count;

      // 特种部队特权:强攻加成
      const sp = getSpecialTroop(attacker.faction, t.branch, t.armor, t.weapon, t.level);
      if (sp && sp.attackMult) {
        troopPower *= sp.attackMult;
      }

      // 突骑冲锋加成
      if (t.branch === "CAV" && t.weapon === "WEP_马槊") {
        troopPower *= 1.6;
      }
      // 攻坚战法加成
      if (t.doctrine === "DOC_OFFENSIVE") {
        troopPower *= 1.25;
      }

      attPower += troopPower;
    });

    // 攻城军器修饰
    if (attacker.engines.chongche > 0) {
      attPower *= (1 + attacker.engines.chongche * 0.15);
    }

    defender.troops.forEach(t => {
      const stats = calculateSingleUnitStats(t.branch, t.armor, t.weapon, t.doctrine, t.level);
      let troopPower = stats.defense * t.count;

      const sp = getSpecialTroop(defender.faction, t.branch, t.armor, t.weapon, t.level);

      // 枪矛拒马克骑
      const hasAttackerCavalry = attacker.troops.some(at => at.branch === "CAV");
      if (t.branch === "LNC" && hasAttackerCavalry) {
        troopPower *= (sp && sp.pikeVsCav) ? sp.pikeVsCav : 2.0;
      }

      // 特种部队特权:固守加成
      if (sp && sp.defenseMult) {
        troopPower *= sp.defenseMult;
      }

      // 固守战法加成
      if (t.doctrine === "DOC_DEFENSIVE") {
        troopPower *= 1.3;
      }

      defPower += troopPower;
    });

    // 城防繁荣度修饰
    let cityDefenseMul = 1.0 + (defender.cityValue / 100000) * 0.5;
    if (attacker.engines.chongche > 0) {
      cityDefenseMul = 1.0;
    }
    defPower *= cityDefenseMul;

    // 守城器械修饰
    if (defender.engines.quanti > 0) {
      defPower *= 1.1;
    }

    // 势力被动:曹操【绝地反击】守城防御战力提升
    if (defender.faction && FACTION_PASSIVES[defender.faction]) {
      defPower *= FACTION_PASSIVES[defender.faction].defenseMult || 1;
    }

    let winRate = (attPower / (attPower + defPower)) * 100;
    if (isNaN(winRate)) winRate = 50;
    winRate = Math.min(95, Math.max(5, winRate));

    return {
      attPower: parseFloat(attPower.toFixed(2)),
      defPower: parseFloat(defPower.toFixed(2)),
      winRate: parseFloat(winRate.toFixed(1))
    };
  }

  // 9. 组合合法性校验(仅具装可骑兵、仅骑兵可马槊)
  function isValidArmorForBranch(branchId, armorId) {
    if (armorId === "ARM_具装") return branchId === "CAV";
    return true;
  }

  function isValidWeaponForBranch(branchId, weaponId) {
    if (weaponId === "WEP_马槊") return branchId === "CAV";
    return true;
  }

  function isValidCombo(branchId, armorId, weaponId) {
    return isValidArmorForBranch(branchId, armorId) && isValidWeaponForBranch(branchId, weaponId);
  }

  function getBranchLevelRange(branchId) {
    const range = BRANCH_LEVEL_RANGES[branchId];
    return range ? range.slice() : [1, 1];
  }

  global.MilitaryModel = {
    CORE_BRANCHES,
    ARMOR_CLASSES,
    WEAPON_SYSTEMS,
    TRAINING_DOCTRINES,
    BRANCH_LEVEL_RANGES,
    SPECIAL_TROOPS,
    FACTION_PASSIVES,
    getUnitHistoricalName,
    getSpecialTroop,
    calculateSingleUnitStats,
    runBattleSimulation,
    isValidArmorForBranch,
    isValidWeaponForBranch,
    isValidCombo,
    getBranchLevelRange
  };
})(typeof window !== 'undefined' ? window : globalThis);
