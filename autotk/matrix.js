// 部众矩阵推演面板:兵科 × 护甲 × 兵刃 × 训法 × 等级 实时预览与合法性校验
(() => {
  'use strict';

  const M = window.MilitaryModel;
  if (!M) return;

  const $ = (id) => document.getElementById(id);
  const branchSel = $('mBranch');
  const armorSel = $('mArmor');
  const weaponSel = $('mWeapon');
  const doctrineSel = $('mDoctrine');
  const levelSel = $('mLevel');
  const nameEl = $('mName');
  const statsEl = $('mStats');
  const validEl = $('mValid');
  const specialEl = $('mSpecial');
  const edictBtn = $('mEdictBtn');

  let currentLord = '';

  function fill(sel, entries) {
    sel.innerHTML = '';
    entries.forEach(([value, label]) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = label;
      sel.appendChild(opt);
    });
  }

  function initSelects() {
    fill(branchSel, Object.entries(M.CORE_BRANCHES).map(([k, v]) => [k, v.name]));
    fill(armorSel, Object.entries(M.ARMOR_CLASSES).map(([k, v]) => [k, v.name]));
    fill(weaponSel, Object.entries(M.WEAPON_SYSTEMS).map(([k, v]) => [k, v.name]));
    fill(doctrineSel, Object.entries(M.TRAINING_DOCTRINES).map(([k, v]) => [k, v.name]));
    branchSel.value = 'SWD';
    armorSel.value = 'ARM_NONE';
    weaponSel.value = 'WEP_STANDARD';
    doctrineSel.value = 'DOC_STANDARD';
  }

  function refreshLevelRange() {
    const range = M.getBranchLevelRange(branchSel.value);
    levelSel.innerHTML = '';
    for (let lv = range[0]; lv <= range[1]; lv++) {
      const opt = document.createElement('option');
      opt.value = lv;
      opt.textContent = lv + ' 阶';
      levelSel.appendChild(opt);
    }
    levelSel.value = String(range[0]);
  }

  function updatePreview() {
    refreshLevelRange();

    const branch = branchSel.value;
    const armor = armorSel.value;
    const weapon = weaponSel.value;
    const doctrine = doctrineSel.value;
    const level = parseInt(levelSel.value, 10) || 1;
    const lord = typeof getPlayerLordName === 'function' ? getPlayerLordName() : '';
    currentLord = lord;

    const valid = M.isValidCombo(branch, armor, weapon);
    const name = M.getUnitHistoricalName(branch, armor, weapon, doctrine, valid ? lord : 'none');
    const stats = M.calculateSingleUnitStats(branch, armor, weapon, doctrine, level);

    nameEl.textContent = '【' + name + '】';
    statsEl.textContent = '攻 ' + stats.attack + ' / 防 ' + stats.defense + ' / 速 ' + stats.speed;

    if (!valid) {
      validEl.textContent = '⚠ 非法组合:具装与马槊仅限突骑兵科';
      validEl.className = 'matrix-valid invalid';
      nameEl.className = 'matrix-name invalid';
    } else {
      validEl.textContent = '✓ ' + M.CORE_BRANCHES[branch].name + ' · ' + M.ARMOR_CLASSES[armor].name + ' · ' +
        M.WEAPON_SYSTEMS[weapon].name + ' · ' + M.TRAINING_DOCTRINES[doctrine].name + ' · ' + level + ' 阶';
      validEl.className = 'matrix-valid ok';
      nameEl.className = 'matrix-name';
    }

    // 势力专属特种部队状态
    const sp = valid ? M.getSpecialTroop(lord, branch, armor, weapon, level) : null;
    if (sp) {
      const cityOk = typeof isSpecialCityOk === 'function' ? isSpecialCityOk(lord, getOwnedCities(lord)) : true;
      const edictOn = !!(gameState.specialEdicts && gameState.specialEdicts[lord]);
      const unlocked = cityOk && edictOn;
      specialEl.textContent = unlocked
        ? '⚡ 特种启用:' + sp.name + ' (' + sp.desc + ')'
        : '⚡ 特种候选:' + sp.name + ' — 需等级≥' + sp.levelMin + (sp.city ? ' · 占领陈留或都城' : '') + ' · 颁布政令';
      specialEl.className = 'matrix-special' + (unlocked ? ' on' : '');
      edictBtn.style.display = (!cityOk || edictOn) ? 'none' : 'inline-block';
    } else {
      specialEl.textContent = '';
      specialEl.className = 'matrix-special';
      edictBtn.style.display = 'none';
    }

    // 保存当前推演配置,供后续战斗结算/编练系统(2.3/2.4)使用
    if (typeof gameState !== 'undefined') {
      gameState.matrixConfig = { branch, armor, weapon, doctrine, level };
    }
  }

  [branchSel, armorSel, weaponSel, doctrineSel, levelSel].forEach((sel) => {
    sel.addEventListener('change', updatePreview);
  });

  edictBtn.addEventListener('click', () => {
    if (!currentLord) return;
    gameState.specialEdicts = gameState.specialEdicts || {};
    gameState.specialEdicts[currentLord] = true;
    updatePreview();
  });

  initSelects();
  updatePreview();
})();
