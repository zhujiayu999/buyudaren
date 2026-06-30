(function () {
    var STORAGE_KEY = "fishjoy_admin_config";

    var DEFAULT_CONFIG = {
        fishSpawnChance: 0.1,
        fishSpeedMultiplier: 1.35,
        fishScoreMultiplier: 1,
        hitRadiusMultiplier: 1,
        bulletSpeedMultiplier: 1.8,
        initialAmmo: 10,
        ammoRewardStep: 20,
        initialCannonLevel: 1,
        maxCannonLevel: 7,
        bgmTrack: "classic",
        initialCoins: 1000,
        shotCostMultiplier: 1,
        coinRewardMultiplier: 1,
        roundDurationMs: 180000,
        bossEnabled: 1,
        bossInitialDelayMs: 12000,
        bossSpawnIntervalMs: 45000,
        bossSpawnChance: 0.45,
        bossHpMultiplier: 1,
        bossRewardMultiplier: 1,
        bossSkillEnabled: 1,
        bossSkillIntervalMs: 14000,
        bossSkillChance: 0.75,
        bossFishTideCount: 8,
        bossRareDropChance: 0.28,
        bossMvpBonusMultiplier: 0.2,
        timedTideEnabled: 1,
        timedTideIntervalMs: 45000,
        timedTideChance: 0.55,
        timedTideFishCount: 10,
        timedTideWarningMs: 1400,
        rogueEventEnabled: 1,
        rogueEventIntervalMs: 75000,
        rogueEventChance: 0.32,
        rogueEventHp: 5,
        rogueEventRewardMultiplier: 1.35,
        rogueLevelBaseXp: 18,
        rogueLevelXpStep: 10,
        rogueChestChance: 0.035,
        rogueChoiceCooldownMs: 26000,
        rogueChestCooldownMs: 22000,
        botShotIntervalMs: 1250,
        botAccuracy: 0.55,
        botCannonLevel: 3,
        botInitialCoins: 50000
    };

    function clampNumber(value, min, max, fallback) {
        var number = Number(value);
        if (!isFinite(number)) {
            return fallback;
        }
        if (typeof min === "number" && number < min) {
            return min;
        }
        if (typeof max === "number" && number > max) {
            return max;
        }
        return number;
    }

    function normalize(raw) {
        raw = raw || {};
        var track = raw.bgmTrack || DEFAULT_CONFIG.bgmTrack;
        if (["classic", "reef", "arcade"].indexOf(track) < 0) {
            track = DEFAULT_CONFIG.bgmTrack;
        }
        var config = {
            fishSpawnChance: clampNumber(raw.fishSpawnChance, 0.01, 0.8, DEFAULT_CONFIG.fishSpawnChance),
            fishSpeedMultiplier: clampNumber(raw.fishSpeedMultiplier, 0.2, 5, DEFAULT_CONFIG.fishSpeedMultiplier),
            fishScoreMultiplier: clampNumber(raw.fishScoreMultiplier, 0.1, 20, DEFAULT_CONFIG.fishScoreMultiplier),
            hitRadiusMultiplier: clampNumber(raw.hitRadiusMultiplier, 0.2, 2, DEFAULT_CONFIG.hitRadiusMultiplier),
            bulletSpeedMultiplier: clampNumber(raw.bulletSpeedMultiplier, 0.2, 5, DEFAULT_CONFIG.bulletSpeedMultiplier),
            initialAmmo: Math.round(clampNumber(raw.initialAmmo, 1, 9999, DEFAULT_CONFIG.initialAmmo)),
            ammoRewardStep: Math.round(clampNumber(raw.ammoRewardStep, 1, 9999, DEFAULT_CONFIG.ammoRewardStep)),
            initialCannonLevel: Math.round(clampNumber(raw.initialCannonLevel, 1, 7, DEFAULT_CONFIG.initialCannonLevel)),
            maxCannonLevel: Math.round(clampNumber(raw.maxCannonLevel, 1, 7, DEFAULT_CONFIG.maxCannonLevel)),
            bgmTrack: track,
            initialCoins: Math.round(clampNumber(raw.initialCoins, 0, 9999999, DEFAULT_CONFIG.initialCoins)),
            shotCostMultiplier: clampNumber(raw.shotCostMultiplier, 0, 100, DEFAULT_CONFIG.shotCostMultiplier),
            coinRewardMultiplier: clampNumber(raw.coinRewardMultiplier, 0, 100, DEFAULT_CONFIG.coinRewardMultiplier),
            roundDurationMs: Math.round(clampNumber(raw.roundDurationMs, 30000, 3600000, DEFAULT_CONFIG.roundDurationMs)),
            bossEnabled: Math.round(clampNumber(raw.bossEnabled, 0, 1, DEFAULT_CONFIG.bossEnabled)),
            bossInitialDelayMs: Math.round(clampNumber(raw.bossInitialDelayMs, 5000, 600000, DEFAULT_CONFIG.bossInitialDelayMs)),
            bossSpawnIntervalMs: Math.round(clampNumber(raw.bossSpawnIntervalMs, 10000, 1800000, DEFAULT_CONFIG.bossSpawnIntervalMs)),
            bossSpawnChance: clampNumber(raw.bossSpawnChance, 0, 1, DEFAULT_CONFIG.bossSpawnChance),
            bossHpMultiplier: clampNumber(raw.bossHpMultiplier, 0.2, 20, DEFAULT_CONFIG.bossHpMultiplier),
            bossRewardMultiplier: clampNumber(raw.bossRewardMultiplier, 0, 50, DEFAULT_CONFIG.bossRewardMultiplier),
            bossSkillEnabled: Math.round(clampNumber(raw.bossSkillEnabled, 0, 1, DEFAULT_CONFIG.bossSkillEnabled)),
            bossSkillIntervalMs: Math.round(clampNumber(raw.bossSkillIntervalMs, 5000, 600000, DEFAULT_CONFIG.bossSkillIntervalMs)),
            bossSkillChance: clampNumber(raw.bossSkillChance, 0, 1, DEFAULT_CONFIG.bossSkillChance),
            bossFishTideCount: Math.round(clampNumber(raw.bossFishTideCount, 0, 24, DEFAULT_CONFIG.bossFishTideCount)),
            bossRareDropChance: clampNumber(raw.bossRareDropChance, 0, 1, DEFAULT_CONFIG.bossRareDropChance),
            bossMvpBonusMultiplier: clampNumber(raw.bossMvpBonusMultiplier, 0, 10, DEFAULT_CONFIG.bossMvpBonusMultiplier),
            timedTideEnabled: Math.round(clampNumber(raw.timedTideEnabled, 0, 1, DEFAULT_CONFIG.timedTideEnabled)),
            timedTideIntervalMs: Math.round(clampNumber(raw.timedTideIntervalMs, 5000, 600000, DEFAULT_CONFIG.timedTideIntervalMs)),
            timedTideChance: clampNumber(raw.timedTideChance, 0, 1, DEFAULT_CONFIG.timedTideChance),
            timedTideFishCount: Math.round(clampNumber(raw.timedTideFishCount, 0, 24, DEFAULT_CONFIG.timedTideFishCount)),
            timedTideWarningMs: Math.round(clampNumber(raw.timedTideWarningMs, 500, 10000, DEFAULT_CONFIG.timedTideWarningMs)),
            rogueEventEnabled: Math.round(clampNumber(raw.rogueEventEnabled, 0, 1, DEFAULT_CONFIG.rogueEventEnabled)),
            rogueEventIntervalMs: Math.round(clampNumber(raw.rogueEventIntervalMs, 8000, 600000, DEFAULT_CONFIG.rogueEventIntervalMs)),
            rogueEventChance: clampNumber(raw.rogueEventChance, 0, 1, DEFAULT_CONFIG.rogueEventChance),
            rogueEventHp: Math.round(clampNumber(raw.rogueEventHp, 1, 30, DEFAULT_CONFIG.rogueEventHp)),
            rogueEventRewardMultiplier: clampNumber(raw.rogueEventRewardMultiplier, 0, 20, DEFAULT_CONFIG.rogueEventRewardMultiplier),
            rogueLevelBaseXp: Math.round(clampNumber(raw.rogueLevelBaseXp, 4, 999, DEFAULT_CONFIG.rogueLevelBaseXp)),
            rogueLevelXpStep: Math.round(clampNumber(raw.rogueLevelXpStep, 0, 999, DEFAULT_CONFIG.rogueLevelXpStep)),
            rogueChestChance: clampNumber(raw.rogueChestChance, 0, 1, DEFAULT_CONFIG.rogueChestChance),
            rogueChoiceCooldownMs: Math.round(clampNumber(raw.rogueChoiceCooldownMs, 0, 300000, DEFAULT_CONFIG.rogueChoiceCooldownMs)),
            rogueChestCooldownMs: Math.round(clampNumber(raw.rogueChestCooldownMs, 0, 300000, DEFAULT_CONFIG.rogueChestCooldownMs)),
            botShotIntervalMs: Math.round(clampNumber(raw.botShotIntervalMs, 350, 5000, DEFAULT_CONFIG.botShotIntervalMs)),
            botAccuracy: clampNumber(raw.botAccuracy, 0, 1, DEFAULT_CONFIG.botAccuracy),
            botCannonLevel: Math.round(clampNumber(raw.botCannonLevel, 1, 7, DEFAULT_CONFIG.botCannonLevel)),
            botInitialCoins: Math.round(clampNumber(raw.botInitialCoins, 0, 9999999, DEFAULT_CONFIG.botInitialCoins))
        };
        if (config.initialCannonLevel > config.maxCannonLevel) {
            config.initialCannonLevel = config.maxCannonLevel;
        }
        return config;
    }

    function read() {
        try {
            var rawText = localStorage.getItem(STORAGE_KEY);
            if (!rawText) {
                return normalize(DEFAULT_CONFIG);
            }
            return normalize(JSON.parse(rawText));
        } catch (error) {
            return normalize(DEFAULT_CONFIG);
        }
    }

    function save(config) {
        var normalized = normalize(config);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        return normalized;
    }

    function reset() {
        localStorage.removeItem(STORAGE_KEY);
        return normalize(DEFAULT_CONFIG);
    }

    window.GameConfig = {
        key: STORAGE_KEY,
        defaults: DEFAULT_CONFIG,
        get: read,
        save: save,
        reset: reset
    };
})();
