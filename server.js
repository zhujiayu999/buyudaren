const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 8090);
const WIDTH = 800;
const HEIGHT = 600;
const TICK_MS = 33;
const SNAPSHOT_MS = 100;
const MAX_FISH = 42;
const MAX_BULLETS = 120;
const PLAYER_TIMEOUT_MS = 20000;
const RECONNECT_GRACE_MS = Number(process.env.RECONNECT_GRACE_MS || 120000);
const MAX_SPECTATORS = Number(process.env.MAX_SPECTATORS || 12);
const DEFAULT_ROOM_ID = "main";
const MAX_ROOMS = Number(process.env.MAX_ROOMS || 16);
const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const ADMIN_SESSION_TTL_MS = Number(process.env.ADMIN_SESSION_TTL_MS || 12 * 60 * 60 * 1000);
const ADMIN_ROLE_DEFINITIONS = {
    owner: {
        label: "Owner",
        permissions: ["admin:read", "config:write", "accounts:write", "skins:write", "rooms:archive", "admin_users:write"]
    },
    operator: {
        label: "Operator",
        permissions: ["admin:read", "config:write", "accounts:write", "skins:write", "rooms:archive"]
    },
    analyst: {
        label: "Analyst",
        permissions: ["admin:read"]
    }
};

const FISH_SIZE = [
    null,
    { w: 55, h: 37, collR: 117, score: 5 },
    { w: 78, h: 64, collR: 124, score: 10 },
    { w: 72, h: 56, collR: 120, score: 30 },
    { w: 77, h: 59, collR: 127, score: 50 },
    { w: 107, h: 122, collR: 139, score: 70 },
    { w: 66, h: 65, collR: 118, score: 90 },
    { w: 106, h: 120, collR: 145, score: 120 },
    { w: 70, h: 82, collR: 126, score: 100 },
    { w: 119, h: 107, collR: 150, score: 150 },
    { w: 127, h: 107, collR: 155, score: 180 },
    null,
    null,
    null,
    null,
    null,
    { w: 180, h: 300, collR: 160, score: 650, hp: 18, speed: 0.75, bossName: "\u6df1\u6d77\u9996\u9886" },
    { w: 150, h: 325, collR: 150, score: 800, hp: 24, speed: 0.7, bossName: "\u8d64\u6f6e\u9996\u9886" },
    { w: 230, h: 230, collR: 165, score: 1000, hp: 30, speed: 0.65, bossName: "\u65cb\u7532\u9996\u9886" }
];

const NORMAL_FISH_TYPES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const BOSS_FISH_TYPES = [16, 17, 18];
const MAX_BOSS_FISH = 1;
const DEFAULT_BOSS_INITIAL_DELAY_MS = Number(process.env.BOSS_INITIAL_DELAY_MS || 12000);
const DEFAULT_BOSS_SPAWN_INTERVAL_MS = Number(process.env.BOSS_SPAWN_INTERVAL_MS || 45000);
const DEFAULT_BOSS_SPAWN_CHANCE = Math.max(0, Math.min(1, Number(process.env.BOSS_SPAWN_CHANCE || 0.45)));
const BOT_NAMES = ["AI-小蓝", "AI-阿潮", "AI-浪花", "AI-夜航", "AI-珍珠", "AI-海星"];
const BOT_SKINS = ["neon", "gold", "coral", "violet", "catchfish_royal", "classic"];

const SEATS = [
    { x: 431, y: 570, labelX: 431, labelY: 535, color: "#38bdf8", name: "下方" },
    { x: 431, y: 32, labelX: 431, labelY: 76, color: "#f97316", name: "上方" },
    { x: 42, y: 300, labelX: 105, labelY: 300, color: "#a78bfa", name: "左侧" },
    { x: 758, y: 300, labelX: 695, labelY: 300, color: "#34d399", name: "右侧" }
];
const MAX_PLAYERS = SEATS.length;

const DEFAULT_SERVER_CONFIG = {
    fishSpawnChance: 0.1,
    fishSpeedMultiplier: 1.35,
    fishScoreMultiplier: 1,
    hitRadiusMultiplier: 1,
    bulletSpeedMultiplier: 1.8,
    initialCoins: 1000,
    shotCostMultiplier: 1,
    coinRewardMultiplier: 1,
    initialCannonLevel: 1,
    maxCannonLevel: 7,
    roundDurationMs: Number(process.env.ROUND_DURATION_MS || 180000),
    bossEnabled: 1,
    bossInitialDelayMs: DEFAULT_BOSS_INITIAL_DELAY_MS,
    bossSpawnIntervalMs: DEFAULT_BOSS_SPAWN_INTERVAL_MS,
    bossSpawnChance: DEFAULT_BOSS_SPAWN_CHANCE,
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

const CONFIG = Object.assign({}, DEFAULT_SERVER_CONFIG);

const CONFIG_SCHEMA = {
    fishSpawnChance: { min: 0.01, max: 0.8, integer: false },
    fishSpeedMultiplier: { min: 0.2, max: 5, integer: false },
    fishScoreMultiplier: { min: 0.1, max: 20, integer: false },
    hitRadiusMultiplier: { min: 0.2, max: 2, integer: false },
    bulletSpeedMultiplier: { min: 0.2, max: 5, integer: false },
    initialCoins: { min: 0, max: 9999999, integer: true },
    shotCostMultiplier: { min: 0, max: 100, integer: false },
    coinRewardMultiplier: { min: 0, max: 100, integer: false },
    initialCannonLevel: { min: 1, max: 7, integer: true },
    maxCannonLevel: { min: 1, max: 7, integer: true },
    roundDurationMs: { min: 30000, max: 3600000, integer: true },
    bossEnabled: { min: 0, max: 1, integer: true },
    bossInitialDelayMs: { min: 5000, max: 600000, integer: true },
    bossSpawnIntervalMs: { min: 10000, max: 1800000, integer: true },
    bossSpawnChance: { min: 0, max: 1, integer: false },
    bossHpMultiplier: { min: 0.2, max: 20, integer: false },
    bossRewardMultiplier: { min: 0, max: 50, integer: false },
    bossSkillEnabled: { min: 0, max: 1, integer: true },
    bossSkillIntervalMs: { min: 5000, max: 600000, integer: true },
    bossSkillChance: { min: 0, max: 1, integer: false },
    bossFishTideCount: { min: 0, max: 24, integer: true },
    bossRareDropChance: { min: 0, max: 1, integer: false },
    bossMvpBonusMultiplier: { min: 0, max: 10, integer: false },
    timedTideEnabled: { min: 0, max: 1, integer: true },
    timedTideIntervalMs: { min: 5000, max: 600000, integer: true },
    timedTideChance: { min: 0, max: 1, integer: false },
    timedTideFishCount: { min: 0, max: 24, integer: true },
    timedTideWarningMs: { min: 500, max: 10000, integer: true },
    rogueEventEnabled: { min: 0, max: 1, integer: true },
    rogueEventIntervalMs: { min: 8000, max: 600000, integer: true },
    rogueEventChance: { min: 0, max: 1, integer: false },
    rogueEventHp: { min: 1, max: 30, integer: true },
    rogueEventRewardMultiplier: { min: 0, max: 20, integer: false },
    rogueLevelBaseXp: { min: 4, max: 999, integer: true },
    rogueLevelXpStep: { min: 0, max: 999, integer: true },
    rogueChestChance: { min: 0, max: 1, integer: false },
    rogueChoiceCooldownMs: { min: 0, max: 300000, integer: true },
    rogueChestCooldownMs: { min: 0, max: 300000, integer: true },
    botShotIntervalMs: { min: 350, max: 5000, integer: true },
    botAccuracy: { min: 0, max: 1, integer: false },
    botCannonLevel: { min: 1, max: 7, integer: true },
    botInitialCoins: { min: 0, max: 9999999, integer: true }
};

const DEFAULT_SKINS = [
    { id: "classic", name: "经典炮台", price: 0, accentColor: "#38bdf8", glowColor: "#7dd3fc", description: "默认同房炮台外观", sortOrder: 1 },
    { id: "coral", name: "珊瑚红", price: 300, accentColor: "#fb7185", glowColor: "#fecdd3", description: "红色光圈和炮口描边", sortOrder: 2 },
    { id: "neon", name: "霓虹青", price: 500, accentColor: "#22d3ee", glowColor: "#a5f3fc", description: "高亮青色尾光", sortOrder: 3 },
    { id: "gold", name: "金币金", price: 800, accentColor: "#facc15", glowColor: "#fde68a", description: "金色光效，适合攒钱玩家", sortOrder: 4 },
    { id: "violet", name: "星紫", price: 1000, accentColor: "#a78bfa", glowColor: "#ddd6fe", description: "紫色能量环", sortOrder: 5 },
    { id: "catchfish_royal", name: "\u8d64\u91d1\u70ae\u53f0", price: 1200, accentColor: "#f59e0b", glowColor: "#fde68a", description: "\u6765\u81ea catchFish \u56fe\u96c6\u7684\u771f\u5b9e\u70ae\u53f0\u5e27", sortOrder: 6, assetPrefix: "catchfishCannon", assetFrames: 5 }
];

const SKIN_EFFECT_PRESETS = {
    classic: { entranceEffect: "halo", killEffectColor: "#7dd3fc", feedStyle: "clean" },
    coral: { entranceEffect: "bloom", killEffectColor: "#fb7185", feedStyle: "coral" },
    neon: { entranceEffect: "pulse", killEffectColor: "#22d3ee", feedStyle: "neon" },
    gold: { entranceEffect: "coins", killEffectColor: "#facc15", feedStyle: "gold" },
    violet: { entranceEffect: "star", killEffectColor: "#a78bfa", feedStyle: "violet" },
    catchfish_royal: { entranceEffect: "royal", killEffectColor: "#f59e0b", feedStyle: "royal" }
};

const SKIN_ENTRANCE_EFFECTS = new Set(["halo", "pulse", "bloom", "coins", "star", "royal"]);
const SKIN_FEED_STYLES = new Set(["clean", "coral", "neon", "gold", "violet", "royal"]);

const ROGUE_BUFFS = [
    {
        id: "cheap_shot",
        icon: "-%",
        name: "\u7cbe\u51c6\u8282\u80fd",
        description: "\u5f00\u70ae\u6d88\u8017 -15%",
        rarity: "common",
        effects: { shotCostMultiplier: 0.85 }
    },
    {
        id: "golden_net",
        icon: "$",
        name: "\u91d1\u5e01\u6e14\u7f51",
        description: "\u6355\u83b7\u91d1\u5e01 +18%",
        rarity: "rare",
        effects: { rewardMultiplier: 1.18 }
    },
    {
        id: "rapid_shells",
        icon: ">>",
        name: "\u6fc0\u6d41\u5f39\u9053",
        description: "\u5b50\u5f39\u901f\u5ea6 +20%",
        rarity: "common",
        effects: { bulletSpeedMultiplier: 1.2 }
    },
    {
        id: "wide_net",
        icon: "O",
        name: "\u5bbd\u5e45\u6355\u7f51",
        description: "\u547d\u4e2d\u5224\u5b9a +15%",
        rarity: "common",
        effects: { hitRadiusMultiplier: 1.15 }
    },
    {
        id: "boss_hunter",
        icon: "B",
        name: "Boss \u730e\u624b",
        description: "Boss \u4f24\u5bb3 +1",
        rarity: "rare",
        effects: { bossDamageBonus: 1 }
    },
    {
        id: "tide_harvester",
        icon: "~",
        name: "\u9c7c\u6f6e\u6536\u5272",
        description: "\u9c7c\u6f6e\u6355\u83b7\u91d1\u5e01 +25%",
        rarity: "rare",
        effects: { tideRewardMultiplier: 1.25 }
    },
    {
        id: "lucky_chest",
        icon: "?",
        name: "\u6df1\u6d77\u5b9d\u7bb1",
        description: "\u9ad8\u4ef7\u503c\u9c7c\u66f4\u5bb9\u6613\u6389\u843d\u5f3a\u5316",
        rarity: "epic",
        effects: { chestChanceMultiplier: 1.5 }
    }
];

const ROGUE_BUFF_BY_ID = new Map(ROGUE_BUFFS.map((buff) => [buff.id, buff]));
const ROGUE_BASE_LEVEL_XP = 18;
const ROGUE_LEVEL_XP_STEP = 10;
const ROGUE_CHOICE_TTL_MS = 45000;
const ROGUE_BASE_CHEST_CHANCE = 0.035;
const ROGUE_CHOICE_COOLDOWN_MS = 26000;
const ROGUE_CHEST_COOLDOWN_MS = 22000;
const MAX_EVENT_LOG = 100;
const MAX_SNAPSHOT_EVENTS = 60;
const HIT_EVENT_THROTTLE_MS = 160;

const DAILY_TASKS = [
    {
        id: "daily_catch_20",
        metric: "fish_catch",
        name: "\u6355\u83b7 20 \u6761\u9c7c",
        description: "\u4eca\u5929\u7d2f\u8ba1\u6355\u83b7 20 \u6761\u666e\u901a\u9c7c\u6216 Boss",
        target: 20,
        rewardCoins: 160,
        sortOrder: 10
    },
    {
        id: "daily_tide_hit",
        metric: "tide_hit",
        name: "\u53c2\u4e0e\u4e00\u6b21\u9c7c\u6f6e",
        description: "\u51fb\u4e2d\u6216\u6355\u83b7\u9650\u65f6\u9c7c\u6f6e\u4e2d\u7684\u9c7c",
        target: 1,
        rewardCoins: 220,
        sortOrder: 20
    },
    {
        id: "daily_boss_damage",
        metric: "boss_damage",
        name: "\u5bf9 Boss \u9020\u6210 40 \u4f24\u5bb3",
        description: "\u540c\u623f\u91cc\u5bf9\u4efb\u610f Boss \u7d2f\u8ba1\u9020\u6210 40 \u70b9\u4f24\u5bb3",
        target: 40,
        rewardCoins: 260,
        sortOrder: 30
    },
    {
        id: "daily_combo_5",
        metric: "combo_5",
        name: "\u6253\u51fa 5 \u8fde\u51fb",
        description: "\u5728 4 \u79d2\u5185\u8fde\u7eed\u6355\u83b7\u5230 5 \u6761\u9c7c",
        target: 1,
        rewardCoins: 200,
        sortOrder: 40
    },
    {
        id: "daily_skin_action",
        metric: "skin_action",
        name: "\u5151\u6362\u6216\u88c5\u5907\u76ae\u80a4",
        description: "\u4eca\u5929\u5b8c\u6210\u4e00\u6b21\u70ae\u53f0\u76ae\u80a4\u5151\u6362\u6216\u5207\u6362",
        target: 1,
        rewardCoins: 120,
        sortOrder: 50
    }
];

const TASK_METRIC_TO_TASKS = DAILY_TASKS.reduce((map, task) => {
    if (!map[task.metric]) {
        map[task.metric] = [];
    }
    map[task.metric].push(task);
    return map;
}, {});

const TASK_COMBO_WINDOW_MS = 4000;
const TASK_TIMEZONE_OFFSET_MS = 8 * 60 * 60 * 1000;

const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".txt": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg"
};

const DATA_DIR = path.join(ROOT, "data");
const DB_PATH = path.join(DATA_DIR, "fishjoy.db");
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

const sessions = new Map();
initDatabase();
loadConfigFromDatabase();

const rooms = new Map();
const wsClients = new Set();

function normalizeRoomId(value) {
    const normalized = String(value || DEFAULT_ROOM_ID)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "")
        .slice(0, 32);
    return normalized || DEFAULT_ROOM_ID;
}

function normalizeRoomName(name, fallback) {
    return String(name || fallback || "默认房间").trim().slice(0, 24) || "默认房间";
}

function getRoomConfigOverrides(roomState) {
    return roomState && roomState.configOverrides && typeof roomState.configOverrides === "object"
        ? roomState.configOverrides
        : {};
}

function hasRoomConfigOverrides(roomState) {
    return Object.keys(getRoomConfigOverrides(roomState)).length > 0;
}

function getRoomConfig(roomState) {
    return Object.assign({}, CONFIG, getRoomConfigOverrides(roomState));
}

function createRoomState(roomId, name) {
    const id = normalizeRoomId(roomId);
    const now = Date.now();
    const displayName = normalizeRoomName(name, id === DEFAULT_ROOM_ID ? "默认房间" : "房间 " + id);
    return {
        id,
        name: displayName,
        createdAt: now,
        lastActiveAt: now,
        tick: 0,
        players: new Map(),
        fish: [],
        bullets: [],
        events: [],
        botSerial: 0,
        configOverrides: {},
        bossNextSpawnAt: now + CONFIG.bossInitialDelayMs,
        bossSpawnCount: 0,
        timedTideNextAt: now + CONFIG.timedTideIntervalMs,
        timedTideWarningFor: 0,
        timedTideSourceEdge: Math.random() < 0.5 ? "left" : "right",
        timedTideWillSpawn: Math.random() <= CONFIG.timedTideChance,
        timedTideCount: 0,
        rogueEventNextAt: now + CONFIG.rogueEventIntervalMs,
        rogueEventWarningFor: 0,
        rogueEventWillSpawn: Math.random() <= CONFIG.rogueEventChance,
        rogueEventCount: 0,
        room: {
            id,
            name: displayName,
            phase: "playing",
            roundNo: 1,
            durationMs: CONFIG.roundDurationMs,
            startedAt: now,
            endsAt: now + CONFIG.roundDurationMs,
            finishedAt: null,
            winnerId: null,
            matchId: null,
            hostId: null,
            hostName: null,
            passwordHash: null,
            passwordUpdatedAt: null,
            standings: [],
            message: "第 1 局进行中"
        }
    };
}

function ensureRoom(roomId, name) {
    const id = normalizeRoomId(roomId);
    let roomState = rooms.get(id);
    if (roomState) {
        if (name) {
            roomState.name = normalizeRoomName(name, roomState.name);
            roomState.room.name = roomState.name;
            persistRoomMeta(roomState);
        }
        return roomState;
    }
    if (rooms.size >= MAX_ROOMS) {
        throw new Error("房间数量已满，请先使用已有房间");
    }
    roomState = createRoomState(id, name);
    rooms.set(id, roomState);
    persistRoomMeta(roomState);
    return roomState;
}

function getRoomState(roomId) {
    const id = normalizeRoomId(roomId);
    return rooms.get(id) || null;
}

function forEachRoomPlayer(callback) {
    for (const roomState of rooms.values()) {
        for (const player of roomState.players.values()) {
            callback(player, roomState);
        }
    }
}

function persistRoomMeta(roomState, options = {}) {
    if (!roomState) {
        return;
    }
    const archived = options.archived ? 1 : 0;
    db.prepare(`
        INSERT INTO lobby_rooms (id, name, password_hash, password_updated_at, config_json, created_at, last_active_at, archived, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            password_hash = excluded.password_hash,
            password_updated_at = excluded.password_updated_at,
            config_json = excluded.config_json,
            last_active_at = excluded.last_active_at,
            archived = excluded.archived,
            updated_at = excluded.updated_at
    `).run(
        roomState.id,
        roomState.name,
        roomState.room.passwordHash || null,
        roomState.room.passwordUpdatedAt || null,
        JSON.stringify(getRoomConfigOverrides(roomState)),
        roomState.createdAt,
        roomState.lastActiveAt,
        archived,
        nowIso()
    );
}

function restoreLobbyRooms() {
    const rows = db.prepare(`
        SELECT id, name, password_hash, password_updated_at, config_json, created_at, last_active_at
        FROM lobby_rooms
        WHERE archived = 0
        ORDER BY CASE WHEN id = ? THEN 0 ELSE 1 END, last_active_at DESC
        LIMIT ?
    `).all(DEFAULT_ROOM_ID, MAX_ROOMS);
    const now = Date.now();
    for (const row of rows) {
        const roomState = createRoomState(row.id, row.name);
        roomState.createdAt = Number(row.created_at) || now;
        roomState.lastActiveAt = Number(row.last_active_at) || roomState.createdAt;
        roomState.room.passwordHash = row.password_hash || null;
        roomState.room.passwordUpdatedAt = row.password_updated_at || null;
        roomState.configOverrides = parseRoomConfigOverrides(row.config_json);
        syncRoomConfigState(roomState, { resetPlayingRoundClock: true });
        rooms.set(roomState.id, roomState);
    }
}

restoreLobbyRooms();
ensureRoom(DEFAULT_ROOM_ID, "默认房间");

let nextId = 1;

function makeId(prefix) {
    nextId += 1;
    return prefix + "_" + Date.now().toString(36) + "_" + nextId.toString(36);
}

function rnd(min, max) {
    return Math.floor(Math.random() * (max - min) + min);
}

function clampNumber(value, min, max, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number)) {
        return fallback;
    }
    return Math.max(min, Math.min(max, number));
}

function clampLevel(value, config) {
    const effectiveConfig = config || CONFIG;
    return Math.round(clampNumber(value, 1, effectiveConfig.maxCannonLevel, effectiveConfig.initialCannonLevel));
}

function getShotCost(level, config) {
    const effectiveConfig = config || CONFIG;
    return Math.max(0, Math.round(clampLevel(level, effectiveConfig) * effectiveConfig.shotCostMultiplier));
}

function getFishReward(score, config) {
    const effectiveConfig = config || CONFIG;
    return Math.max(0, Math.round(score * effectiveConfig.coinRewardMultiplier));
}

function getBulletSpeed(level, config) {
    const effectiveConfig = config || CONFIG;
    return clampLevel(level, effectiveConfig) * 5.2 * effectiveConfig.bulletSpeedMultiplier;
}

function getFishTravelSpeed(config, multiplier = 1) {
    const effectiveConfig = config || CONFIG;
    return Math.max(0.25, effectiveConfig.fishSpeedMultiplier * 1.5 * multiplier);
}

function normalizeName(name) {
    return String(name || "玩家").trim().slice(0, 18) || "玩家";
}

function normalizeRoomPassword(password) {
    return String(password || "").trim().slice(0, 24);
}

function hashRoomPassword(password) {
    return crypto.createHash("sha256").update("fishjoy-room:" + password).digest("hex");
}

function isRoomPasswordValid(roomState, password) {
    if (!roomState.room.passwordHash) {
        return true;
    }
    const normalized = normalizeRoomPassword(password);
    return normalized.length > 0 && hashRoomPassword(normalized) === roomState.room.passwordHash;
}

function nowIso() {
    return new Date().toISOString();
}

function initDatabase() {
    db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            display_name TEXT NOT NULL,
            password_salt TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS wallets (
            user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            coins INTEGER NOT NULL,
            best_score INTEGER NOT NULL DEFAULT 0,
            total_score INTEGER NOT NULL DEFAULT 0,
            total_spent INTEGER NOT NULL DEFAULT 0,
            total_earned INTEGER NOT NULL DEFAULT 0,
            total_shots INTEGER NOT NULL DEFAULT 0,
            total_hits INTEGER NOT NULL DEFAULT 0,
            matches_played INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS matches (
            id TEXT PRIMARY KEY,
            room_id TEXT NOT NULL DEFAULT 'main',
            room_name TEXT NOT NULL DEFAULT '默认房间',
            round_no INTEGER NOT NULL,
            reason TEXT NOT NULL,
            started_at INTEGER NOT NULL,
            finished_at INTEGER NOT NULL,
            duration_ms INTEGER NOT NULL,
            winner_user_id TEXT,
            winner_name TEXT,
            standings_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS match_players (
            id TEXT PRIMARY KEY,
            match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
            user_id TEXT,
            username TEXT,
            display_name TEXT NOT NULL,
            rank INTEGER NOT NULL,
            score INTEGER NOT NULL,
            shots INTEGER NOT NULL,
            hits INTEGER NOT NULL,
            spent INTEGER NOT NULL,
            earned INTEGER NOT NULL,
            net INTEGER NOT NULL,
            coins_after INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS game_config (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS lobby_rooms (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            password_hash TEXT,
            password_updated_at INTEGER,
            created_at INTEGER NOT NULL,
            last_active_at INTEGER NOT NULL,
            archived INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS admin_users (
            id TEXT PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            display_name TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'operator',
            password_salt TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            is_disabled INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            last_login_at TEXT
        );

        CREATE TABLE IF NOT EXISTS admin_sessions (
            token TEXT PRIMARY KEY,
            admin_user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
            created_at INTEGER NOT NULL,
            last_seen_at INTEGER NOT NULL,
            expires_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS skins (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            price INTEGER NOT NULL,
            accent_color TEXT NOT NULL,
            glow_color TEXT NOT NULL,
            description TEXT NOT NULL,
            asset_prefix TEXT NOT NULL DEFAULT '',
            asset_frames INTEGER NOT NULL DEFAULT 5,
            sort_order INTEGER NOT NULL,
            enabled INTEGER NOT NULL DEFAULT 1,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS user_skins (
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            skin_id TEXT NOT NULL,
            acquired_at TEXT NOT NULL,
            PRIMARY KEY (user_id, skin_id)
        );

        CREATE TABLE IF NOT EXISTS wallet_transactions (
            id TEXT PRIMARY KEY,
            user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
            type TEXT NOT NULL,
            amount INTEGER NOT NULL,
            balance_after INTEGER NOT NULL,
            room_id TEXT,
            room_name TEXT,
            round_no INTEGER,
            match_id TEXT,
            skin_id TEXT,
            skin_name TEXT,
            fish_type INTEGER,
            fish_score INTEGER,
            cannon_level INTEGER,
            note TEXT NOT NULL DEFAULT '',
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS skin_purchases (
            id TEXT PRIMARY KEY,
            user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
            skin_id TEXT NOT NULL,
            skin_name TEXT NOT NULL,
            price INTEGER NOT NULL,
            coins_after INTEGER NOT NULL,
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS task_progress (
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            task_id TEXT NOT NULL,
            period_key TEXT NOT NULL,
            metric TEXT NOT NULL,
            progress INTEGER NOT NULL DEFAULT 0,
            target INTEGER NOT NULL,
            reward_coins INTEGER NOT NULL,
            completed_at INTEGER,
            claimed_at INTEGER,
            updated_at INTEGER NOT NULL,
            PRIMARY KEY (user_id, task_id, period_key)
        );

        CREATE TABLE IF NOT EXISTS hit_records (
            id TEXT PRIMARY KEY,
            room_id TEXT NOT NULL,
            room_name TEXT NOT NULL,
            round_no INTEGER NOT NULL,
            match_id TEXT,
            user_id TEXT,
            username TEXT,
            display_name TEXT NOT NULL,
            player_id TEXT NOT NULL,
            fish_type INTEGER NOT NULL,
            fish_score INTEGER NOT NULL,
            reward INTEGER NOT NULL,
            cannon_level INTEGER NOT NULL,
            x REAL NOT NULL,
            y REAL NOT NULL,
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS admin_audit_logs (
            id TEXT PRIMARY KEY,
            action TEXT NOT NULL,
            target_type TEXT NOT NULL,
            target_id TEXT,
            target_name TEXT,
            summary TEXT NOT NULL DEFAULT '',
            before_json TEXT NOT NULL DEFAULT '{}',
            after_json TEXT NOT NULL DEFAULT '{}',
            changes_json TEXT NOT NULL DEFAULT '{}',
            ip TEXT,
            user_agent TEXT,
            created_at INTEGER NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_match_players_user_id ON match_players(user_id);
        CREATE INDEX IF NOT EXISTS idx_matches_finished_at ON matches(finished_at);
        CREATE INDEX IF NOT EXISTS idx_matches_room_id ON matches(room_id);
        CREATE INDEX IF NOT EXISTS idx_lobby_rooms_archived ON lobby_rooms(archived, last_active_at);
        CREATE INDEX IF NOT EXISTS idx_user_skins_skin_id ON user_skins(skin_id);
        CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user_id ON wallet_transactions(user_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_wallet_transactions_room_round ON wallet_transactions(room_id, round_no, created_at);
        CREATE INDEX IF NOT EXISTS idx_wallet_transactions_type ON wallet_transactions(type, created_at);
        CREATE INDEX IF NOT EXISTS idx_skin_purchases_user_id ON skin_purchases(user_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_task_progress_period ON task_progress(period_key, task_id, claimed_at);
        CREATE INDEX IF NOT EXISTS idx_task_progress_user ON task_progress(user_id, period_key, updated_at);
        CREATE INDEX IF NOT EXISTS idx_hit_records_match_id ON hit_records(match_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_hit_records_room_round ON hit_records(room_id, round_no, created_at);
        CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON admin_audit_logs(created_at);
        CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_action ON admin_audit_logs(action, created_at);
        CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_target ON admin_audit_logs(target_type, target_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_admin_users_role ON admin_users(role, is_disabled);
        CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin_user_id ON admin_sessions(admin_user_id);
        CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions(expires_at);
    `);
    ensureColumn("users", "is_banned", "INTEGER NOT NULL DEFAULT 0");
    ensureColumn("users", "banned_reason", "TEXT NOT NULL DEFAULT ''");
    ensureColumn("users", "banned_at", "TEXT");
    ensureColumn("wallets", "selected_skin_id", "TEXT NOT NULL DEFAULT 'classic'");
    ensureColumn("matches", "room_id", "TEXT NOT NULL DEFAULT 'main'");
    ensureColumn("skins", "asset_prefix", "TEXT NOT NULL DEFAULT ''");
    ensureColumn("skins", "asset_frames", "INTEGER NOT NULL DEFAULT 5");
    ensureColumn("skins", "entrance_effect", "TEXT NOT NULL DEFAULT 'halo'");
    ensureColumn("skins", "kill_effect_color", "TEXT NOT NULL DEFAULT ''");
    ensureColumn("skins", "feed_style", "TEXT NOT NULL DEFAULT 'clean'");
    ensureColumn("lobby_rooms", "config_json", "TEXT NOT NULL DEFAULT '{}'");
    ensureColumn("matches", "room_name", "TEXT NOT NULL DEFAULT '默认房间'");
    ensureColumn("admin_audit_logs", "admin_user_id", "TEXT");
    ensureColumn("admin_audit_logs", "admin_username", "TEXT");
    ensureColumn("admin_audit_logs", "admin_display_name", "TEXT");
    ensureColumn("admin_audit_logs", "admin_role", "TEXT");
    seedDefaultSkins();
    seedDefaultSkinEffects();
}

function ensureColumn(tableName, columnName, columnDefinition) {
    const columns = db.prepare("PRAGMA table_info(" + tableName + ")").all();
    if (!columns.some((column) => column.name === columnName)) {
        db.exec("ALTER TABLE " + tableName + " ADD COLUMN " + columnName + " " + columnDefinition);
    }
}

function seedDefaultSkins() {
    const at = nowIso();
    const statement = db.prepare(`
        INSERT OR IGNORE INTO skins (id, name, price, accent_color, glow_color, description, asset_prefix, asset_frames, sort_order, enabled, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);
    for (const skin of DEFAULT_SKINS) {
        statement.run(
            skin.id,
            skin.name,
            skin.price,
            skin.accentColor,
            skin.glowColor,
            skin.description,
            skin.assetPrefix || "",
            skin.assetFrames || 5,
            skin.sortOrder,
            at
        );
    }
    db.prepare(`
        INSERT OR IGNORE INTO user_skins (user_id, skin_id, acquired_at)
        SELECT user_id, 'classic', ?
        FROM wallets
    `).run(at);
}

function seedDefaultSkinEffects() {
    const at = nowIso();
    const statement = db.prepare(`
        UPDATE skins
        SET entrance_effect = ?,
            kill_effect_color = ?,
            feed_style = ?,
            updated_at = ?
        WHERE id = ?
          AND (kill_effect_color = '' OR feed_style = 'clean')
    `);
    for (const [skinId, preset] of Object.entries(SKIN_EFFECT_PRESETS)) {
        statement.run(
            preset.entranceEffect,
            preset.killEffectColor,
            preset.feedStyle,
            at,
            skinId
        );
    }
}

function makeConfigPayload(config) {
    return Object.assign({}, config || CONFIG);
}

function normalizeConfigValues(input, baseConfig, includeAll) {
    const source = input && typeof input === "object" ? input : {};
    const base = Object.assign({}, CONFIG, baseConfig || {});
    const next = {};
    for (const [key, rule] of Object.entries(CONFIG_SCHEMA)) {
        if (!includeAll && !Object.prototype.hasOwnProperty.call(source, key)) {
            continue;
        }
        const fallback = base[key];
        let value = clampNumber(source[key], rule.min, rule.max, fallback);
        if (rule.integer) {
            value = Math.round(value);
        }
        next[key] = value;
    }
    const effective = Object.assign({}, base, next);
    if (effective.initialCannonLevel > effective.maxCannonLevel) {
        if (includeAll || Object.prototype.hasOwnProperty.call(source, "initialCannonLevel")) {
            next.initialCannonLevel = effective.maxCannonLevel;
        } else if (Object.prototype.hasOwnProperty.call(source, "maxCannonLevel")) {
            next.initialCannonLevel = effective.maxCannonLevel;
        }
    }
    return next;
}

function normalizeServerConfig(input) {
    return normalizeConfigValues(input, CONFIG, true);
}

function normalizeRoomConfigOverrides(input, baseConfig) {
    return normalizeConfigValues(input, baseConfig || CONFIG, false);
}

function parseRoomConfigOverrides(text) {
    if (!text) {
        return {};
    }
    try {
        return normalizeRoomConfigOverrides(JSON.parse(text), CONFIG);
    } catch (error) {
        return {};
    }
}

function syncRoomConfigState(roomState, options = {}) {
    if (!roomState) {
        return;
    }
    const config = getRoomConfig(roomState);
    const now = Date.now();
    if (options.resetPlayingRoundClock && roomState.room.phase === "playing") {
        roomState.room.durationMs = config.roundDurationMs;
        roomState.room.startedAt = now;
        roomState.room.endsAt = now + config.roundDurationMs;
        roomState.bossNextSpawnAt = now + config.bossInitialDelayMs;
        roomState.timedTideCount = 0;
        scheduleNextTimedTide(roomState, now, config);
        roomState.rogueEventCount = 0;
        scheduleNextRogueEvent(roomState, now, config);
    } else if (roomState.room.phase === "settled") {
        roomState.room.durationMs = config.roundDurationMs;
    } else if (!config.rogueEventEnabled || config.rogueEventChance <= 0 || config.rogueEventHp <= 0) {
        roomState.rogueEventNextAt = 0;
        roomState.rogueEventWarningFor = 0;
        roomState.rogueEventWillSpawn = false;
    } else if (!roomState.rogueEventNextAt) {
        scheduleNextRogueEvent(roomState, now, config);
    }
    for (const player of roomState.players.values()) {
        player.cannonLevel = clampLevel(player.cannonLevel, config);
    }
}

function applyServerConfig(input, options = {}) {
    const next = normalizeServerConfig(input);
    Object.assign(CONFIG, next);
    if (options.syncRoom) {
        for (const roomState of rooms.values()) {
            roomState.configOverrides = normalizeRoomConfigOverrides(roomState.configOverrides, CONFIG);
            syncRoomConfigState(roomState);
        }
    }
    return makeConfigPayload();
}

function loadConfigFromDatabase() {
    const rows = db.prepare("SELECT key, value FROM game_config").all();
    if (!rows.length) {
        saveConfigToDatabase(CONFIG, { syncRoom: false });
        return makeConfigPayload();
    }
    const stored = {};
    for (const row of rows) {
        stored[row.key] = row.value;
    }
    return applyServerConfig(stored, { syncRoom: false });
}

function saveConfigToDatabase(input, options = { syncRoom: true }) {
    const config = applyServerConfig(input, options);
    const at = nowIso();
    const statement = db.prepare(`
        INSERT INTO game_config (key, value, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);
    db.exec("BEGIN IMMEDIATE");
    try {
        for (const [key, value] of Object.entries(config)) {
            statement.run(key, String(value), at);
        }
        db.exec("COMMIT");
    } catch (error) {
        db.exec("ROLLBACK");
        throw error;
    }
    return config;
}

function normalizeUsername(username) {
    return String(username || "").trim().toLowerCase();
}

function validateUsername(username) {
    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
        throw new Error("账号只能使用 3-20 位小写字母、数字或下划线");
    }
}

function validatePassword(password) {
    if (String(password || "").length < 4) {
        throw new Error("密码至少 4 位");
    }
}

function hashPassword(password, salt) {
    return crypto.pbkdf2Sync(String(password), salt, 120000, 32, "sha256").toString("hex");
}

function createSession(userId) {
    const token = crypto.randomBytes(24).toString("hex");
    sessions.set(token, { userId, createdAt: Date.now(), lastSeen: Date.now() });
    return token;
}

function normalizeAdminRole(role) {
    const text = String(role || "operator").trim().toLowerCase();
    return ADMIN_ROLE_DEFINITIONS[text] ? text : "operator";
}

function getAdminRolesPayload() {
    return Object.keys(ADMIN_ROLE_DEFINITIONS).map((role) => ({
        role,
        label: ADMIN_ROLE_DEFINITIONS[role].label,
        permissions: ADMIN_ROLE_DEFINITIONS[role].permissions.slice()
    }));
}

function validateAdminPassword(password) {
    if (String(password || "").length < 6) {
        throw new Error("管理员密码至少 6 位");
    }
}

function normalizeAdminDisplayName(value, fallback) {
    return String(value || fallback || "管理员").trim().slice(0, 24) || "管理员";
}

function countAdminUsers() {
    const row = db.prepare("SELECT COUNT(*) AS count FROM admin_users").get();
    return Number(row && row.count || 0);
}

function countActiveOwners(excludeId) {
    const row = db.prepare(`
        SELECT COUNT(*) AS count
        FROM admin_users
        WHERE role = 'owner'
          AND is_disabled = 0
          AND (? = '' OR id != ?)
    `).get(String(excludeId || ""), String(excludeId || ""));
    return Number(row && row.count || 0);
}

function makeAdminUserPayload(row) {
    if (!row) {
        return null;
    }
    const role = normalizeAdminRole(row.role);
    const definition = ADMIN_ROLE_DEFINITIONS[role];
    return {
        id: row.id,
        username: row.username,
        displayName: row.displayName || row.display_name || row.username,
        role,
        roleLabel: definition.label,
        permissions: definition.permissions.slice(),
        isDisabled: Number(row.isDisabled ?? row.is_disabled ?? 0) === 1,
        createdAt: row.createdAt || row.created_at,
        updatedAt: row.updatedAt || row.updated_at,
        lastLoginAt: row.lastLoginAt || row.last_login_at || null
    };
}

function getAdminUserById(adminUserId) {
    return db.prepare("SELECT * FROM admin_users WHERE id = ?").get(String(adminUserId || ""));
}

function getAdminUserByUsername(username) {
    return db.prepare("SELECT * FROM admin_users WHERE username = ?").get(normalizeUsername(username));
}

function listAdminUsers() {
    const rows = db.prepare(`
        SELECT *
        FROM admin_users
        ORDER BY CASE role WHEN 'owner' THEN 1 WHEN 'operator' THEN 2 ELSE 3 END,
                 is_disabled ASC,
                 username ASC
    `).all();
    return rows.map(makeAdminUserPayload);
}

function makeAdminPasswordFields(password) {
    validateAdminPassword(password);
    const salt = crypto.randomBytes(16).toString("hex");
    return {
        salt,
        hash: hashPassword(password, salt)
    };
}

function createAdminUserRecord(payload, roleOverride) {
    const username = normalizeUsername(payload.username);
    validateUsername(username);
    const password = String(payload.password || "");
    const passwordFields = makeAdminPasswordFields(password);
    const role = normalizeAdminRole(roleOverride || payload.role || "operator");
    const at = nowIso();
    const id = makeId("admin_user");
    try {
        db.prepare(`
            INSERT INTO admin_users (
                id, username, display_name, role, password_salt, password_hash,
                is_disabled, created_at, updated_at, last_login_at
            )
            VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, NULL)
        `).run(
            id,
            username,
            normalizeAdminDisplayName(payload.displayName, username),
            role,
            passwordFields.salt,
            passwordFields.hash,
            at,
            at
        );
    } catch (error) {
        if (String(error.message || "").toLowerCase().includes("unique")) {
            throw new Error("管理员账号已存在");
        }
        throw error;
    }
    return makeAdminUserPayload(getAdminUserById(id));
}

function updateAdminUserRecord(payload, actorAuth) {
    const adminUserId = String(payload.adminUserId || payload.id || "");
    const row = getAdminUserById(adminUserId);
    if (!row) {
        throw new Error("管理员不存在");
    }
    const before = makeAdminUserPayload(row);
    const nextDisplayName = Object.prototype.hasOwnProperty.call(payload, "displayName")
        ? normalizeAdminDisplayName(payload.displayName, row.username)
        : before.displayName;
    const nextRole = Object.prototype.hasOwnProperty.call(payload, "role")
        ? normalizeAdminRole(payload.role)
        : before.role;
    const nextDisabled = Object.prototype.hasOwnProperty.call(payload, "isDisabled")
        ? !!payload.isDisabled
        : before.isDisabled;
    if (before.role === "owner" && !before.isDisabled && (nextRole !== "owner" || nextDisabled)) {
        if (countActiveOwners(adminUserId) < 1) {
            throw new Error("至少需要保留一个可用的 owner 管理员");
        }
    }
    let nextSalt = row.password_salt;
    let nextHash = row.password_hash;
    const passwordText = String(payload.password || "");
    const passwordChanged = passwordText.length > 0;
    if (passwordChanged) {
        const passwordFields = makeAdminPasswordFields(passwordText);
        nextSalt = passwordFields.salt;
        nextHash = passwordFields.hash;
    }
    db.prepare(`
        UPDATE admin_users
        SET display_name = ?,
            role = ?,
            is_disabled = ?,
            password_salt = ?,
            password_hash = ?,
            updated_at = ?
        WHERE id = ?
    `).run(
        nextDisplayName,
        nextRole,
        nextDisabled ? 1 : 0,
        nextSalt,
        nextHash,
        nowIso(),
        adminUserId
    );
    if (nextDisabled || passwordChanged) {
        db.prepare("DELETE FROM admin_sessions WHERE admin_user_id = ?").run(adminUserId);
    }
    return {
        before,
        after: makeAdminUserPayload(getAdminUserById(adminUserId))
    };
}

function createAdminSession(adminUserId) {
    cleanupExpiredAdminSessions();
    const now = Date.now();
    const token = crypto.randomBytes(32).toString("hex");
    db.prepare(`
        INSERT INTO admin_sessions (token, admin_user_id, created_at, last_seen_at, expires_at)
        VALUES (?, ?, ?, ?, ?)
    `).run(token, adminUserId, now, now, now + ADMIN_SESSION_TTL_MS);
    return token;
}

function cleanupExpiredAdminSessions() {
    db.prepare("DELETE FROM admin_sessions WHERE expires_at <= ?").run(Date.now());
}

function getAdminTokenFromRequest(req, url) {
    const header = String(req.headers.authorization || "");
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (match && match[1]) {
        return match[1].trim();
    }
    const xToken = String(req.headers["x-admin-token"] || "").trim();
    if (xToken) {
        return xToken;
    }
    return String(url.searchParams.get("adminToken") || "").trim();
}

function getAdminAuthFromRequest(req, url) {
    const token = getAdminTokenFromRequest(req, url);
    if (!token) {
        return null;
    }
    const row = db.prepare(`
        SELECT s.token AS sessionToken,
               s.expires_at AS expiresAt,
               u.*
        FROM admin_sessions s
        JOIN admin_users u ON u.id = s.admin_user_id
        WHERE s.token = ?
    `).get(token);
    if (!row) {
        return null;
    }
    const now = Date.now();
    if (Number(row.expiresAt || row.expires_at || 0) <= now) {
        db.prepare("DELETE FROM admin_sessions WHERE token = ?").run(token);
        return null;
    }
    if (Number(row.is_disabled || 0) === 1) {
        db.prepare("DELETE FROM admin_sessions WHERE token = ?").run(token);
        return null;
    }
    db.prepare("UPDATE admin_sessions SET last_seen_at = ?, expires_at = ? WHERE token = ?")
        .run(now, now + ADMIN_SESSION_TTL_MS, token);
    return {
        token,
        admin: makeAdminUserPayload(row)
    };
}

function adminHasPermission(auth, permission) {
    if (!permission) {
        return true;
    }
    const admin = auth && auth.admin;
    if (!admin || admin.isDisabled) {
        return false;
    }
    return admin.role === "owner" || admin.permissions.includes(permission);
}

function requireAdminForRequest(req, res, url, permission) {
    const auth = getAdminAuthFromRequest(req, url);
    if (!auth) {
        sendJson(res, 401, {
            ok: false,
            code: "ADMIN_AUTH_REQUIRED",
            message: "需要管理员登录",
            configured: countAdminUsers() > 0
        });
        return null;
    }
    if (!adminHasPermission(auth, permission)) {
        sendJson(res, 403, {
            ok: false,
            code: "ADMIN_PERMISSION_DENIED",
            message: "当前管理员权限不足",
            admin: auth.admin
        });
        return null;
    }
    return auth;
}

function bootstrapAdmin(payload) {
    if (countAdminUsers() > 0) {
        throw new Error("首个管理员已经创建，请直接登录");
    }
    const admin = createAdminUserRecord(payload, "owner");
    const token = createAdminSession(admin.id);
    db.prepare("UPDATE admin_users SET last_login_at = ?, updated_at = ? WHERE id = ?")
        .run(nowIso(), nowIso(), admin.id);
    return {
        token,
        admin: makeAdminUserPayload(getAdminUserById(admin.id)),
        roles: getAdminRolesPayload()
    };
}

function loginAdmin(payload) {
    const username = normalizeUsername(payload.username);
    const password = String(payload.password || "");
    const row = getAdminUserByUsername(username);
    if (!row || hashPassword(password, row.password_salt) !== row.password_hash) {
        throw new Error("管理员账号或密码不正确");
    }
    if (Number(row.is_disabled || 0) === 1) {
        throw new Error("管理员账号已停用");
    }
    const at = nowIso();
    db.prepare("UPDATE admin_users SET last_login_at = ?, updated_at = ? WHERE id = ?")
        .run(at, at, row.id);
    return {
        token: createAdminSession(row.id),
        admin: makeAdminUserPayload(getAdminUserById(row.id)),
        roles: getAdminRolesPayload()
    };
}

function logoutAdmin(token) {
    db.prepare("DELETE FROM admin_sessions WHERE token = ?").run(String(token || ""));
}

function getUserByUsername(username) {
    return db.prepare("SELECT * FROM users WHERE username = ?").get(username);
}

function getUserById(userId) {
    return db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
}

function getWallet(userId) {
    return db.prepare("SELECT * FROM wallets WHERE user_id = ?").get(userId);
}

function isUserBanned(user) {
    return !!(user && Number(user.is_banned) === 1);
}

function assertUserNotBanned(user) {
    if (isUserBanned(user)) {
        throw new Error("账号已被封禁" + (user.banned_reason ? "：" + user.banned_reason : ""));
    }
}

function makeSkinPayload(row) {
    if (!row) {
        const fallback = DEFAULT_SKINS[0];
        const effect = SKIN_EFFECT_PRESETS[fallback.id] || SKIN_EFFECT_PRESETS.classic;
        return {
            id: fallback.id,
            name: fallback.name,
            price: fallback.price,
            accentColor: fallback.accentColor,
            glowColor: fallback.glowColor,
            description: fallback.description,
            assetPrefix: fallback.assetPrefix || "",
            assetFrames: fallback.assetFrames || 5,
            entranceEffect: effect.entranceEffect,
            killEffectColor: effect.killEffectColor,
            feedStyle: effect.feedStyle
        };
    }
    const preset = SKIN_EFFECT_PRESETS[row.id] || SKIN_EFFECT_PRESETS.classic;
    const accent = row.accent_color || preset.killEffectColor || "#38bdf8";
    return {
        id: row.id,
        name: row.name,
        price: row.price,
        accentColor: accent,
        glowColor: row.glow_color || accent,
        description: row.description,
        assetPrefix: row.asset_prefix || "",
        assetFrames: Math.max(1, Math.min(10, Number(row.asset_frames) || 5)),
        entranceEffect: SKIN_ENTRANCE_EFFECTS.has(row.entrance_effect) ? row.entrance_effect : preset.entranceEffect,
        killEffectColor: normalizeSkinColor(row.kill_effect_color || preset.killEffectColor, accent),
        feedStyle: SKIN_FEED_STYLES.has(row.feed_style) ? row.feed_style : preset.feedStyle
    };
}

function getSkinById(skinId, options = {}) {
    if (options.includeDisabled) {
        return db.prepare("SELECT * FROM skins WHERE id = ?").get(String(skinId || "classic"));
    }
    return db.prepare("SELECT * FROM skins WHERE id = ? AND enabled = 1").get(String(skinId || "classic"));
}

function getSelectedSkin(wallet) {
    const skin = getSkinById(wallet && wallet.selected_skin_id ? wallet.selected_skin_id : "classic");
    return makeSkinPayload(skin || getSkinById("classic"));
}

function ensureDefaultSkinOwnership(userId) {
    db.prepare("INSERT OR IGNORE INTO user_skins (user_id, skin_id, acquired_at) VALUES (?, 'classic', ?)")
        .run(userId, nowIso());
}

function listSkinShop(token) {
    const auth = getAccountByToken(token);
    const userId = auth ? auth.user.id : null;
    const owned = new Set();
    if (userId) {
        ensureDefaultSkinOwnership(userId);
        db.prepare("SELECT skin_id FROM user_skins WHERE user_id = ?").all(userId)
            .forEach((row) => owned.add(row.skin_id));
    }
    const selectedSkinId = auth && auth.wallet ? auth.wallet.selected_skin_id : "classic";
    const skins = db.prepare(`
        SELECT id, name, price, accent_color, glow_color, description, asset_prefix, asset_frames,
               entrance_effect, kill_effect_color, feed_style
        FROM skins
        WHERE enabled = 1
        ORDER BY sort_order ASC, price ASC
    `).all();
    return {
        account: auth ? makeAccountPayload(auth.user, getWallet(auth.user.id)) : null,
        items: skins.map((skin) => {
            const item = makeSkinPayload(skin);
            item.owned = skin.id === "classic" || owned.has(skin.id);
            item.selected = skin.id === selectedSkinId;
            return item;
        })
    };
}

function buySkin(token, skinId) {
    const auth = getAccountByToken(token);
    if (!auth) {
        throw new Error("请先登录");
    }
    const skin = getSkinById(skinId);
    if (!skin) {
        throw new Error("皮肤不存在或未上架");
    }
    ensureDefaultSkinOwnership(auth.user.id);
    const alreadyOwned = db.prepare("SELECT 1 FROM user_skins WHERE user_id = ? AND skin_id = ?")
        .get(auth.user.id, skin.id);
    if (alreadyOwned) {
        db.prepare("UPDATE wallets SET selected_skin_id = ?, updated_at = ? WHERE user_id = ?")
            .run(skin.id, nowIso(), auth.user.id);
        pushTaskEventsForUser(auth.user.id, recordTaskProgressForUser(auth.user.id, "skin_action", 1), { at: Date.now() });
        return listSkinShop(token);
    }
    const wallet = getWallet(auth.user.id);
    if (!wallet || wallet.coins < skin.price) {
        throw new Error("金币不足，先去同房捕鱼赚一点");
    }
    const at = nowIso();
    const atMs = Date.now();
    const coinsAfter = Math.max(0, Math.round(Number(wallet.coins) - Number(skin.price)));
    db.exec("BEGIN IMMEDIATE");
    try {
        db.prepare("UPDATE wallets SET coins = coins - ?, selected_skin_id = ?, updated_at = ? WHERE user_id = ?")
            .run(skin.price, skin.id, at, auth.user.id);
        db.prepare("INSERT INTO user_skins (user_id, skin_id, acquired_at) VALUES (?, ?, ?)")
            .run(auth.user.id, skin.id, at);
        recordSkinPurchase({
            userId: auth.user.id,
            skinId: skin.id,
            skinName: skin.name,
            price: skin.price,
            coinsAfter,
            createdAt: atMs
        });
        recordWalletTransaction({
            userId: auth.user.id,
            type: "skin_purchase",
            amount: -skin.price,
            balanceAfter: coinsAfter,
            skinId: skin.id,
            skinName: skin.name,
            note: "购买皮肤",
            createdAt: atMs
        });
        db.exec("COMMIT");
    } catch (error) {
        db.exec("ROLLBACK");
        throw error;
    }
    pushTaskEventsForUser(auth.user.id, recordTaskProgressForUser(auth.user.id, "skin_action", 1, { at: atMs }), { at: atMs });
    forEachRoomPlayer((player) => {
        if (player.userId === auth.user.id) {
            player.coins = Math.max(0, player.coins - skin.price);
            player.skinId = skin.id;
            player.skin = makeSkinPayload(skin);
            player.message = "已装备 " + skin.name;
        }
    });
    return listSkinShop(token);
}

function selectSkin(token, skinId) {
    const auth = getAccountByToken(token);
    if (!auth) {
        throw new Error("请先登录");
    }
    const skin = getSkinById(skinId);
    if (!skin) {
        throw new Error("皮肤不存在或未上架");
    }
    ensureDefaultSkinOwnership(auth.user.id);
    const owned = skin.id === "classic" || db.prepare("SELECT 1 FROM user_skins WHERE user_id = ? AND skin_id = ?")
        .get(auth.user.id, skin.id);
    if (!owned) {
        throw new Error("还没有兑换这个皮肤");
    }
    db.prepare("UPDATE wallets SET selected_skin_id = ?, updated_at = ? WHERE user_id = ?")
        .run(skin.id, nowIso(), auth.user.id);
    pushTaskEventsForUser(auth.user.id, recordTaskProgressForUser(auth.user.id, "skin_action", 1), { at: Date.now() });
    forEachRoomPlayer((player) => {
        if (player.userId === auth.user.id) {
            player.skinId = skin.id;
            player.skin = makeSkinPayload(skin);
            player.message = "已切换 " + skin.name;
        }
    });
    return listSkinShop(token);
}

function makeAdminSkinPayload(row) {
    const skin = makeSkinPayload(row);
    return Object.assign(skin, {
        sortOrder: Number(row.sortOrder ?? row.sort_order ?? 0),
        enabled: Number(row.enabled) === 1,
        updatedAt: row.updatedAt || row.updated_at || null,
        ownedCount: Number(row.ownedCount ?? row.owned_count ?? 0),
        selectedCount: Number(row.selectedCount ?? row.selected_count ?? 0)
    });
}

function listAdminSkins() {
    const rows = db.prepare(`
        SELECT s.id,
               s.name,
               s.price,
               s.accent_color,
               s.glow_color,
               s.description,
               s.asset_prefix,
               s.asset_frames,
               s.entrance_effect,
               s.kill_effect_color,
               s.feed_style,
               s.sort_order AS sortOrder,
               s.enabled,
               s.updated_at AS updatedAt,
               COALESCE(owned.owned_count, 0) AS ownedCount,
               COALESCE(selected.selected_count, 0) AS selectedCount
        FROM skins s
        LEFT JOIN (
            SELECT skin_id, COUNT(*) AS owned_count
            FROM user_skins
            GROUP BY skin_id
        ) owned ON owned.skin_id = s.id
        LEFT JOIN (
            SELECT selected_skin_id AS skin_id, COUNT(*) AS selected_count
            FROM wallets
            GROUP BY selected_skin_id
        ) selected ON selected.skin_id = s.id
        ORDER BY s.sort_order ASC, s.price ASC, s.id ASC
    `).all();
    return rows.map(makeAdminSkinPayload);
}

function getAdminSkinDetail(skinId) {
    const skin = getSkinById(skinId, { includeDisabled: true });
    if (!skin) {
        throw new Error("皮肤不存在");
    }
    const stats = db.prepare(`
        SELECT
            (SELECT COUNT(*) FROM user_skins WHERE skin_id = ?) AS ownedCount,
            (SELECT COUNT(*) FROM wallets WHERE selected_skin_id = ?) AS selectedCount
    `).get(skin.id, skin.id);
    return {
        skin: makeAdminSkinPayload(Object.assign({}, skin, stats))
    };
}

function normalizeSkinColor(value, fallback) {
    const text = String(value || "").trim();
    return /^#[0-9a-fA-F]{6}$/.test(text) ? text.toLowerCase() : fallback;
}

function normalizeSkinEntranceEffect(value, fallback) {
    const text = String(value || "").trim();
    return SKIN_ENTRANCE_EFFECTS.has(text) ? text : (fallback || "halo");
}

function normalizeSkinFeedStyle(value, fallback) {
    const text = String(value || "").trim();
    return SKIN_FEED_STYLES.has(text) ? text : (fallback || "clean");
}

function normalizeSkinAssetPrefix(value) {
    return String(value || "")
        .trim()
        .replace(/[^A-Za-z0-9_-]/g, "")
        .slice(0, 48);
}

function updateLivePlayersForSkin(skinId) {
    const enabledSkin = getSkinById(skinId);
    const classic = getSelectedSkin(null);
    forEachRoomPlayer((player) => {
        if (player.skinId !== skinId) {
            return;
        }
        if (enabledSkin) {
            player.skin = makeSkinPayload(enabledSkin);
            player.message = "皮肤配置已更新";
        } else {
            player.skinId = "classic";
            player.skin = classic;
            player.message = "当前皮肤已下架，切回经典炮台";
        }
    });
}

function updateAdminSkin(payload) {
    const skinId = String(payload.id || payload.skinId || "").trim();
    const current = getSkinById(skinId, { includeDisabled: true });
    if (!current) {
        throw new Error("皮肤不存在");
    }

    const isClassic = current.id === "classic";
    const next = {
        name: normalizeName(payload.name || current.name).slice(0, 24),
        price: Math.max(0, Math.min(9999999, Math.round(Number(payload.price) || 0))),
        accentColor: normalizeSkinColor(payload.accentColor, current.accent_color),
        glowColor: normalizeSkinColor(payload.glowColor, current.glow_color),
        description: String(payload.description ?? current.description).trim().slice(0, 120),
        assetPrefix: normalizeSkinAssetPrefix(payload.assetPrefix ?? current.asset_prefix),
        assetFrames: Math.max(1, Math.min(10, Math.round(Number(payload.assetFrames) || current.asset_frames || 5))),
        entranceEffect: normalizeSkinEntranceEffect(payload.entranceEffect ?? current.entrance_effect, current.entrance_effect || "halo"),
        killEffectColor: normalizeSkinColor(payload.killEffectColor ?? current.kill_effect_color, current.kill_effect_color || current.accent_color || "#38bdf8"),
        feedStyle: normalizeSkinFeedStyle(payload.feedStyle ?? current.feed_style, current.feed_style || "clean"),
        sortOrder: Math.max(0, Math.min(9999, Math.round(Number(payload.sortOrder) || current.sort_order || 0))),
        enabled: Object.prototype.hasOwnProperty.call(payload, "enabled") ? (payload.enabled ? 1 : 0) : Number(current.enabled)
    };

    if (isClassic) {
        next.price = 0;
        next.enabled = 1;
        next.assetPrefix = "";
        next.assetFrames = 5;
    }

    const at = nowIso();
    db.exec("BEGIN IMMEDIATE");
    try {
        db.prepare(`
            UPDATE skins
            SET name = ?,
                price = ?,
                accent_color = ?,
                glow_color = ?,
                description = ?,
                asset_prefix = ?,
                asset_frames = ?,
                entrance_effect = ?,
                kill_effect_color = ?,
                feed_style = ?,
                sort_order = ?,
                enabled = ?,
                updated_at = ?
            WHERE id = ?
        `).run(
            next.name,
            next.price,
            next.accentColor,
            next.glowColor,
            next.description,
            next.assetPrefix,
            next.assetFrames,
            next.entranceEffect,
            next.killEffectColor,
            next.feedStyle,
            next.sortOrder,
            next.enabled,
            at,
            current.id
        );
        if (!next.enabled && !isClassic) {
            db.prepare("UPDATE wallets SET selected_skin_id = 'classic', updated_at = ? WHERE selected_skin_id = ?")
                .run(at, current.id);
        }
        db.exec("COMMIT");
    } catch (error) {
        db.exec("ROLLBACK");
        throw error;
    }

    updateLivePlayersForSkin(current.id);
    broadcastSnapshots();
    return getAdminSkinDetail(current.id);
}

function makeAccountPayload(user, wallet) {
    return {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        isBanned: isUserBanned(user),
        bannedReason: user.banned_reason || "",
        bannedAt: user.banned_at || null,
        selectedSkinId: wallet ? wallet.selected_skin_id : "classic",
        selectedSkin: getSelectedSkin(wallet),
        coins: wallet ? wallet.coins : CONFIG.initialCoins,
        bestScore: wallet ? wallet.best_score : 0,
        totalScore: wallet ? wallet.total_score : 0,
        totalSpent: wallet ? wallet.total_spent : 0,
        totalEarned: wallet ? wallet.total_earned : 0,
        totalShots: wallet ? wallet.total_shots : 0,
        totalHits: wallet ? wallet.total_hits : 0,
        matchesPlayed: wallet ? wallet.matches_played : 0
    };
}

function registerAccount(payload) {
    const username = normalizeUsername(payload.username);
    const password = String(payload.password || "");
    const displayName = normalizeName(payload.displayName || payload.username);
    validateUsername(username);
    validatePassword(password);
    if (getUserByUsername(username)) {
        throw new Error("账号已存在");
    }
    const userId = crypto.randomUUID();
    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = hashPassword(password, salt);
    const at = nowIso();
    const atMs = Date.now();
    db.prepare(`
        INSERT INTO users (id, username, display_name, password_salt, password_hash, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(userId, username, displayName, salt, passwordHash, at, at);
    db.prepare(`
        INSERT INTO wallets (user_id, coins, updated_at)
        VALUES (?, ?, ?)
    `).run(userId, CONFIG.initialCoins, at);
    recordWalletTransaction({
        userId,
        type: "initial_grant",
        amount: CONFIG.initialCoins,
        balanceAfter: CONFIG.initialCoins,
        note: "新账号初始金币",
        createdAt: atMs
    });
    ensureDefaultSkinOwnership(userId);
    const user = getUserById(userId);
    const wallet = getWallet(userId);
    return { token: createSession(userId), account: makeAccountPayload(user, wallet) };
}

function loginAccount(payload) {
    const username = normalizeUsername(payload.username);
    const password = String(payload.password || "");
    validateUsername(username);
    validatePassword(password);
    const user = getUserByUsername(username);
    if (!user || hashPassword(password, user.password_salt) !== user.password_hash) {
        throw new Error("账号或密码不正确");
    }
    assertUserNotBanned(user);
    const wallet = getWallet(user.id);
    return { token: createSession(user.id), account: makeAccountPayload(user, wallet) };
}

function getAccountByToken(token) {
    const tokenText = String(token || "");
    const session = sessions.get(tokenText);
    if (!session) {
        return null;
    }
    session.lastSeen = Date.now();
    const user = getUserById(session.userId);
    if (!user) {
        sessions.delete(tokenText);
        return null;
    }
    if (isUserBanned(user)) {
        sessions.delete(tokenText);
        throw new Error("账号已被封禁" + (user.banned_reason ? "：" + user.banned_reason : ""));
    }
    const wallet = getWallet(user.id);
    return {
        user,
        wallet,
        account: makeAccountPayload(user, wallet)
    };
}

function renameAccount(token, displayName) {
    const auth = getAccountByToken(token);
    if (!auth) {
        throw new Error("请先登录");
    }
    const name = normalizeName(displayName);
    db.prepare("UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?").run(name, nowIso(), auth.user.id);
    forEachRoomPlayer((player) => {
        if (player.userId === auth.user.id) {
            player.name = name;
        }
    });
    const user = getUserById(auth.user.id);
    return makeAccountPayload(user, getWallet(user.id));
}

function detachSameAccount(userId, currentRoomState, currentPlayerId) {
    for (const roomState of rooms.values()) {
        for (const [id, player] of Array.from(roomState.players.entries())) {
            if (roomState === currentRoomState && id === currentPlayerId) {
                continue;
            }
            if (player.userId !== userId) {
                continue;
            }
            persistPlayerCoins(player);
            roomState.players.delete(id);
            for (const client of wsClients) {
                if (client.roomId === roomState.id && client.playerId === id) {
                    client.playerId = null;
                    client.roomId = null;
                    wsSend(client, { type: "error", message: "账号已在另一个房间登录" });
                }
            }
        }
        promoteWaitingSpectators(roomState);
        ensureRoomHost(roomState);
    }
}

function hasActiveWebSocketClient(roomState, playerId) {
    return Array.from(wsClients).some((client) => (
        client.roomId === roomState.id
        && client.playerId === playerId
        && client.socket
        && !client.socket.destroyed
    ));
}

function findReconnectAccountPlayer(roomState, userId, currentPlayerId, now = Date.now()) {
    const candidates = Array.from(roomState.players.entries())
        .filter(([id, player]) => (
            id !== currentPlayerId
            && player.userId === userId
            && isPlayerRetained(player, now)
            && !hasActiveWebSocketClient(roomState, id)
        ))
        .sort((a, b) => {
            const aOnline = isPlayerOnline(a[1], now) ? 1 : 0;
            const bOnline = isPlayerOnline(b[1], now) ? 1 : 0;
            if (aOnline !== bOnline) {
                return aOnline - bOnline;
            }
            if ((a[1].seatIndex >= 0) !== (b[1].seatIndex >= 0)) {
                return a[1].seatIndex >= 0 ? -1 : 1;
            }
            return a[1].joinedAt - b[1].joinedAt;
        });
    if (!candidates.length) {
        return null;
    }
    return { id: candidates[0][0], player: candidates[0][1] };
}

function adoptReconnectPlayer(roomState, oldId, newId) {
    const player = roomState.players.get(oldId);
    if (!player) {
        return null;
    }
    roomState.players.delete(oldId);
    player.id = newId;
    roomState.players.set(newId, player);
    if (roomState.room.hostId === oldId) {
        roomState.room.hostId = newId;
    }
    for (const bullet of roomState.bullets) {
        if (bullet.ownerId === oldId) {
            bullet.ownerId = newId;
        }
    }
    return player;
}

function applyAccountToPlayer(player, auth) {
    player.userId = auth.user.id;
    player.username = auth.user.username;
    player.name = auth.user.display_name;
    player.coins = auth.wallet ? auth.wallet.coins : CONFIG.initialCoins;
    player.skinId = auth.wallet ? auth.wallet.selected_skin_id : "classic";
    player.skin = getSelectedSkin(auth.wallet);
}

function persistPlayerCoins(player) {
    if (!player.userId) {
        return;
    }
    db.prepare("UPDATE wallets SET coins = ?, updated_at = ? WHERE user_id = ?")
        .run(Math.max(0, Math.round(player.coins)), nowIso(), player.userId);
}

function recordWalletTransaction(entry) {
    if (!entry || !entry.userId) {
        return;
    }
    const at = Number(entry.createdAt) || Date.now();
    db.prepare(`
        INSERT INTO wallet_transactions (
            id, user_id, type, amount, balance_after, room_id, room_name, round_no, match_id,
            skin_id, skin_name, fish_type, fish_score, cannon_level, note, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        makeId("wallet_tx"),
        String(entry.userId),
        String(entry.type || "unknown").slice(0, 40),
        Math.round(Number(entry.amount) || 0),
        Math.max(0, Math.round(Number(entry.balanceAfter) || 0)),
        entry.roomId ? String(entry.roomId).slice(0, 32) : null,
        entry.roomName ? String(entry.roomName).slice(0, 24) : null,
        entry.roundNo == null ? null : Math.round(Number(entry.roundNo) || 0),
        entry.matchId ? String(entry.matchId).slice(0, 80) : null,
        entry.skinId ? String(entry.skinId).slice(0, 80) : null,
        entry.skinName ? String(entry.skinName).slice(0, 80) : null,
        entry.fishType == null ? null : Math.round(Number(entry.fishType) || 0),
        entry.fishScore == null ? null : Math.round(Number(entry.fishScore) || 0),
        entry.cannonLevel == null ? null : Math.round(Number(entry.cannonLevel) || 0),
        String(entry.note || "").slice(0, 160),
        at
    );
}

function recordSkinPurchase(entry) {
    if (!entry || !entry.userId) {
        return;
    }
    const at = Number(entry.createdAt) || Date.now();
    db.prepare(`
        INSERT INTO skin_purchases (id, user_id, skin_id, skin_name, price, coins_after, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
        makeId("skin_purchase"),
        String(entry.userId),
        String(entry.skinId || "").slice(0, 80),
        String(entry.skinName || "").slice(0, 80),
        Math.max(0, Math.round(Number(entry.price) || 0)),
        Math.max(0, Math.round(Number(entry.coinsAfter) || 0)),
        at
    );
}

function recordHitDetail(roomState, player, bullet, fish, reward, at) {
    if (!roomState || !player || !bullet || !fish) {
        return;
    }
    db.prepare(`
        INSERT INTO hit_records (
            id, room_id, room_name, round_no, match_id, user_id, username, display_name,
            player_id, fish_type, fish_score, reward, cannon_level, x, y, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        makeId("hit_record"),
        roomState.id,
        roomState.name,
        roomState.room.roundNo,
        roomState.room.matchId || null,
        player.userId || null,
        player.username || null,
        player.name || "玩家",
        player.id,
        Math.round(Number(fish.type) || 0),
        Math.round(Number(fish.score) || 0),
        Math.round(Number(reward) || 0),
        Math.round(Number(bullet.type || player.cannonLevel) || 1),
        Number(fish.x) || 0,
        Number(fish.y) || 0,
        Number(at) || Date.now()
    );
}

function getTaskPeriodKey(at = Date.now()) {
    const stamp = Number(at) || Date.now();
    return new Date(stamp + TASK_TIMEZONE_OFFSET_MS).toISOString().slice(0, 10);
}

function findDailyTask(taskId) {
    return DAILY_TASKS.find((task) => task.id === String(taskId || ""));
}

function readTaskProgressRow(userId, taskId, periodKey) {
    return db.prepare(`
        SELECT user_id AS userId,
               task_id AS taskId,
               period_key AS periodKey,
               metric,
               progress,
               target,
               reward_coins AS rewardCoins,
               completed_at AS completedAt,
               claimed_at AS claimedAt,
               updated_at AS updatedAt
        FROM task_progress
        WHERE user_id = ?
          AND task_id = ?
          AND period_key = ?
    `).get(String(userId || ""), String(taskId || ""), String(periodKey || ""));
}

function ensureTaskProgressRow(userId, task, periodKey) {
    const id = String(userId || "");
    const key = String(periodKey || getTaskPeriodKey());
    let row = readTaskProgressRow(id, task.id, key);
    if (row) {
        return row;
    }
    const now = Date.now();
    db.prepare(`
        INSERT OR IGNORE INTO task_progress (
            user_id, task_id, period_key, metric, progress, target, reward_coins,
            completed_at, claimed_at, updated_at
        )
        VALUES (?, ?, ?, ?, 0, ?, ?, NULL, NULL, ?)
    `).run(id, task.id, key, task.metric, task.target, task.rewardCoins, now);
    return readTaskProgressRow(id, task.id, key);
}

function makeTaskPayload(task, row, periodKey) {
    const progress = Math.max(0, Math.min(task.target, Math.round(Number(row && row.progress) || 0)));
    const completedAt = row && row.completedAt ? Number(row.completedAt) : null;
    const claimedAt = row && row.claimedAt ? Number(row.claimedAt) : null;
    return {
        id: task.id,
        metric: task.metric,
        name: task.name,
        description: task.description,
        periodKey,
        progress,
        target: task.target,
        rewardCoins: task.rewardCoins,
        completed: progress >= task.target,
        claimed: !!claimedAt,
        claimable: progress >= task.target && !claimedAt,
        completedAt,
        claimedAt,
        sortOrder: task.sortOrder
    };
}

function listDailyTasksForAuth(auth) {
    const periodKey = getTaskPeriodKey();
    if (!auth) {
        return {
            account: null,
            periodKey,
            items: DAILY_TASKS.map((task) => makeTaskPayload(task, null, periodKey))
        };
    }
    const items = DAILY_TASKS
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((task) => makeTaskPayload(task, ensureTaskProgressRow(auth.user.id, task, periodKey), periodKey));
    return {
        account: makeAccountPayload(auth.user, getWallet(auth.user.id)),
        periodKey,
        items
    };
}

function listDailyTasks(token) {
    return listDailyTasksForAuth(getAccountByToken(token));
}

function recordTaskProgressForUser(userId, metric, amount, options = {}) {
    const id = String(userId || "");
    const tasks = TASK_METRIC_TO_TASKS[String(metric || "")] || [];
    const delta = Math.max(0, Math.round(Number(amount) || 0));
    if (!id || !tasks.length || delta <= 0) {
        return [];
    }
    const at = Number(options.at) || Date.now();
    const periodKey = getTaskPeriodKey(at);
    const completed = [];
    for (const task of tasks) {
        const row = ensureTaskProgressRow(id, task, periodKey);
        const oldProgress = Math.max(0, Math.round(Number(row.progress) || 0));
        if (oldProgress >= task.target) {
            continue;
        }
        const nextProgress = Math.min(task.target, oldProgress + delta);
        const completedAt = row.completedAt || (nextProgress >= task.target ? at : null);
        db.prepare(`
            UPDATE task_progress
            SET progress = ?,
                target = ?,
                reward_coins = ?,
                completed_at = ?,
                updated_at = ?
            WHERE user_id = ?
              AND task_id = ?
              AND period_key = ?
        `).run(
            nextProgress,
            task.target,
            task.rewardCoins,
            completedAt,
            at,
            id,
            task.id,
            periodKey
        );
        if (!row.completedAt && completedAt) {
            completed.push(makeTaskPayload(task, readTaskProgressRow(id, task.id, periodKey), periodKey));
        }
    }
    return completed;
}

function pushTaskCompleteEvent(roomState, player, task, at, options = {}) {
    if (!roomState || !player || !task) {
        return;
    }
    roomState.events.push({
        id: makeId("task"),
        type: "task_complete",
        at: Number(at) || Date.now(),
        x: Number(options.x) || player.x || WIDTH / 2,
        y: Number(options.y) || player.y || HEIGHT / 2,
        playerId: player.id,
        playerName: player.name,
        taskId: task.id,
        taskName: task.name,
        reward: task.rewardCoins,
        message: task.name + " \u5b8c\u6210"
    });
}

function recordPlayerTaskProgress(roomState, player, metric, amount, options = {}) {
    if (!player || !player.userId) {
        return [];
    }
    const at = Number(options.at) || Date.now();
    const completed = recordTaskProgressForUser(player.userId, metric, amount, { at });
    for (const task of completed) {
        pushTaskCompleteEvent(roomState, player, task, at, options);
    }
    return completed;
}

function pushTaskEventsForUser(userId, tasks, options = {}) {
    if (!tasks || !tasks.length) {
        return;
    }
    const at = Number(options.at) || Date.now();
    forEachRoomPlayer((player, roomState) => {
        if (player.userId !== userId) {
            return;
        }
        for (const task of tasks) {
            pushTaskCompleteEvent(roomState, player, task, at, options);
        }
    });
}

function updatePlayerTaskCombo(roomState, player, at, options = {}) {
    if (!player || !player.userId) {
        return;
    }
    const lastAt = Number(player.taskComboLastAt) || 0;
    player.taskComboCount = at - lastAt <= TASK_COMBO_WINDOW_MS
        ? Math.max(1, Math.round(Number(player.taskComboCount) || 0) + 1)
        : 1;
    player.taskComboLastAt = at;
    player.taskComboBest = Math.max(Math.round(Number(player.taskComboBest) || 0), player.taskComboCount);
    if (player.taskComboCount === 5) {
        recordPlayerTaskProgress(roomState, player, "combo_5", 1, options);
    }
}

function claimDailyTaskReward(token, taskId) {
    const auth = getAccountByToken(token);
    if (!auth) {
        throw new Error("\u8bf7\u5148\u767b\u5f55");
    }
    const task = findDailyTask(taskId);
    if (!task) {
        throw new Error("\u4efb\u52a1\u4e0d\u5b58\u5728");
    }
    const periodKey = getTaskPeriodKey();
    const row = ensureTaskProgressRow(auth.user.id, task, periodKey);
    if (Math.round(Number(row.progress) || 0) < task.target) {
        throw new Error("\u4efb\u52a1\u8fd8\u6ca1\u5b8c\u6210");
    }
    if (row.claimedAt) {
        throw new Error("\u4eca\u5929\u5df2\u7ecf\u9886\u8fc7\u8fd9\u4e2a\u5956\u52b1");
    }
    const at = Date.now();
    const wallet = getWallet(auth.user.id);
    const balanceAfter = Math.max(0, Math.round(Number(wallet && wallet.coins) || 0) + task.rewardCoins);
    db.exec("BEGIN IMMEDIATE");
    try {
        const update = db.prepare(`
            UPDATE task_progress
            SET claimed_at = ?,
                updated_at = ?
            WHERE user_id = ?
              AND task_id = ?
              AND period_key = ?
              AND claimed_at IS NULL
              AND progress >= target
        `).run(at, at, auth.user.id, task.id, periodKey);
        if (!update.changes) {
            throw new Error("\u4efb\u52a1\u5956\u52b1\u5df2\u9886\u53d6\u6216\u72b6\u6001\u5df2\u53d8\u5316");
        }
        db.prepare("UPDATE wallets SET coins = coins + ?, total_earned = total_earned + ?, updated_at = ? WHERE user_id = ?")
            .run(task.rewardCoins, task.rewardCoins, nowIso(), auth.user.id);
        recordWalletTransaction({
            userId: auth.user.id,
            type: "task_reward",
            amount: task.rewardCoins,
            balanceAfter,
            note: "\u65e5\u5e38\u4efb\u52a1\u5956\u52b1: " + task.id,
            createdAt: at
        });
        db.exec("COMMIT");
    } catch (error) {
        db.exec("ROLLBACK");
        throw error;
    }
    forEachRoomPlayer((player) => {
        if (player.userId === auth.user.id) {
            player.coins = balanceAfter;
            player.message = "\u4efb\u52a1\u5956\u52b1 +" + task.rewardCoins;
        }
    });
    broadcastSnapshots();
    return listDailyTasksForAuth(getAccountByToken(token));
}

function linkRoundOperationalRecords(roomState, matchId) {
    if (!roomState || !matchId) {
        return;
    }
    const startedAt = Number(roomState.room.startedAt) || 0;
    const finishedAt = Number(roomState.room.finishedAt) || Date.now();
    db.prepare(`
        UPDATE hit_records
        SET match_id = ?
        WHERE room_id = ?
          AND round_no = ?
          AND match_id IS NULL
          AND created_at >= ?
          AND created_at <= ?
    `).run(matchId, roomState.id, roomState.room.roundNo, startedAt, finishedAt);
    db.prepare(`
        UPDATE wallet_transactions
        SET match_id = ?
        WHERE room_id = ?
          AND round_no = ?
          AND match_id IS NULL
          AND created_at >= ?
          AND created_at <= ?
    `).run(matchId, roomState.id, roomState.room.roundNo, startedAt, finishedAt);
}

function makePlayerAccountPayload(player) {
    if (!player || !player.userId) {
        return null;
    }
    const user = getUserById(player.userId);
    if (!user) {
        return null;
    }
    return makeAccountPayload(user, getWallet(user.id));
}

function recordMatch(roomState, reason, standings) {
    const matchId = makeId("match");
    const createdAt = nowIso();
    const winner = standings[0] || null;
    db.exec("BEGIN IMMEDIATE");
    try {
        db.prepare(`
            INSERT INTO matches (id, room_id, room_name, round_no, reason, started_at, finished_at, duration_ms, winner_user_id, winner_name, standings_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            matchId,
            roomState.id,
            roomState.name,
            roomState.room.roundNo,
            reason || "本局已结算",
            roomState.room.startedAt,
            roomState.room.finishedAt,
            Math.max(0, roomState.room.finishedAt - roomState.room.startedAt),
            winner ? winner.userId : null,
            winner ? winner.name : null,
            JSON.stringify(standings),
            createdAt
        );
        linkRoundOperationalRecords(roomState, matchId);
        standings.forEach((player, index) => {
            db.prepare(`
                INSERT INTO match_players (id, match_id, user_id, username, display_name, rank, score, shots, hits, spent, earned, net, coins_after)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                makeId("match_player"),
                matchId,
                player.userId,
                player.username,
                player.name,
                index + 1,
                player.score,
                player.shots,
                player.hits,
                player.spent,
                player.earned,
                player.net,
                player.coins
            );
            if (player.userId) {
                db.prepare(`
                    UPDATE wallets
                    SET coins = ?,
                        best_score = MAX(best_score, ?),
                        total_score = total_score + ?,
                        total_spent = total_spent + ?,
                        total_earned = total_earned + ?,
                        total_shots = total_shots + ?,
                        total_hits = total_hits + ?,
                        matches_played = matches_played + 1,
                        updated_at = ?
                    WHERE user_id = ?
                `).run(
                    player.coins,
                    player.score,
                    player.score,
                    player.spent,
                    player.earned,
                    player.shots,
                    player.hits,
                    nowIso(),
                    player.userId
                );
            }
        });
        db.exec("COMMIT");
    } catch (error) {
        db.exec("ROLLBACK");
        throw error;
    }
    return matchId;
}

function makeMatchPayload(row) {
    return {
        id: row.id,
        roomId: row.room_id || DEFAULT_ROOM_ID,
        roomName: row.room_name || "默认房间",
        roundNo: row.round_no,
        reason: row.reason,
        startedAt: row.started_at,
        finishedAt: row.finished_at,
        durationMs: row.duration_ms,
        winnerUserId: row.winner_user_id,
        winnerName: row.winner_name,
        standings: JSON.parse(row.standings_json || "[]"),
        createdAt: row.created_at
    };
}

function listMatches(options) {
    const input = options && typeof options === "object" ? options : { limit: options };
    const limit = Math.max(1, Math.min(100, Math.round(Number(input.limit) || 10)));
    const roomId = input.roomId ? normalizeRoomId(input.roomId) : "";
    const rows = db.prepare(`
        SELECT id, room_id, room_name, round_no, reason, started_at, finished_at, duration_ms, winner_user_id, winner_name, standings_json, created_at
        FROM matches
        WHERE (? = '' OR room_id = ?)
        ORDER BY finished_at DESC
        LIMIT ?
    `).all(roomId, roomId, limit);
    return rows.map(makeMatchPayload);
}

function getMatchDetail(matchId) {
    const row = db.prepare(`
        SELECT id, room_id, room_name, round_no, reason, started_at, finished_at, duration_ms, winner_user_id, winner_name, standings_json, created_at
        FROM matches
        WHERE id = ?
    `).get(String(matchId || ""));
    if (!row) {
        throw new Error("战绩不存在");
    }
    const players = db.prepare(`
        SELECT user_id AS userId,
               username,
               display_name AS displayName,
               rank,
               score,
               shots,
               hits,
               spent,
               earned,
               net,
               coins_after AS coinsAfter
        FROM match_players
        WHERE match_id = ?
        ORDER BY rank ASC
    `).all(row.id);
    return {
        match: makeMatchPayload(row),
        players,
        hits: listHitRecords({ matchId: row.id, limit: 200 })
    };
}

function normalizeListLimit(value, fallback = 50, max = 200) {
    return Math.max(1, Math.min(max, Math.round(Number(value) || fallback)));
}

function makeWalletTransactionPayload(row) {
    return {
        id: row.id,
        userId: row.user_id || null,
        username: row.username || null,
        displayName: row.displayName || row.display_name || null,
        type: row.type,
        amount: Number(row.amount || 0),
        balanceAfter: Number(row.balance_after || 0),
        roomId: row.room_id || null,
        roomName: row.room_name || null,
        roundNo: row.round_no == null ? null : Number(row.round_no),
        matchId: row.match_id || null,
        skinId: row.skin_id || null,
        skinName: row.skin_name || null,
        fishType: row.fish_type == null ? null : Number(row.fish_type),
        fishScore: row.fish_score == null ? null : Number(row.fish_score),
        cannonLevel: row.cannon_level == null ? null : Number(row.cannon_level),
        note: row.note || "",
        createdAt: Number(row.created_at || 0)
    };
}

function makeSkinPurchasePayload(row) {
    return {
        id: row.id,
        userId: row.user_id || null,
        username: row.username || null,
        displayName: row.displayName || row.display_name || null,
        skinId: row.skin_id,
        skinName: row.skin_name,
        price: Number(row.price || 0),
        coinsAfter: Number(row.coins_after || 0),
        createdAt: Number(row.created_at || 0)
    };
}

function makeHitRecordPayload(row) {
    return {
        id: row.id,
        roomId: row.room_id,
        roomName: row.room_name,
        roundNo: Number(row.round_no || 0),
        matchId: row.match_id || null,
        userId: row.user_id || null,
        username: row.username || null,
        displayName: row.display_name,
        playerId: row.player_id,
        fishType: Number(row.fish_type || 0),
        fishScore: Number(row.fish_score || 0),
        reward: Number(row.reward || 0),
        cannonLevel: Number(row.cannon_level || 0),
        x: Number(row.x || 0),
        y: Number(row.y || 0),
        createdAt: Number(row.created_at || 0)
    };
}

function makeAdminAuditPayload(row) {
    function parseJson(text) {
        try {
            return JSON.parse(text || "{}");
        } catch (error) {
            return {};
        }
    }
    return {
        id: row.id,
        action: row.action,
        targetType: row.target_type,
        targetId: row.target_id || null,
        targetName: row.target_name || "",
        summary: row.summary || "",
        adminUserId: row.admin_user_id || null,
        adminUsername: row.admin_username || "",
        adminDisplayName: row.admin_display_name || "",
        adminRole: row.admin_role || "",
        before: parseJson(row.before_json),
        after: parseJson(row.after_json),
        changes: parseJson(row.changes_json),
        ip: row.ip || "",
        userAgent: row.user_agent || "",
        createdAt: Number(row.created_at || 0)
    };
}

function getRequestIp(req) {
    const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    const address = forwarded || (req.socket && req.socket.remoteAddress) || "";
    return address.replace(/^::ffff:/, "").slice(0, 80);
}

function getAuditSource(req, adminAuth) {
    const admin = adminAuth && adminAuth.admin;
    return {
        ip: getRequestIp(req),
        userAgent: String(req.headers["user-agent"] || "").slice(0, 220),
        adminUserId: admin ? admin.id : null,
        adminUsername: admin ? admin.username : "",
        adminDisplayName: admin ? admin.displayName : "",
        adminRole: admin ? admin.role : ""
    };
}

function pickAuditFields(value, fields) {
    const source = value || {};
    const result = {};
    fields.forEach((field) => {
        if (Object.prototype.hasOwnProperty.call(source, field)) {
            result[field] = source[field];
        }
    });
    return result;
}

function makeAuditChanges(before, after) {
    const keys = new Set(Object.keys(before || {}).concat(Object.keys(after || {})));
    const changes = {};
    for (const key of keys) {
        const oldValue = before ? before[key] : undefined;
        const newValue = after ? after[key] : undefined;
        if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
            changes[key] = { before: oldValue, after: newValue };
        }
    }
    return changes;
}

function serializeAuditJson(value) {
    const text = JSON.stringify(value || {});
    return text.length > 12000 ? text.slice(0, 12000) : text;
}

function recordAdminAuditLog(entry) {
    if (!entry || !entry.action) {
        return null;
    }
    const before = entry.before || {};
    const after = entry.after || {};
    const changes = entry.changes || makeAuditChanges(before, after);
    const at = Number(entry.createdAt) || Date.now();
    const id = makeId("audit");
    db.prepare(`
        INSERT INTO admin_audit_logs (
            id, action, target_type, target_id, target_name, summary,
            admin_user_id, admin_username, admin_display_name, admin_role,
            before_json, after_json, changes_json, ip, user_agent, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        id,
        String(entry.action).slice(0, 60),
        String(entry.targetType || "system").slice(0, 40),
        entry.targetId ? String(entry.targetId).slice(0, 120) : null,
        entry.targetName ? String(entry.targetName).slice(0, 120) : "",
        String(entry.summary || "").slice(0, 240),
        entry.adminUserId ? String(entry.adminUserId).slice(0, 80) : null,
        entry.adminUsername ? String(entry.adminUsername).slice(0, 80) : "",
        entry.adminDisplayName ? String(entry.adminDisplayName).slice(0, 120) : "",
        entry.adminRole ? String(entry.adminRole).slice(0, 24) : "",
        serializeAuditJson(before),
        serializeAuditJson(after),
        serializeAuditJson(changes),
        entry.ip ? String(entry.ip).slice(0, 80) : null,
        entry.userAgent ? String(entry.userAgent).slice(0, 220) : null,
        at
    );
    return id;
}

function listAdminAuditLogs(options = {}) {
    const where = [];
    const params = [];
    const action = String(options.action || "").trim();
    const targetType = String(options.targetType || "").trim();
    const query = String(options.query || "").trim().toLowerCase();
    if (action && action !== "all") {
        where.push("action = ?");
        params.push(action.slice(0, 60));
    }
    if (targetType && targetType !== "all") {
        where.push("target_type = ?");
        params.push(targetType.slice(0, 40));
    }
    if (query) {
        const like = "%" + query + "%";
        where.push("(LOWER(action) LIKE ? OR LOWER(target_type) LIKE ? OR LOWER(COALESCE(target_id, '')) LIKE ? OR LOWER(COALESCE(target_name, '')) LIKE ? OR LOWER(summary) LIKE ? OR LOWER(COALESCE(ip, '')) LIKE ? OR LOWER(COALESCE(admin_username, '')) LIKE ? OR LOWER(COALESCE(admin_display_name, '')) LIKE ? OR LOWER(COALESCE(admin_role, '')) LIKE ?)");
        params.push(like, like, like, like, like, like, like, like, like);
    }
    const limit = normalizeListLimit(options.limit, 80, options.maxLimit || 500);
    params.push(limit);
    const rows = db.prepare(`
        SELECT id, action, target_type, target_id, target_name, summary,
               admin_user_id, admin_username, admin_display_name, admin_role,
               before_json, after_json, changes_json, ip, user_agent, created_at
        FROM admin_audit_logs
        ${where.length ? "WHERE " + where.join(" AND ") : ""}
        ORDER BY created_at DESC
        LIMIT ?
    `).all(...params);
    return rows.map(makeAdminAuditPayload);
}

function addUserQueryFilter(where, params, tableAlias, query) {
    const text = String(query || "").trim().toLowerCase();
    if (!text) {
        return;
    }
    const like = "%" + text + "%";
    where.push("(LOWER(" + tableAlias + ".id) LIKE ? OR LOWER(" + tableAlias + ".username) LIKE ? OR LOWER(" + tableAlias + ".display_name) LIKE ?)");
    params.push(like, like, like);
}

function listWalletTransactions(options = {}) {
    const where = [];
    const params = [];
    if (options.userId) {
        where.push("wt.user_id = ?");
        params.push(String(options.userId));
    }
    addUserQueryFilter(where, params, "u", options.query);
    const type = String(options.type || "").trim();
    if (type && type !== "all") {
        where.push("wt.type = ?");
        params.push(type.slice(0, 40));
    }
    if (options.roomId) {
        where.push("wt.room_id = ?");
        params.push(normalizeRoomId(options.roomId));
    }
    if (options.matchId) {
        where.push("wt.match_id = ?");
        params.push(String(options.matchId));
    }
    const limit = normalizeListLimit(options.limit, 80, options.maxLimit || 300);
    params.push(limit);
    const rows = db.prepare(`
        SELECT wt.id,
               wt.user_id,
               u.username,
               u.display_name AS displayName,
               wt.type,
               wt.amount,
               wt.balance_after,
               wt.room_id,
               wt.room_name,
               wt.round_no,
               wt.match_id,
               wt.skin_id,
               wt.skin_name,
               wt.fish_type,
               wt.fish_score,
               wt.cannon_level,
               wt.note,
               wt.created_at
        FROM wallet_transactions wt
        LEFT JOIN users u ON u.id = wt.user_id
        ${where.length ? "WHERE " + where.join(" AND ") : ""}
        ORDER BY wt.created_at DESC
        LIMIT ?
    `).all(...params);
    return rows.map(makeWalletTransactionPayload);
}

function listSkinPurchases(options = {}) {
    const where = [];
    const params = [];
    if (options.userId) {
        where.push("sp.user_id = ?");
        params.push(String(options.userId));
    }
    addUserQueryFilter(where, params, "u", options.query);
    if (options.skinId) {
        where.push("sp.skin_id = ?");
        params.push(String(options.skinId));
    }
    const limit = normalizeListLimit(options.limit, 80, options.maxLimit || 300);
    params.push(limit);
    const rows = db.prepare(`
        SELECT sp.id,
               sp.user_id,
               u.username,
               u.display_name AS displayName,
               sp.skin_id,
               sp.skin_name,
               sp.price,
               sp.coins_after,
               sp.created_at
        FROM skin_purchases sp
        LEFT JOIN users u ON u.id = sp.user_id
        ${where.length ? "WHERE " + where.join(" AND ") : ""}
        ORDER BY sp.created_at DESC
        LIMIT ?
    `).all(...params);
    return rows.map(makeSkinPurchasePayload);
}

function listHitRecords(options = {}) {
    const where = [];
    const params = [];
    if (options.matchId) {
        where.push("match_id = ?");
        params.push(String(options.matchId));
    }
    if (options.roomId) {
        where.push("room_id = ?");
        params.push(normalizeRoomId(options.roomId));
    }
    if (options.userId) {
        where.push("user_id = ?");
        params.push(String(options.userId));
    }
    const query = String(options.query || "").trim().toLowerCase();
    if (query) {
        const like = "%" + query + "%";
        where.push("(LOWER(COALESCE(username, '')) LIKE ? OR LOWER(display_name) LIKE ? OR LOWER(COALESCE(user_id, '')) LIKE ?)");
        params.push(like, like, like);
    }
    const limit = normalizeListLimit(options.limit, 100, options.maxLimit || 500);
    params.push(limit);
    const rows = db.prepare(`
        SELECT id,
               room_id,
               room_name,
               round_no,
               match_id,
               user_id,
               username,
               display_name,
               player_id,
               fish_type,
               fish_score,
               reward,
               cannon_level,
               x,
               y,
               created_at
        FROM hit_records
        ${where.length ? "WHERE " + where.join(" AND ") : ""}
        ORDER BY created_at DESC
        LIMIT ?
    `).all(...params);
    return rows.map(makeHitRecordPayload);
}

function makeRoomStatSummary(row) {
    return {
        roomId: row.roomId || row.room_id || DEFAULT_ROOM_ID,
        roomName: row.roomName || row.room_name || "默认房间",
        matches: Number(row.matches || 0),
        players: Number(row.players || 0),
        totalScore: Number(row.totalScore || row.total_score || 0),
        totalShots: Number(row.totalShots || row.total_shots || 0),
        totalHits: Number(row.totalHits || row.total_hits || 0),
        totalSpent: Number(row.totalSpent || row.total_spent || 0),
        totalEarned: Number(row.totalEarned || row.total_earned || 0),
        totalNet: Number(row.totalNet || row.total_net || 0),
        totalDurationMs: Number(row.totalDurationMs || row.total_duration_ms || 0),
        firstFinishedAt: row.firstFinishedAt || row.first_finished_at || null,
        lastFinishedAt: row.lastFinishedAt || row.last_finished_at || null,
        topWinnerName: row.topWinnerName || row.top_winner_name || null,
        topWinnerWins: Number(row.topWinnerWins || row.top_winner_wins || 0)
    };
}

function makeRoomPlayerStat(row) {
    const matchesPlayed = Number(row.matchesPlayed || row.matches_played || 0);
    const wins = Number(row.wins || 0);
    return {
        userId: row.userId || row.user_id || null,
        username: row.username || null,
        displayName: row.displayName || row.display_name || "玩家",
        matchesPlayed,
        wins,
        winRate: matchesPlayed > 0 ? wins / matchesPlayed : 0,
        bestScore: Number(row.bestScore || row.best_score || 0),
        totalScore: Number(row.totalScore || row.total_score || 0),
        totalShots: Number(row.totalShots || row.total_shots || 0),
        totalHits: Number(row.totalHits || row.total_hits || 0),
        totalSpent: Number(row.totalSpent || row.total_spent || 0),
        totalEarned: Number(row.totalEarned || row.total_earned || 0),
        totalNet: Number(row.totalNet || row.total_net || 0)
    };
}

function listRoomStatSummaries(options = {}) {
    const limit = normalizeListLimit(options.limit, 30, options.maxLimit || 100);
    const roomId = options.roomId ? normalizeRoomId(options.roomId) : "";
    const rows = db.prepare(`
        WITH match_stats AS (
            SELECT room_id,
                   COALESCE(MAX(room_name), room_id) AS roomName,
                   COUNT(*) AS matches,
                   COALESCE(SUM(duration_ms), 0) AS totalDurationMs,
                   MIN(finished_at) AS firstFinishedAt,
                   MAX(finished_at) AS lastFinishedAt
            FROM matches
            WHERE (? = '' OR room_id = ?)
            GROUP BY room_id
        ),
        player_stats AS (
            SELECT m.room_id,
                   COUNT(DISTINCT COALESCE(mp.user_id, mp.username, mp.display_name)) AS players,
                   COALESCE(SUM(mp.score), 0) AS totalScore,
                   COALESCE(SUM(mp.shots), 0) AS totalShots,
                   COALESCE(SUM(mp.hits), 0) AS totalHits,
                   COALESCE(SUM(mp.spent), 0) AS totalSpent,
                   COALESCE(SUM(mp.earned), 0) AS totalEarned,
                   COALESCE(SUM(mp.net), 0) AS totalNet
            FROM matches m
            LEFT JOIN match_players mp ON mp.match_id = m.id
            WHERE (? = '' OR m.room_id = ?)
            GROUP BY m.room_id
        )
        SELECT ms.room_id AS roomId,
               ms.roomName AS roomName,
               ms.matches AS matches,
               COALESCE(ps.players, 0) AS players,
               COALESCE(ps.totalScore, 0) AS totalScore,
               COALESCE(ps.totalShots, 0) AS totalShots,
               COALESCE(ps.totalHits, 0) AS totalHits,
               COALESCE(ps.totalSpent, 0) AS totalSpent,
               COALESCE(ps.totalEarned, 0) AS totalEarned,
               COALESCE(ps.totalNet, 0) AS totalNet,
               ms.totalDurationMs AS totalDurationMs,
               ms.firstFinishedAt AS firstFinishedAt,
               ms.lastFinishedAt AS lastFinishedAt
        FROM match_stats ms
        LEFT JOIN player_stats ps ON ps.room_id = ms.room_id
        ORDER BY ms.lastFinishedAt DESC
        LIMIT ?
    `).all(roomId, roomId, roomId, roomId, limit);
    const summaries = rows.map(makeRoomStatSummary);
    for (const summary of summaries) {
        const winner = db.prepare(`
            SELECT winner_name AS topWinnerName,
                   COUNT(*) AS topWinnerWins
            FROM matches
            WHERE room_id = ?
              AND winner_name IS NOT NULL
              AND winner_name != ''
            GROUP BY winner_name
            ORDER BY COUNT(*) DESC, MAX(finished_at) DESC
            LIMIT 1
        `).get(summary.roomId);
        if (winner) {
            summary.topWinnerName = winner.topWinnerName;
            summary.topWinnerWins = Number(winner.topWinnerWins || 0);
        }
    }
    return summaries;
}

function getRoomStatDetail(roomId) {
    const id = normalizeRoomId(roomId);
    const summary = listRoomStatSummaries({ roomId: id, limit: 1 })[0] || {
        roomId: id,
        roomName: id === DEFAULT_ROOM_ID ? "默认房间" : id,
        matches: 0,
        players: 0,
        totalScore: 0,
        totalShots: 0,
        totalHits: 0,
        totalSpent: 0,
        totalEarned: 0,
        totalNet: 0,
        totalDurationMs: 0,
        firstFinishedAt: null,
        lastFinishedAt: null,
        topWinnerName: null,
        topWinnerWins: 0
    };
    const players = db.prepare(`
        SELECT MAX(mp.user_id) AS userId,
               MAX(mp.username) AS username,
               MAX(mp.display_name) AS displayName,
               COUNT(*) AS matchesPlayed,
               SUM(CASE
                   WHEN m.winner_user_id IS NOT NULL AND mp.user_id = m.winner_user_id THEN 1
                   WHEN (m.winner_user_id IS NULL OR m.winner_user_id = '') AND m.winner_name = mp.display_name THEN 1
                   ELSE 0
               END) AS wins,
               MAX(mp.score) AS bestScore,
               COALESCE(SUM(mp.score), 0) AS totalScore,
               COALESCE(SUM(mp.shots), 0) AS totalShots,
               COALESCE(SUM(mp.hits), 0) AS totalHits,
               COALESCE(SUM(mp.spent), 0) AS totalSpent,
               COALESCE(SUM(mp.earned), 0) AS totalEarned,
               COALESCE(SUM(mp.net), 0) AS totalNet
        FROM match_players mp
        JOIN matches m ON m.id = mp.match_id
        WHERE m.room_id = ?
        GROUP BY COALESCE(mp.user_id, mp.username, mp.display_name)
        ORDER BY wins DESC, totalNet DESC, totalScore DESC
        LIMIT 50
    `).all(id).map(makeRoomPlayerStat);
    return {
        summary,
        players,
        recentMatches: listMatches({ roomId: id, limit: 10 })
    };
}

function getRoomStats(options = {}) {
    const summaries = listRoomStatSummaries(options);
    const selectedRoomId = options.roomId
        ? normalizeRoomId(options.roomId)
        : (summaries[0] ? summaries[0].roomId : "");
    return {
        summaries,
        detail: selectedRoomId ? getRoomStatDetail(selectedRoomId) : null
    };
}

function normalizeTrendDays(value) {
    return Math.max(1, Math.min(90, Math.round(Number(value) || 14)));
}

function dayKey(date) {
    return date.toISOString().slice(0, 10);
}

function listRoomDailyTrends(options = {}) {
    const days = normalizeTrendDays(options.days);
    const roomId = options.roomId ? normalizeRoomId(options.roomId) : "";
    const end = new Date();
    end.setUTCHours(0, 0, 0, 0);
    const start = new Date(end.getTime() - (days - 1) * 86400000);
    const since = start.toISOString();
    const sinceMs = start.getTime();
    const rows = db.prepare(`
        WITH match_days AS (
            SELECT CASE
                       WHEN typeof(finished_at) = 'integer' THEN date(finished_at / 1000, 'unixepoch')
                       ELSE substr(finished_at, 1, 10)
                   END AS day,
                   COUNT(*) AS matches,
                   COALESCE(SUM(duration_ms), 0) AS totalDurationMs
            FROM matches
            WHERE (
                    (typeof(finished_at) = 'integer' AND finished_at >= ?)
                    OR (typeof(finished_at) != 'integer' AND finished_at >= ?)
                  )
              AND (? = '' OR room_id = ?)
            GROUP BY day
        ),
        player_days AS (
            SELECT CASE
                       WHEN typeof(m.finished_at) = 'integer' THEN date(m.finished_at / 1000, 'unixepoch')
                       ELSE substr(m.finished_at, 1, 10)
                   END AS day,
                   COUNT(DISTINCT COALESCE(mp.user_id, mp.username, mp.display_name)) AS players,
                   COALESCE(SUM(mp.score), 0) AS totalScore,
                   COALESCE(SUM(mp.shots), 0) AS totalShots,
                   COALESCE(SUM(mp.hits), 0) AS totalHits,
                   COALESCE(SUM(mp.spent), 0) AS totalSpent,
                   COALESCE(SUM(mp.earned), 0) AS totalEarned,
                   COALESCE(SUM(mp.net), 0) AS totalNet
            FROM matches m
            LEFT JOIN match_players mp ON mp.match_id = m.id
            WHERE (
                    (typeof(m.finished_at) = 'integer' AND m.finished_at >= ?)
                    OR (typeof(m.finished_at) != 'integer' AND m.finished_at >= ?)
                  )
              AND (? = '' OR m.room_id = ?)
            GROUP BY day
        )
        SELECT md.day AS day,
               md.matches AS matches,
               COALESCE(pd.players, 0) AS players,
               COALESCE(pd.totalScore, 0) AS totalScore,
               COALESCE(pd.totalShots, 0) AS totalShots,
               COALESCE(pd.totalHits, 0) AS totalHits,
               COALESCE(pd.totalSpent, 0) AS totalSpent,
               COALESCE(pd.totalEarned, 0) AS totalEarned,
               COALESCE(pd.totalNet, 0) AS totalNet,
               md.totalDurationMs AS totalDurationMs
        FROM match_days md
        LEFT JOIN player_days pd ON pd.day = md.day
        ORDER BY md.day ASC
    `).all(sinceMs, since, roomId, roomId, sinceMs, since, roomId, roomId);
    const byDay = new Map(rows.map((row) => [row.day, row]));
    const filled = [];
    for (let i = 0; i < days; i += 1) {
        const day = dayKey(new Date(start.getTime() + i * 86400000));
        const row = byDay.get(day) || {};
        const totalShots = Number(row.totalShots || 0);
        const totalHits = Number(row.totalHits || 0);
        filled.push({
            day,
            matches: Number(row.matches || 0),
            players: Number(row.players || 0),
            totalScore: Number(row.totalScore || 0),
            totalShots,
            totalHits,
            hitRate: totalShots > 0 ? totalHits / totalShots : 0,
            totalSpent: Number(row.totalSpent || 0),
            totalEarned: Number(row.totalEarned || 0),
            totalNet: Number(row.totalNet || 0),
            totalDurationMs: Number(row.totalDurationMs || 0)
        });
    }
    return {
        roomId: roomId || null,
        days,
        since,
        rows: filled
    };
}

function listLeaderboard(limit) {
    return db.prepare(`
        SELECT u.id, u.username, u.display_name AS displayName, w.coins, w.best_score AS bestScore,
               w.total_score AS totalScore, w.total_earned AS totalEarned, w.total_spent AS totalSpent,
               w.matches_played AS matchesPlayed
        FROM wallets w
        JOIN users u ON u.id = w.user_id
        ORDER BY w.coins DESC, w.best_score DESC, w.total_score DESC
        LIMIT ?
    `).all(Math.max(1, Math.min(50, Math.round(Number(limit) || 10))));
}

function getRoomUserState(userId) {
    const now = Date.now();
    const players = [];
    for (const roomState of rooms.values()) {
        for (const player of roomState.players.values()) {
            if (player.userId === userId) {
                players.push({ roomState, player });
            }
        }
    }
    return {
        inRoom: players.length > 0,
        online: players.some((entry) => isPlayerOnline(entry.player, now)),
        seats: players.map((entry) => ({
            roomId: entry.roomState.id,
            roomName: entry.roomState.name,
            playerId: entry.player.id,
            name: entry.player.name,
            seatIndex: entry.player.seatIndex,
            role: entry.player.seatIndex < 0 ? "spectator" : "player",
            online: isPlayerOnline(entry.player, now),
            score: entry.player.score,
            coins: entry.player.coins
        }))
    };
}

function makeAdminAccountPayload(row) {
    const room = getRoomUserState(row.id);
    return {
        id: row.id,
        username: row.username,
        displayName: row.displayName || row.display_name,
        isBanned: Number(row.isBanned ?? row.is_banned) === 1,
        bannedReason: row.bannedReason ?? row.banned_reason ?? "",
        bannedAt: row.bannedAt ?? row.banned_at ?? null,
        createdAt: row.createdAt || row.created_at,
        updatedAt: row.updatedAt || row.updated_at,
        coins: Number(row.coins || 0),
        bestScore: Number(row.bestScore ?? row.best_score ?? 0),
        totalScore: Number(row.totalScore ?? row.total_score ?? 0),
        totalSpent: Number(row.totalSpent ?? row.total_spent ?? 0),
        totalEarned: Number(row.totalEarned ?? row.total_earned ?? 0),
        totalShots: Number(row.totalShots ?? row.total_shots ?? 0),
        totalHits: Number(row.totalHits ?? row.total_hits ?? 0),
        matchesPlayed: Number(row.matchesPlayed ?? row.matches_played ?? 0),
        selectedSkinId: row.selectedSkinId ?? row.selected_skin_id ?? "classic",
        room
    };
}

function listAdminAccounts(options = {}) {
    const query = String(options.query || "").trim().toLowerCase();
    const limit = Math.max(1, Math.min(100, Math.round(Number(options.limit) || 30)));
    const like = "%" + query + "%";
    const rows = db.prepare(`
        SELECT u.id,
               u.username,
               u.display_name AS displayName,
               u.is_banned AS isBanned,
               u.banned_reason AS bannedReason,
               u.banned_at AS bannedAt,
               u.created_at AS createdAt,
               u.updated_at AS updatedAt,
               w.coins,
               w.best_score AS bestScore,
               w.total_score AS totalScore,
               w.total_spent AS totalSpent,
               w.total_earned AS totalEarned,
               w.total_shots AS totalShots,
               w.total_hits AS totalHits,
               w.matches_played AS matchesPlayed,
               w.selected_skin_id AS selectedSkinId
        FROM users u
        JOIN wallets w ON w.user_id = u.id
        WHERE (? = '' OR LOWER(u.username) LIKE ? OR LOWER(u.display_name) LIKE ?)
        ORDER BY u.is_banned ASC, w.coins DESC, u.created_at DESC
        LIMIT ?
    `).all(query, like, like, limit);
    return rows.map(makeAdminAccountPayload);
}

function getAdminAccountDetail(userId) {
    const row = db.prepare(`
        SELECT u.id,
               u.username,
               u.display_name AS displayName,
               u.is_banned AS isBanned,
               u.banned_reason AS bannedReason,
               u.banned_at AS bannedAt,
               u.created_at AS createdAt,
               u.updated_at AS updatedAt,
               w.coins,
               w.best_score AS bestScore,
               w.total_score AS totalScore,
               w.total_spent AS totalSpent,
               w.total_earned AS totalEarned,
               w.total_shots AS totalShots,
               w.total_hits AS totalHits,
               w.matches_played AS matchesPlayed,
               w.selected_skin_id AS selectedSkinId
        FROM users u
        JOIN wallets w ON w.user_id = u.id
        WHERE u.id = ?
    `).get(String(userId || ""));
    if (!row) {
        throw new Error("账号不存在");
    }
    const matches = db.prepare(`
        SELECT m.id AS matchId,
               m.round_no AS roundNo,
               m.reason,
               m.started_at AS startedAt,
               m.finished_at AS finishedAt,
               m.duration_ms AS durationMs,
               m.winner_name AS winnerName,
               mp.rank,
               mp.score,
               mp.shots,
               mp.hits,
               mp.spent,
               mp.earned,
               mp.net,
               mp.coins_after AS coinsAfter
        FROM match_players mp
        JOIN matches m ON m.id = mp.match_id
        WHERE mp.user_id = ?
        ORDER BY m.finished_at DESC
        LIMIT 30
    `).all(row.id);
    return {
        account: makeAdminAccountPayload(row),
        matches
    };
}

function clearUserSessions(userId) {
    for (const [token, session] of Array.from(sessions.entries())) {
        if (session.userId === userId) {
            sessions.delete(token);
        }
    }
}

function removeUserFromRoom(userId, message) {
    for (const roomState of rooms.values()) {
        for (const [id, player] of Array.from(roomState.players.entries())) {
            if (player.userId !== userId) {
                continue;
            }
            persistPlayerCoins(player);
            roomState.players.delete(id);
            for (const client of wsClients) {
                if (client.roomId === roomState.id && client.playerId === id) {
                    client.playerId = null;
                    client.roomId = null;
                    wsSend(client, { type: "error", message: message || "账号已被管理员移出房间" });
                }
            }
        }
        promoteWaitingSpectators(roomState);
        ensureRoomHost(roomState);
    }
}

function syncLiveUserFromAdmin(userId, account) {
    forEachRoomPlayer((player) => {
        if (player.userId === userId) {
            player.name = account.displayName;
            player.coins = account.coins;
            player.message = "管理员已更新账号";
        }
    });
}

function updateAdminAccount(payload) {
    const userId = String(payload.userId || "");
    const user = getUserById(userId);
    if (!user) {
        throw new Error("账号不存在");
    }
    const walletBefore = getWallet(userId);
    const updatesUser = {};
    const updatesWallet = {};
    if (Object.prototype.hasOwnProperty.call(payload, "displayName")) {
        updatesUser.display_name = normalizeName(payload.displayName);
    }
    if (Object.prototype.hasOwnProperty.call(payload, "coins")) {
        updatesWallet.coins = Math.max(0, Math.min(999999999, Math.round(Number(payload.coins) || 0)));
    }
    if (Object.prototype.hasOwnProperty.call(payload, "isBanned")) {
        updatesUser.is_banned = payload.isBanned ? 1 : 0;
        updatesUser.banned_reason = payload.isBanned ? String(payload.banReason || "").trim().slice(0, 120) : "";
        updatesUser.banned_at = payload.isBanned ? nowIso() : null;
    }
    const at = nowIso();
    const atMs = Date.now();
    db.exec("BEGIN IMMEDIATE");
    try {
        if (Object.keys(updatesUser).length) {
            db.prepare(`
                UPDATE users
                SET display_name = COALESCE(?, display_name),
                    is_banned = COALESCE(?, is_banned),
                    banned_reason = COALESCE(?, banned_reason),
                    banned_at = ?,
                    updated_at = ?
                WHERE id = ?
            `).run(
                Object.prototype.hasOwnProperty.call(updatesUser, "display_name") ? updatesUser.display_name : null,
                Object.prototype.hasOwnProperty.call(updatesUser, "is_banned") ? updatesUser.is_banned : null,
                Object.prototype.hasOwnProperty.call(updatesUser, "banned_reason") ? updatesUser.banned_reason : null,
                Object.prototype.hasOwnProperty.call(updatesUser, "banned_at") ? updatesUser.banned_at : user.banned_at,
                at,
                userId
            );
        }
        if (Object.keys(updatesWallet).length) {
            db.prepare("UPDATE wallets SET coins = ?, updated_at = ? WHERE user_id = ?")
                .run(updatesWallet.coins, at, userId);
            const previousCoins = walletBefore ? Math.round(Number(walletBefore.coins) || 0) : 0;
            if (updatesWallet.coins !== previousCoins) {
                recordWalletTransaction({
                    userId,
                    type: "admin_adjust",
                    amount: updatesWallet.coins - previousCoins,
                    balanceAfter: updatesWallet.coins,
                    note: "后台调整金币",
                    createdAt: atMs
                });
            }
        }
        db.exec("COMMIT");
    } catch (error) {
        db.exec("ROLLBACK");
        throw error;
    }
    const detail = getAdminAccountDetail(userId);
    if (detail.account.isBanned) {
        removeUserFromRoom(userId, "账号已被管理员封禁");
    } else {
        syncLiveUserFromAdmin(userId, detail.account);
    }
    broadcastSnapshots();
    return getAdminAccountDetail(userId);
}

function defaultSeatRotate(seatIndex) {
    return seatIndex === 1 ? 180 : 0;
}

function isBotPlayer(player) {
    return !!player && player.isBot === true;
}

function isPlayerOnline(player, now = Date.now()) {
    if (isBotPlayer(player)) {
        return true;
    }
    return !!player && !player.disconnectedAt && now - player.lastSeen <= PLAYER_TIMEOUT_MS;
}

function isPlayerRetained(player, now = Date.now()) {
    if (isBotPlayer(player)) {
        return true;
    }
    return !!player && now - player.lastSeen <= RECONNECT_GRACE_MS;
}

function isSeatHeld(player, now = Date.now()) {
    return !!player && player.seatIndex >= 0 && isPlayerRetained(player, now);
}

function getSpectatorCount(roomState, now = Date.now()) {
    return Array.from(roomState.players.values())
        .filter((player) => player.seatIndex < 0 && isPlayerRetained(player, now))
        .length;
}

function assignSeat(player, seatIndex, message) {
    player.seatIndex = seatIndex;
    player.role = "player";
    player.rotate = defaultSeatRotate(seatIndex);
    player.message = message || "已获得炮台";
}

function assignSpectator(player, message) {
    player.seatIndex = -1;
    player.role = "spectator";
    player.rotate = 0;
    player.message = message || "房间炮台已满，正在观战";
}

function getRoomBots(roomState) {
    return Array.from(roomState.players.values()).filter(isBotPlayer);
}

function getFreeSeat(roomState, currentPlayerId) {
    const now = Date.now();
    const used = new Set();
    for (const player of roomState.players.values()) {
        if (player.id !== currentPlayerId && isSeatHeld(player, now)) {
            used.add(player.seatIndex);
        }
    }
    for (let i = 0; i < SEATS.length; i += 1) {
        if (!used.has(i)) {
            return i;
        }
    }
    return -1;
}

function getBotShotIntervalMs(config) {
    const value = Number(config && config.botShotIntervalMs);
    return Math.max(1100, Math.round(Number.isFinite(value) ? value : DEFAULT_SERVER_CONFIG.botShotIntervalMs));
}

function getBotAccuracy(config) {
    const value = Number(config && config.botAccuracy);
    return Math.max(0, Math.min(0.65, Number.isFinite(value) ? value : DEFAULT_SERVER_CONFIG.botAccuracy));
}

function makeBotPlayer(roomState, seatIndex, config) {
    const now = Date.now();
    const serial = (roomState.botSerial || 0) + 1;
    roomState.botSerial = serial;
    const name = BOT_NAMES[(serial - 1) % BOT_NAMES.length];
    const skinId = BOT_SKINS[(serial - 1) % BOT_SKINS.length];
    const skin = getSkinById(skinId, { includeDisabled: true }) || getSkinById("classic", { includeDisabled: true });
    const level = clampLevel(config.botCannonLevel || config.initialCannonLevel || 1, config);
    return {
        id: makeId("bot"),
        userId: null,
        username: null,
        name,
        isBot: true,
        botProfile: {
            serial,
            accuracy: getBotAccuracy(config),
            shotIntervalMs: getBotShotIntervalMs(config)
        },
        botNextShotAt: now + rnd(350, 1100),
        botNextBuffAt: now + rnd(600, 1600),
        skinId: skinId,
        skin: makeSkinPayload(skin),
        seatIndex,
        role: "player",
        coins: Math.max(0, Math.round(Number(config.botInitialCoins) || 0)),
        score: 0,
        shots: 0,
        hits: 0,
        spent: 0,
        earned: 0,
        cannonLevel: level,
        rotate: defaultSeatRotate(seatIndex),
        message: "AI 陪玩已就位",
        joinedAt: now,
        lastSeen: now,
        disconnectedAt: null,
        recoilUntil: 0
    };
}

function addBotToRoom(roomState) {
    cleanupPlayers(roomState);
    const config = getRoomConfig(roomState);
    const seatIndex = getFreeSeat(roomState, null);
    if (seatIndex < 0) {
        return { ok: false, message: "没有空炮台，先移除一个玩家或人机。" };
    }
    const bot = makeBotPlayer(roomState, seatIndex, config);
    roomState.players.set(bot.id, bot);
    roomState.lastActiveAt = Date.now();
    ensureRoomHost(roomState);
    roomState.events.push({
        id: makeId("bot_join"),
        type: "bot_join",
        at: Date.now(),
        x: SEATS[seatIndex].x,
        y: SEATS[seatIndex].y,
        playerId: bot.id,
        playerName: bot.name,
        message: bot.name + " 加入陪玩"
    });
    return { ok: true, message: bot.name + " 已加入炮台", bot };
}

function removeRoomBot(roomState, reason) {
    const bot = getRoomBots(roomState)
        .sort((a, b) => b.joinedAt - a.joinedAt)[0];
    if (!bot) {
        return null;
    }
    const seat = SEATS[bot.seatIndex] || { x: WIDTH / 2, y: HEIGHT / 2 };
    roomState.players.delete(bot.id);
    roomState.bullets = roomState.bullets.filter((bullet) => bullet.ownerId !== bot.id);
    roomState.lastActiveAt = Date.now();
    ensureRoomHost(roomState);
    roomState.events.push({
        id: makeId("bot_leave"),
        type: "bot_leave",
        at: Date.now(),
        x: seat.x,
        y: seat.y,
        playerId: bot.id,
        playerName: bot.name,
        message: reason || (bot.name + " 已离开")
    });
    return bot;
}

function isSeatTaken(roomState, seatIndex, currentPlayerId) {
    const now = Date.now();
    for (const player of roomState.players.values()) {
        if (player.id !== currentPlayerId && player.seatIndex === seatIndex && isSeatHeld(player, now)) {
            return true;
        }
    }
    return false;
}

function promoteWaitingSpectators(roomState) {
    const now = Date.now();
    const spectators = Array.from(roomState.players.values())
        .filter((player) => player.seatIndex < 0 && isPlayerOnline(player, now))
        .sort((a, b) => a.joinedAt - b.joinedAt);
    for (const player of spectators) {
        const seatIndex = getFreeSeat(roomState, player.id);
        if (seatIndex < 0) {
            break;
        }
        assignSeat(player, seatIndex, "已从观战转为炮台");
    }
}

function cleanupPlayers(roomState) {
    const now = Date.now();
    for (const [id, player] of roomState.players.entries()) {
        if (isBotPlayer(player)) {
            player.lastSeen = now;
            player.disconnectedAt = null;
            continue;
        }
        if (now - player.lastSeen > RECONNECT_GRACE_MS) {
            persistPlayerCoins(player);
            roomState.players.delete(id);
            continue;
        }
        if (!player.disconnectedAt && now - player.lastSeen > PLAYER_TIMEOUT_MS) {
            player.disconnectedAt = player.lastSeen + PLAYER_TIMEOUT_MS;
            player.message = player.seatIndex >= 0 ? "断线，座位保留中" : "观战已离线";
        }
    }
    promoteWaitingSpectators(roomState);
    ensureRoomHost(roomState);
}

function getActivePlayers(roomState, now = Date.now()) {
    return Array.from(roomState.players.values())
        .filter((player) => player.seatIndex >= 0 && isPlayerOnline(player, now));
}

function getRoomCompetitors(roomState, now = Date.now()) {
    return Array.from(roomState.players.values())
        .filter((player) => player.seatIndex >= 0 && isPlayerRetained(player, now));
}

function getSnapshotPlayers(roomState, now = Date.now()) {
    return Array.from(roomState.players.values())
        .filter((player) => {
            if (player.seatIndex >= 0) {
                return isPlayerRetained(player, now);
            }
            return isPlayerOnline(player, now);
        });
}

function chooseHostPlayer(roomState) {
    const activePlayers = getActivePlayers(roomState);
    const activeHumans = activePlayers.filter((player) => !isBotPlayer(player));
    if (!activeHumans.length) {
        return null;
    }
    const currentHost = activeHumans.find((player) => player.id === roomState.room.hostId);
    if (currentHost) {
        return currentHost;
    }
    const loggedIn = activeHumans
        .filter((player) => player.userId)
        .sort((a, b) => a.joinedAt - b.joinedAt)[0];
    return loggedIn || activeHumans.sort((a, b) => a.joinedAt - b.joinedAt)[0];
}

function ensureRoomHost(roomState) {
    const host = chooseHostPlayer(roomState);
    roomState.room.hostId = host ? host.id : null;
    roomState.room.hostName = host ? host.name : null;
    return host;
}

function isRoomHost(roomState, player) {
    ensureRoomHost(roomState);
    return !!player && player.id === roomState.room.hostId;
}

function requireRoomHost(roomState, player) {
    if (!isRoomHost(roomState, player)) {
        return { status: 403, body: { ok: false, message: "只有房主可以操作。", state: makeSnapshot(roomState, player ? player.id : null) } };
    }
    return null;
}

function updateRoomPassword(roomState, player, password) {
    const denied = requireRoomHost(roomState, player);
    if (denied) {
        return denied;
    }
    const normalized = normalizeRoomPassword(password);
    if (!normalized) {
        roomState.room.passwordHash = null;
        roomState.room.passwordUpdatedAt = Date.now();
        roomState.lastActiveAt = Date.now();
        persistRoomMeta(roomState);
        player.message = "房间口令已清除";
        return { status: 200, body: { ok: true, message: player.message, state: makeSnapshot(roomState, player.id) } };
    }
    if (normalized.length < 3) {
        return { status: 400, body: { ok: false, message: "口令至少 3 位。", state: makeSnapshot(roomState, player.id) } };
    }
    roomState.room.passwordHash = hashRoomPassword(normalized);
    roomState.room.passwordUpdatedAt = Date.now();
    roomState.lastActiveAt = Date.now();
    persistRoomMeta(roomState);
    player.message = "房间口令已更新";
    return { status: 200, body: { ok: true, message: player.message, state: makeSnapshot(roomState, player.id) } };
}

function resetPlayerRound(player) {
    player.score = 0;
    player.shots = 0;
    player.hits = 0;
    player.spent = 0;
    player.earned = 0;
    player.bossDamage = 0;
    player.bossKills = 0;
    player.bossMvpCount = 0;
    player.bossMvpReward = 0;
    player.bossDropCount = 0;
    player.bossDropReward = 0;
    player.taskComboCount = 0;
    player.taskComboBest = 0;
    player.taskComboLastAt = 0;
    player.rogueLevel = 1;
    player.rogueXp = 0;
    player.rogueBuffs = [];
    player.roguePendingChoice = null;
    player.rogueChestCount = 0;
    player.rogueNextChoiceAt = 0;
    player.rogueNextChestAt = 0;
    player.message = "新一局开始";
    player.recoilUntil = 0;
}

function ensurePlayerRoundStats(player) {
    if (!player) {
        return;
    }
    player.bossDamage = Math.max(0, Math.round(Number(player.bossDamage) || 0));
    player.bossKills = Math.max(0, Math.round(Number(player.bossKills) || 0));
    player.bossMvpCount = Math.max(0, Math.round(Number(player.bossMvpCount) || 0));
    player.bossMvpReward = Math.max(0, Math.round(Number(player.bossMvpReward) || 0));
    player.bossDropCount = Math.max(0, Math.round(Number(player.bossDropCount) || 0));
    player.bossDropReward = Math.max(0, Math.round(Number(player.bossDropReward) || 0));
    ensurePlayerRogueState(player);
}

function getRogueLevelBaseXp(config) {
    const value = Number(config && config.rogueLevelBaseXp);
    return Math.max(1, Math.round(Number.isFinite(value) ? value : ROGUE_BASE_LEVEL_XP));
}

function getRogueLevelXpStep(config) {
    const value = Number(config && config.rogueLevelXpStep);
    return Math.max(0, Math.round(Number.isFinite(value) ? value : ROGUE_LEVEL_XP_STEP));
}

function getRogueChoiceCooldownMs(config) {
    const value = Number(config && config.rogueChoiceCooldownMs);
    return Math.max(0, Math.round(Number.isFinite(value) ? value : ROGUE_CHOICE_COOLDOWN_MS));
}

function getRogueChestCooldownMs(config) {
    const value = Number(config && config.rogueChestCooldownMs);
    return Math.max(0, Math.round(Number.isFinite(value) ? value : ROGUE_CHEST_COOLDOWN_MS));
}

function getNextRogueXp(level, config) {
    return getRogueLevelBaseXp(config) + Math.max(0, Math.round(Number(level) || 1) - 1) * getRogueLevelXpStep(config);
}

function cloneRogueBuffOption(buff) {
    return {
        id: buff.id,
        icon: buff.icon || "*",
        name: buff.name,
        description: buff.description,
        rarity: buff.rarity,
        effects: Object.assign({}, buff.effects || {})
    };
}

function ensurePlayerRogueState(player) {
    if (!player) {
        return null;
    }
    player.rogueLevel = Math.max(1, Math.round(Number(player.rogueLevel) || 1));
    player.rogueXp = Math.max(0, Math.round(Number(player.rogueXp) || 0));
    player.rogueBuffs = Array.isArray(player.rogueBuffs) ? player.rogueBuffs : [];
    player.roguePendingChoice = player.roguePendingChoice && typeof player.roguePendingChoice === "object"
        ? player.roguePendingChoice
        : null;
    player.rogueChestCount = Math.max(0, Math.round(Number(player.rogueChestCount) || 0));
    player.rogueNextChoiceAt = Math.max(0, Math.round(Number(player.rogueNextChoiceAt) || 0));
    player.rogueNextChestAt = Math.max(0, Math.round(Number(player.rogueNextChestAt) || 0));
    return player;
}

function getPlayerRogueEffects(player) {
    ensurePlayerRogueState(player);
    const effects = {
        shotCostMultiplier: 1,
        rewardMultiplier: 1,
        tideRewardMultiplier: 1,
        bulletSpeedMultiplier: 1,
        hitRadiusMultiplier: 1,
        chestChanceMultiplier: 1,
        bossDamageBonus: 0
    };
    if (!player) {
        return effects;
    }
    for (const entry of player.rogueBuffs || []) {
        const buff = ROGUE_BUFF_BY_ID.get(entry.id);
        if (!buff) {
            continue;
        }
        const stack = Math.max(1, Math.min(5, Math.round(Number(entry.stack) || 1)));
        const buffEffects = buff.effects || {};
        if (buffEffects.shotCostMultiplier) {
            effects.shotCostMultiplier *= Math.pow(Number(buffEffects.shotCostMultiplier), stack);
        }
        if (buffEffects.rewardMultiplier) {
            effects.rewardMultiplier *= Math.pow(Number(buffEffects.rewardMultiplier), stack);
        }
        if (buffEffects.tideRewardMultiplier) {
            effects.tideRewardMultiplier *= Math.pow(Number(buffEffects.tideRewardMultiplier), stack);
        }
        if (buffEffects.bulletSpeedMultiplier) {
            effects.bulletSpeedMultiplier *= Math.pow(Number(buffEffects.bulletSpeedMultiplier), stack);
        }
        if (buffEffects.hitRadiusMultiplier) {
            effects.hitRadiusMultiplier *= Math.pow(Number(buffEffects.hitRadiusMultiplier), stack);
        }
        if (buffEffects.chestChanceMultiplier) {
            effects.chestChanceMultiplier *= Math.pow(Number(buffEffects.chestChanceMultiplier), stack);
        }
        if (buffEffects.bossDamageBonus) {
            effects.bossDamageBonus += Number(buffEffects.bossDamageBonus) * stack;
        }
    }
    effects.shotCostMultiplier = Math.max(0.35, Math.min(1.5, effects.shotCostMultiplier));
    effects.rewardMultiplier = Math.max(0.5, Math.min(3, effects.rewardMultiplier));
    effects.tideRewardMultiplier = Math.max(0.5, Math.min(3, effects.tideRewardMultiplier));
    effects.bulletSpeedMultiplier = Math.max(0.5, Math.min(2.5, effects.bulletSpeedMultiplier));
    effects.hitRadiusMultiplier = Math.max(0.7, Math.min(2.2, effects.hitRadiusMultiplier));
    effects.chestChanceMultiplier = Math.max(0.5, Math.min(4, effects.chestChanceMultiplier));
    effects.bossDamageBonus = Math.max(0, Math.min(10, Math.round(effects.bossDamageBonus)));
    return effects;
}

function summarizeRogueBuffs(player) {
    ensurePlayerRogueState(player);
    return (player.rogueBuffs || [])
        .map((entry) => {
            const buff = ROGUE_BUFF_BY_ID.get(entry.id);
            if (!buff) {
                return null;
            }
            return Object.assign(cloneRogueBuffOption(buff), {
                stack: Math.max(1, Math.round(Number(entry.stack) || 1)),
                chosenAt: entry.chosenAt || 0
            });
        })
        .filter(Boolean);
}

function makeRogueChoicePayload(choice) {
    if (!choice) {
        return null;
    }
    return {
        id: choice.id,
        trigger: choice.trigger,
        createdAt: choice.createdAt,
        expiresAt: choice.expiresAt,
        options: (choice.options || []).map(cloneRogueBuffOption)
    };
}

function makeRoguePayload(player, includeChoice, config) {
    ensurePlayerRogueState(player);
    cleanupExpiredRogueChoice(player, Date.now());
    return {
        level: player.rogueLevel,
        xp: player.rogueXp,
        nextXp: getNextRogueXp(player.rogueLevel, config),
        buffs: summarizeRogueBuffs(player),
        pendingChoice: includeChoice ? makeRogueChoicePayload(player.roguePendingChoice) : null,
        chestCount: player.rogueChestCount,
        nextChoiceAt: player.rogueNextChoiceAt,
        nextChestAt: player.rogueNextChestAt
    };
}

function getPlayerShotCost(level, config, player) {
    return Math.max(0, Math.round(getShotCost(level, config) * getPlayerRogueEffects(player).shotCostMultiplier));
}

function getPlayerFishReward(fish, config, player) {
    const base = getFishReward(fish.score, config);
    const effects = getPlayerRogueEffects(player);
    const tide = String(fish.rarity || "").indexOf("tide") >= 0;
    return Math.max(0, Math.round(base * effects.rewardMultiplier * (tide ? effects.tideRewardMultiplier : 1)));
}

function getPlayerBulletSpeed(level, config, player) {
    return getBulletSpeed(level, config) * getPlayerRogueEffects(player).bulletSpeedMultiplier;
}

function getPlayerHitRadiusMultiplier(player) {
    return getPlayerRogueEffects(player).hitRadiusMultiplier;
}

function getPlayerBulletDamage(bullet, player) {
    return getBulletDamage(bullet) + getPlayerRogueEffects(player).bossDamageBonus;
}

function getPlayerSeatPoint(player) {
    const seat = player && player.seatIndex >= 0 ? SEATS[player.seatIndex] : null;
    return seat || { x: WIDTH / 2, y: HEIGHT - 42 };
}

function firePlayerBullet(roomState, player, level, rotate, options = {}) {
    if (!roomState || !player || player.seatIndex < 0) {
        return { ok: false, message: "没有可用炮台" };
    }
    const config = getRoomConfig(roomState);
    const finalLevel = clampLevel(level || player.cannonLevel, config);
    const cost = getPlayerShotCost(finalLevel, config, player);
    if (player.coins < cost) {
        return { ok: false, message: "金币不足", cost };
    }
    const seat = SEATS[player.seatIndex];
    const shotAt = Number(options.at) || Date.now();
    player.cannonLevel = finalLevel;
    player.rotate = clampNumber(rotate, -360, 360, player.rotate);
    player.coins -= cost;
    player.spent += cost;
    player.shots += 1;
    player.message = (options.messagePrefix || "开炮") + " -" + cost;
    player.recoilUntil = shotAt + 220;
    persistPlayerCoins(player);
    recordWalletTransaction({
        userId: player.userId,
        type: "shot",
        amount: -cost,
        balanceAfter: player.coins,
        roomId: roomState.id,
        roomName: roomState.name,
        roundNo: roomState.room.roundNo,
        matchId: roomState.room.matchId,
        cannonLevel: finalLevel,
        note: options.note || "开炮扣费",
        createdAt: shotAt
    });
    roomState.bullets.push({
        id: makeId("bullet"),
        ownerId: player.id,
        type: finalLevel,
        x: seat.x,
        y: seat.y,
        rotate: player.rotate,
        speed: getPlayerBulletSpeed(finalLevel, config, player),
        createdAt: shotAt
    });
    if (roomState.bullets.length > MAX_BULLETS) {
        roomState.bullets.splice(0, roomState.bullets.length - MAX_BULLETS);
    }
    roomState.lastActiveAt = shotAt;
    return { ok: true, cost, level: finalLevel };
}

function makePlayerSkinEventFields(player) {
    const classic = SKIN_EFFECT_PRESETS.classic;
    const skin = player && player.skin ? player.skin : {};
    const accent = skin.accentColor || classic.killEffectColor || "#38bdf8";
    return {
        skinId: skin.id || "classic",
        skinName: skin.name || "",
        skinAccentColor: accent,
        skinGlowColor: skin.glowColor || accent,
        skinEntranceEffect: skin.entranceEffect || classic.entranceEffect,
        killEffectColor: skin.killEffectColor || accent,
        feedStyle: skin.feedStyle || classic.feedStyle
    };
}

function cleanupExpiredRogueChoice(player, now = Date.now()) {
    if (!player || !player.roguePendingChoice) {
        return false;
    }
    if (Number(player.roguePendingChoice.expiresAt) && now > Number(player.roguePendingChoice.expiresAt)) {
        player.roguePendingChoice = null;
        return true;
    }
    return false;
}

function getRogueBuffStack(player, buffId) {
    ensurePlayerRogueState(player);
    const entry = player && (player.rogueBuffs || []).find((item) => item.id === buffId);
    return entry ? Math.max(1, Math.round(Number(entry.stack) || 1)) : 0;
}

function pickWeightedRogueBuff(player, usedIds) {
    const pool = ROGUE_BUFFS
        .map((buff) => {
            const stack = getRogueBuffStack(player, buff.id);
            if (usedIds.has(buff.id) || stack >= 5) {
                return null;
            }
            const rarityWeight = buff.rarity === "epic" ? 1.2 : (buff.rarity === "rare" ? 2.4 : 4.2);
            return {
                buff,
                weight: rarityWeight + (stack ? 0.6 : 1.6)
            };
        })
        .filter(Boolean);
    const fallback = ROGUE_BUFFS.filter((buff) => !usedIds.has(buff.id));
    const candidates = pool.length ? pool : fallback.map((buff) => ({ buff, weight: 1 }));
    const total = candidates.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * Math.max(1, total);
    for (const item of candidates) {
        roll -= item.weight;
        if (roll <= 0) {
            return item.buff;
        }
    }
    return candidates[0] ? candidates[0].buff : ROGUE_BUFFS[0];
}

function buildRogueBuffOptions(player) {
    const used = new Set();
    const options = [];
    while (options.length < 3 && used.size < ROGUE_BUFFS.length) {
        const buff = pickWeightedRogueBuff(player, used);
        if (!buff || used.has(buff.id)) {
            break;
        }
        used.add(buff.id);
        options.push(cloneRogueBuffOption(buff));
    }
    return options;
}

function offerRogueChoice(roomState, player, trigger, options = {}) {
    ensurePlayerRogueState(player);
    const at = Number(options.at) || Date.now();
    cleanupExpiredRogueChoice(player, at);
    if (!roomState || !player || player.roguePendingChoice) {
        return null;
    }
    const config = getRoomConfig(roomState);
    if (!options.ignoreCooldown && at < (Number(player.rogueNextChoiceAt) || 0)) {
        return null;
    }
    const choices = buildRogueBuffOptions(player);
    if (!choices.length) {
        return null;
    }
    const choice = {
        id: makeId("rogue"),
        trigger: trigger || "level",
        createdAt: at,
        expiresAt: at + ROGUE_CHOICE_TTL_MS,
        options: choices
    };
    player.roguePendingChoice = choice;
    const point = getPlayerSeatPoint(player);
    roomState.events.push(Object.assign({
        id: makeId("rogue_choice"),
        type: "rogue_choice",
        at,
        x: Number(options.x) || point.x,
        y: Number(options.y) || point.y,
        playerId: player.id,
        playerName: player.name,
        choiceId: choice.id,
        trigger: choice.trigger,
        message: (choice.trigger === "chest" || choice.trigger === "event_chest") ? "宝箱掉落，选择强化" : "升级，选择强化"
    }, makePlayerSkinEventFields(player)));
    player.rogueNextChoiceAt = at + getRogueChoiceCooldownMs(config);
    return choice;
}

function tryOfferRogueLevelChoice(roomState, player, at, point) {
    ensurePlayerRogueState(player);
    if (!roomState || !player || player.roguePendingChoice) {
        return false;
    }
    const config = getRoomConfig(roomState);
    if (at < (Number(player.rogueNextChoiceAt) || 0)) {
        return false;
    }
    const nextXp = getNextRogueXp(player.rogueLevel, config);
    if (player.rogueXp < nextXp) {
        return false;
    }
    player.rogueXp -= nextXp;
    player.rogueLevel += 1;
    const choice = offerRogueChoice(roomState, player, "level", {
        at,
        x: point && point.x,
        y: point && point.y,
        ignoreCooldown: true
    });
    if (!choice) {
        player.rogueLevel -= 1;
        player.rogueXp += nextXp;
        return false;
    }
    return true;
}

function addRogueXp(roomState, player, fish, at) {
    ensurePlayerRogueState(player);
    if (!player || !roomState) {
        return 0;
    }
    cleanupExpiredRogueChoice(player, at);
    const boss = isBossFish(fish);
    const score = Math.max(0, Math.round(Number(fish && fish.score) || 0));
    const xp = boss ? 3 : (score >= 180 ? 2 : 1);
    player.rogueXp += xp;
    tryOfferRogueLevelChoice(roomState, player, at, { x: fish.x, y: fish.y });
    return xp;
}

function maybeDropRogueChest(roomState, player, fish, reward, at) {
    ensurePlayerRogueState(player);
    if (!roomState || !player) {
        return false;
    }
    cleanupExpiredRogueChoice(player, at);
    if (player.roguePendingChoice) {
        return false;
    }
    const config = getRoomConfig(roomState);
    if (at < (Number(player.rogueNextChestAt) || 0) || at < (Number(player.rogueNextChoiceAt) || 0)) {
        return false;
    }
    const boss = isBossFish(fish);
    const score = Math.max(0, Math.round(Number(fish && fish.score) || 0));
    const tide = String(fish && fish.rarity || "").indexOf("tide") >= 0;
    const highValue = score >= 100 || Math.max(0, Math.round(Number(reward) || 0)) >= 140;
    const configuredChestChance = Number(config.rogueChestChance);
    const baseChance = Math.max(0, Math.min(1, Number.isFinite(configuredChestChance) ? configuredChestChance : ROGUE_BASE_CHEST_CHANCE));
    let chance = highValue ? baseChance : baseChance * 0.22;
    if (boss) {
        chance *= 1.45;
    } else if (tide) {
        chance *= 0.85;
    }
    chance *= getPlayerRogueEffects(player).chestChanceMultiplier;
    chance = Math.max(0, Math.min(0.18, chance));
    if (Math.random() > chance) {
        return false;
    }
    player.rogueChestCount += 1;
    roomState.events.push(Object.assign({
        id: makeId("rogue_chest"),
        type: "rogue_chest",
        at,
        x: fish.x,
        y: fish.y,
        playerId: player.id,
        playerName: player.name,
        fishType: fish.type,
        reward,
        message: (player.name || "玩家") + " 掉落强化宝箱"
    }, makePlayerSkinEventFields(player)));
    player.rogueNextChestAt = at + getRogueChestCooldownMs(config);
    offerRogueChoice(roomState, player, "chest", { at, x: fish.x, y: fish.y, ignoreCooldown: true });
    return true;
}

function applyRogueBuffChoice(roomState, player, payload) {
    ensurePlayerRogueState(player);
    const now = Date.now();
    cleanupExpiredRogueChoice(player, now);
    const choice = player.roguePendingChoice;
    if (!choice) {
        player.message = "当前没有可选择的强化";
        return { ok: false, message: player.message };
    }
    if (payload.choiceId && String(payload.choiceId) !== String(choice.id)) {
        player.message = "强化选择已刷新，请重新选择";
        return { ok: false, message: player.message };
    }
    const buffId = String(payload.buffId || "");
    const option = (choice.options || []).find((item) => item.id === buffId);
    const buff = option ? ROGUE_BUFF_BY_ID.get(option.id) : null;
    if (!buff) {
        player.message = "强化不存在";
        return { ok: false, message: player.message };
    }
    let entry = player.rogueBuffs.find((item) => item.id === buff.id);
    if (entry) {
        entry.stack = Math.min(5, Math.max(1, Math.round(Number(entry.stack) || 1)) + 1);
        entry.chosenAt = now;
    } else {
        entry = { id: buff.id, stack: 1, chosenAt: now };
        player.rogueBuffs.push(entry);
    }
    player.roguePendingChoice = null;
    player.message = "强化：" + buff.name;
    const point = getPlayerSeatPoint(player);
    roomState.events.push(Object.assign({
        id: makeId("rogue_buff"),
        type: "rogue_buff",
        at: now,
        x: point.x,
        y: point.y,
        playerId: player.id,
        playerName: player.name,
        buffId: buff.id,
        buffName: buff.name,
        rarity: buff.rarity,
        stack: entry.stack,
        message: (player.name || "玩家") + " 获得强化 " + buff.name + (entry.stack > 1 ? " x" + entry.stack : "")
    }, makePlayerSkinEventFields(player)));
    tryOfferRogueLevelChoice(roomState, player, now, point);
    return { ok: true, message: player.message };
}

function buildStandings(roomState) {
    return getRoomCompetitors(roomState)
        .map((player) => {
            ensurePlayerRoundStats(player);
            return {
                id: player.id,
                userId: player.userId || null,
                username: player.username || null,
                name: player.name,
                coins: player.coins,
                score: player.score,
                shots: player.shots,
                hits: player.hits,
                spent: player.spent,
                earned: player.earned,
                net: player.earned - player.spent,
                bossDamage: player.bossDamage,
                bossKills: player.bossKills,
                bossMvpCount: player.bossMvpCount,
                bossMvpReward: player.bossMvpReward,
                bossDropCount: player.bossDropCount,
                bossDropReward: player.bossDropReward,
                rogueLevel: player.rogueLevel,
                rogueBuffCount: (player.rogueBuffs || []).reduce((sum, item) => sum + Math.max(1, Math.round(Number(item.stack) || 1)), 0),
                rogueBuffs: summarizeRogueBuffs(player)
            };
        })
        .sort((a, b) => {
            if (b.score !== a.score) {
                return b.score - a.score;
            }
            if (b.net !== a.net) {
                return b.net - a.net;
            }
            return b.coins - a.coins;
        });
}

function startRound(roomState) {
    const now = Date.now();
    const config = getRoomConfig(roomState);
    roomState.room.roundNo += 1;
    roomState.room.phase = "playing";
    roomState.room.durationMs = config.roundDurationMs;
    roomState.room.startedAt = now;
    roomState.room.endsAt = now + roomState.room.durationMs;
    roomState.room.finishedAt = null;
    roomState.room.winnerId = null;
    roomState.room.matchId = null;
    roomState.room.standings = [];
    roomState.room.message = "第 " + roomState.room.roundNo + " 局进行中";
    roomState.fish = [];
    roomState.bullets = [];
    roomState.events = [];
    roomState.bossNextSpawnAt = now + config.bossInitialDelayMs;
    roomState.bossSpawnCount = 0;
    roomState.timedTideCount = 0;
    scheduleNextTimedTide(roomState, now, config);
    roomState.rogueEventCount = 0;
    scheduleNextRogueEvent(roomState, now, config);
    roomState.lastActiveAt = now;
    persistRoomMeta(roomState);
    for (const player of roomState.players.values()) {
        resetPlayerRound(player);
    }
}

function finishRound(roomState, reason) {
    if (roomState.room.phase === "settled") {
        return;
    }
    const standings = buildStandings(roomState);
    roomState.room.phase = "settled";
    roomState.room.finishedAt = Date.now();
    roomState.room.endsAt = roomState.room.finishedAt;
    roomState.room.standings = standings;
    roomState.room.winnerId = standings[0] ? standings[0].id : null;
    roomState.room.message = reason || "本局已结算";
    roomState.room.matchId = recordMatch(roomState, roomState.room.message, standings);
    roomState.bullets = [];
    roomState.lastActiveAt = Date.now();
    persistRoomMeta(roomState);
    for (const player of roomState.players.values()) {
        if (player.id === roomState.room.winnerId) {
            player.message = "本局第一";
        } else {
            player.message = roomState.room.message;
        }
    }
    roomState.events.push({
        id: makeId("round"),
        type: "round",
        at: Date.now(),
        message: roomState.room.message,
        winnerId: roomState.room.winnerId,
        matchId: roomState.room.matchId,
        standings
    });
}

function updateRoomClock(roomState) {
    if (roomState.room.phase === "playing" && Date.now() >= roomState.room.endsAt) {
        if (!getActivePlayers(roomState).length) {
            const now = Date.now();
            roomState.room.startedAt = now;
            roomState.room.endsAt = now + roomState.room.durationMs;
            roomState.room.message = "第 " + roomState.room.roundNo + " 局进行中";
            return;
        }
        finishRound(roomState, "时间到，自动结算");
    }
}

function cleanupEvents(roomState) {
    const now = Date.now();
    roomState.events = roomState.events.filter((event) => {
        if (event.type === "round") {
            return true;
        }
        const ttlByType = {
            boss_kill: 12000,
            boss_drop: 9000,
            boss_mvp: 9000,
            boss_phase: 8000,
            boss_warning: 6500,
            boss_skill: 6500,
            boss_fish_tide: 6500,
            boss_spawn: 8000,
            timed_tide_warning: 6500,
            timed_fish_tide: 6500,
            task_complete: 6500,
            rogue_choice: 5000,
            rogue_buff: 5000,
            rogue_chest: 4500,
            rogue_event_warning: 6500,
            rogue_elite_spawn: 6500,
            rogue_elite_hit: 1400,
            rogue_elite_kill: 7500,
            boss_hit: 1600,
            hit: 1800
        };
        const ttl = ttlByType[event.type] || 2500;
        return event.at >= now - ttl;
    });
    if (roomState.events.length > MAX_EVENT_LOG) {
        roomState.events = roomState.events.slice(roomState.events.length - MAX_EVENT_LOG);
    }
}

function joinRoom(payload) {
    const roomState = ensureRoom(payload.roomId || DEFAULT_ROOM_ID, payload.roomName);
    const config = getRoomConfig(roomState);
    cleanupPlayers(roomState);
    const now = Date.now();
    roomState.lastActiveAt = now;
    persistRoomMeta(roomState);
    const id = String(payload.clientId || makeId("player")).slice(0, 80);
    const forceGuest = payload.guest === true;
    const auth = !forceGuest && payload.token ? getAccountByToken(payload.token) : null;
    let player = roomState.players.get(id);
    if (auth && !player) {
        const reconnect = findReconnectAccountPlayer(roomState, auth.user.id, id, now);
        if (reconnect) {
            player = adoptReconnectPlayer(roomState, reconnect.id, id);
            if (player) {
                player.message = player.seatIndex >= 0 ? "账号已重连，回到原炮台" : "账号已重连，继续观战";
            }
        }
    }
    if (auth) {
        detachSameAccount(auth.user.id, roomState, player ? player.id : id);
    }
    if (!player && !isRoomPasswordValid(roomState, payload.roomPassword)) {
        return { status: 403, body: { ok: false, code: "ROOM_PASSWORD_REQUIRED", message: "房间需要口令，输入正确口令才能加入。" } };
    }
    if (!player) {
        let seatIndex = getFreeSeat(roomState, id);
        if (seatIndex < 0 && getRoomBots(roomState).length) {
            removeRoomBot(roomState, "AI 陪玩让出炮台");
            seatIndex = getFreeSeat(roomState, id);
        }
        const asSpectator = seatIndex < 0;
        if (asSpectator && getSpectatorCount(roomState, now) >= MAX_SPECTATORS) {
            return { status: 409, body: { ok: false, message: "观战人数已满，请稍后再进。" } };
        }
        player = {
            id,
            userId: null,
            username: null,
            name: normalizeName(payload.name),
            skinId: "classic",
            skin: getSelectedSkin(null),
            seatIndex: asSpectator ? -1 : seatIndex,
            role: asSpectator ? "spectator" : "player",
            coins: config.initialCoins,
            score: 0,
            shots: 0,
            hits: 0,
            spent: 0,
            earned: 0,
            cannonLevel: config.initialCannonLevel,
            rotate: asSpectator ? 0 : defaultSeatRotate(seatIndex),
            message: asSpectator ? "房间炮台已满，正在观战" : (roomState.room.phase === "playing" ? "已进入同房" : "等待新一局"),
            joinedAt: now,
            lastSeen: now,
            disconnectedAt: null,
            recoilUntil: 0
        };
        roomState.players.set(id, player);
    } else {
        if (!auth) {
            player.name = normalizeName(payload.name || player.name);
        }
        player.lastSeen = now;
        player.disconnectedAt = null;
        if (player.seatIndex < 0 || isSeatTaken(roomState, player.seatIndex, id)) {
            const seatIndex = getFreeSeat(roomState, id);
            if (seatIndex >= 0) {
                assignSeat(player, seatIndex, player.seatIndex < 0 ? "已获得炮台" : "已重新分配炮台");
            } else if (player.seatIndex >= 0) {
                assignSpectator(player, "原座位被占用，正在观战");
            } else {
                assignSpectator(player, "房间炮台已满，正在观战");
            }
        }
    }
    if (forceGuest && player.userId) {
        persistPlayerCoins(player);
        player.userId = null;
        player.username = null;
        player.name = normalizeName(payload.name || "玩家");
        player.skinId = "classic";
        player.skin = getSelectedSkin(null);
        player.coins = config.initialCoins;
        player.message = player.seatIndex >= 0 ? "已切换游客模式" : "已切换游客模式，正在观战";
    } else if (auth) {
        applyAccountToPlayer(player, auth);
        player.message = player.seatIndex >= 0
            ? (roomState.room.phase === "playing" ? "账号已登录" : "等待新一局")
            : "账号已登录，正在观战";
    }
    roomState.lastActiveAt = now;
    promoteWaitingSpectators(roomState);
    ensureRoomHost(roomState);
    return { status: 200, body: { ok: true, roomId: roomState.id, playerId: id, state: makeSnapshot(roomState, id) } };
}

function touchPlayer(roomState, playerId) {
    const player = roomState.players.get(String(playerId || ""));
    if (player) {
        player.lastSeen = Date.now();
        player.disconnectedAt = null;
        if (player.seatIndex < 0) {
            promoteWaitingSpectators(roomState);
        }
    }
    return player;
}

function handleAction(payload) {
    const roomState = getRoomState(payload.roomId || DEFAULT_ROOM_ID);
    if (!roomState) {
        return { status: 404, body: { ok: false, message: "房间不存在，请回大厅重新进入。" } };
    }
    const player = touchPlayer(roomState, payload.playerId);
    if (!player) {
        return { status: 404, body: { ok: false, message: "玩家不在房间内，请刷新重进。" } };
    }
    if (player.seatIndex < 0) {
        player.message = "你正在观战，等炮台空出后才能开炮";
        return { status: 200, body: { ok: false, message: player.message, state: makeSnapshot(roomState, player.id) } };
    }
    const config = getRoomConfig(roomState);
    if (payload.type === "chooseRogueBuff") {
        const result = applyRogueBuffChoice(roomState, player, payload);
        roomState.lastActiveAt = Date.now();
        return { status: 200, body: { ok: result.ok, message: result.message, state: makeSnapshot(roomState, player.id) } };
    }
    if (payload.type === "startRound") {
        const denied = requireRoomHost(roomState, player);
        if (denied) {
            return denied;
        }
        startRound(roomState);
        return { status: 200, body: { ok: true, state: makeSnapshot(roomState, player.id) } };
    }
    if (payload.type === "finishRound") {
        const denied = requireRoomHost(roomState, player);
        if (denied) {
            return denied;
        }
        finishRound(roomState, "手动结算");
        return { status: 200, body: { ok: true, state: makeSnapshot(roomState, player.id) } };
    }
    if (payload.type === "addBot") {
        const denied = requireRoomHost(roomState, player);
        if (denied) {
            return denied;
        }
        const result = addBotToRoom(roomState);
        player.message = result.message;
        return { status: 200, body: { ok: result.ok, message: result.message, state: makeSnapshot(roomState, player.id) } };
    }
    if (payload.type === "removeBot") {
        const denied = requireRoomHost(roomState, player);
        if (denied) {
            return denied;
        }
        const bot = removeRoomBot(roomState);
        const message = bot ? (bot.name + " 已移除") : "当前没有人机可移除";
        player.message = message;
        return { status: 200, body: { ok: !!bot, message, state: makeSnapshot(roomState, player.id) } };
    }
    if (payload.type === "setRoomPassword") {
        return updateRoomPassword(roomState, player, payload.password);
    }
    if (payload.type === "aim") {
        player.rotate = clampNumber(payload.rotate, -360, 360, player.rotate);
        return { status: 200, body: { ok: true, state: makeSnapshot(roomState, player.id) } };
    }
    if (payload.type === "level") {
        player.cannonLevel = clampLevel(payload.level, config);
        player.message = "炮台 " + player.cannonLevel + " 级";
        return { status: 200, body: { ok: true, state: makeSnapshot(roomState, player.id) } };
    }
    if (payload.type === "shoot") {
        if (roomState.room.phase !== "playing") {
            player.message = "本局已结算，点新一局继续";
            return { status: 200, body: { ok: false, message: player.message, state: makeSnapshot(roomState, player.id) } };
        }
        const result = firePlayerBullet(roomState, player, payload.level || player.cannonLevel, payload.rotate, {
            messagePrefix: "开炮",
            note: "开炮扣费"
        });
        if (!result.ok) {
            player.message = result.message || "开炮失败";
            return { status: 200, body: { ok: false, message: player.message, state: makeSnapshot(roomState, player.id) } };
        }
        return { status: 200, body: { ok: true, state: makeSnapshot(roomState, player.id) } };
    }
    return { status: 400, body: { ok: false, message: "未知动作。" } };
}

function chooseFishType(types) {
    return types[rnd(0, types.length)];
}

function isBossFish(fish) {
    return !!fish && fish.rarity === "boss";
}

function isRogueEventFish(fish) {
    const rarity = String(fish && fish.rarity || "");
    return rarity === "rogue_elite" || rarity === "rogue_chest";
}

function getBossFishCount(roomState) {
    return roomState.fish.filter(isBossFish).length;
}

function getRogueEventFishCount(roomState) {
    return roomState.fish.filter(isRogueEventFish).length;
}

function getSpawnY(size) {
    const half = Math.min(HEIGHT / 2 - 30, Math.max(20, (size.h || 60) / 2));
    const min = Math.ceil(half + 20);
    const max = Math.floor(HEIGHT - half - 20);
    if (max <= min) {
        return Math.round(HEIGHT / 2);
    }
    return rnd(min, max);
}

function scheduleNextBossSpawn(roomState, now = Date.now(), config = getRoomConfig(roomState)) {
    roomState.bossNextSpawnAt = now + config.bossSpawnIntervalMs;
}

function scheduleNextTimedTide(roomState, now = Date.now(), config = getRoomConfig(roomState)) {
    if (!roomState) {
        return;
    }
    if (!config.timedTideEnabled || config.timedTideFishCount <= 0 || config.timedTideChance <= 0) {
        roomState.timedTideNextAt = 0;
        roomState.timedTideWarningFor = 0;
        roomState.timedTideSourceEdge = Math.random() < 0.5 ? "left" : "right";
        roomState.timedTideWillSpawn = false;
        return;
    }
    const warningMs = Math.max(500, Math.round(Number(config.timedTideWarningMs) || 1400));
    const intervalMs = Math.max(warningMs + 800, Math.round(Number(config.timedTideIntervalMs) || 45000));
    roomState.timedTideNextAt = now + intervalMs;
    roomState.timedTideWarningFor = 0;
    roomState.timedTideSourceEdge = Math.random() < 0.5 ? "left" : "right";
    roomState.timedTideWillSpawn = Math.random() <= config.timedTideChance;
}

function scheduleNextRogueEvent(roomState, now = Date.now(), config = getRoomConfig(roomState)) {
    if (!roomState) {
        return;
    }
    if (!config.rogueEventEnabled || config.rogueEventChance <= 0 || config.rogueEventHp <= 0) {
        roomState.rogueEventNextAt = 0;
        roomState.rogueEventWarningFor = 0;
        roomState.rogueEventWillSpawn = false;
        return;
    }
    const intervalMs = Math.max(8000, Math.round(Number(config.rogueEventIntervalMs) || 35000));
    roomState.rogueEventNextAt = now + intervalMs;
    roomState.rogueEventWarningFor = 0;
    roomState.rogueEventWillSpawn = Math.random() <= config.rogueEventChance;
}

function spawnRogueEliteFish(roomState, now = Date.now()) {
    const config = getRoomConfig(roomState);
    if (!config.rogueEventEnabled || roomState.fish.length >= MAX_FISH || getRogueEventFishCount(roomState) > 0) {
        return null;
    }
    const pool = [10, 9, 7, 8, 6];
    const type = pool[roomState.rogueEventCount % pool.length];
    const size = FISH_SIZE[type];
    if (!size) {
        return null;
    }
    const fromRight = Math.random() < 0.5;
    const edgeOffset = Math.max(70, Math.round(((size.w || 90) / 2) + 42));
    const x = fromRight ? WIDTH - edgeOffset : edgeOffset;
    const y = getSpawnY(size);
    const targetX = WIDTH / 2 + rnd(-90, 91);
    const targetY = Math.max(68, Math.min(HEIGHT - 68, HEIGHT / 2 + rnd(-150, 151)));
    const rotate = Math.round(Math.atan2(targetY - y, targetX - x) * 180 / Math.PI);
    const hp = Math.max(1, Math.round(Number(config.rogueEventHp) || 4));
    const rewardMultiplier = Math.max(0, Number(config.rogueEventRewardMultiplier) || 1.35);
    const score = Math.max(1, Math.round(size.score * config.fishScoreMultiplier * rewardMultiplier));
    const fish = {
        id: makeId("rogue_fish"),
        type,
        rarity: "rogue_elite",
        eliteName: "\u5f3a\u5316\u5b9d\u7bb1\u9c7c",
        eventName: "\u5f3a\u5316\u5b9d\u7bb1",
        x,
        y,
        rotate,
        score,
        hp,
        maxHp: hp,
        collR: size.collR * config.hitRadiusMultiplier * 1.12,
        speed: Math.max(0.5, getFishTravelSpeed(config, 0.78)),
        createdAt: now,
        damageFlashUntil: 0,
        rewardMultiplier,
        eventExpiresAt: now + Math.max(12000, Math.min(45000, Math.round((Number(config.rogueEventIntervalMs) || 35000) * 0.85)))
    };
    roomState.fish.push(fish);
    roomState.rogueEventCount += 1;
    roomState.events.push({
        id: makeId("rogue_elite_spawn"),
        type: "rogue_elite_spawn",
        at: now,
        x: WIDTH / 2,
        y: 92,
        fishType: type,
        eventName: fish.eventName,
        eliteName: fish.eliteName,
        hp,
        maxHp: hp,
        reward: getFishReward(score, config),
        message: "\u5f3a\u5316\u5b9d\u7bb1\u9c7c\u51fa\u73b0"
    });
    return fish;
}

function spawnFishTideGroup(roomState, options = {}) {
    const now = options.now || Date.now();
    const config = getRoomConfig(roomState);
    const requestedCount = Math.max(0, Math.round(Number(options.count) || 0));
    const limit = Math.max(0, Math.min(requestedCount, MAX_FISH - roomState.fish.length));
    if (!limit) {
        return [];
    }
    const sourceEdge = options.sourceEdge === "right" ? "right" : "left";
    const fromRight = sourceEdge === "right";
    const speedMultiplier = Number(options.speedMultiplier) || 1.35;
    const scoreMultiplier = Number(options.scoreMultiplier) || 1;
    const centerY = Number(options.centerY);
    const useCenterY = isFinite(centerY);
    const seedOffset = Math.max(0, Math.round(Number(options.seedOffset) || 0));
    const spawned = [];
    for (let i = 0; i < limit; i += 1) {
        const type = NORMAL_FISH_TYPES[(seedOffset + i) % NORMAL_FISH_TYPES.length];
        const size = FISH_SIZE[type];
        const edgeOffset = Math.max(54, Math.round(((size && size.w) || 70) / 2 + 34));
        const laneY = 55 + ((HEIGHT - 110) * (i + 1) / (limit + 1));
        const y = useCenterY
            ? Math.max(55, Math.min(HEIGHT - 55, centerY + rnd(-140, 141)))
            : Math.max(55, Math.min(HEIGHT - 55, laneY + rnd(-26, 27)));
        const x = fromRight ? WIDTH + edgeOffset : -edgeOffset;
        const targetX = WIDTH / 2 + rnd(-110, 111);
        const targetY = Math.max(60, Math.min(HEIGHT - 60, y + rnd(-90, 91)));
        const rotate = Math.round(Math.atan2(targetY - y, targetX - x) * 180 / Math.PI);
        const score = Math.round(size.score * config.fishScoreMultiplier * scoreMultiplier);
        const fish = {
            id: makeId("fish"),
            type,
            rarity: options.rarity || "tide",
            x,
            y,
            rotate,
            score,
            collR: size.collR * config.hitRadiusMultiplier,
            speed: getFishTravelSpeed(config, speedMultiplier),
            createdAt: now
        };
        roomState.fish.push(fish);
        spawned.push({ type, x, y, score });
    }
    return spawned;
}

function spawnBossFish(roomState) {
    const now = Date.now();
    const config = getRoomConfig(roomState);
    if (!config.bossEnabled || now < (roomState.bossNextSpawnAt || 0) || getBossFishCount(roomState) >= MAX_BOSS_FISH) {
        return;
    }
    if (!getActivePlayers(roomState, now).length) {
        scheduleNextBossSpawn(roomState, now, config);
        return;
    }
    const firstBoss = !roomState.bossSpawnCount;
    if (!firstBoss && Math.random() > config.bossSpawnChance) {
        scheduleNextBossSpawn(roomState, now, config);
        return;
    }
    const type = BOSS_FISH_TYPES[roomState.bossSpawnCount % BOSS_FISH_TYPES.length];
    const size = FISH_SIZE[type];
    const fromRight = Math.random() < 0.5;
    const hp = Math.max(1, Math.round((size.hp || 12) * config.bossHpMultiplier));
    const score = Math.round(size.score * config.fishScoreMultiplier * config.bossRewardMultiplier);
    const rotate = fromRight ? rnd(105, 255) : rnd(-75, 75);
    const entryOffset = Math.max(140, Math.round((size.w || 180) * 0.65));
    roomState.fish.push({
        id: makeId("boss"),
        type,
        rarity: "boss",
        bossName: size.bossName || "Boss",
        x: fromRight ? WIDTH - entryOffset : entryOffset,
        y: getSpawnY(size),
        rotate,
        score,
        hp,
        maxHp: hp,
        collR: size.collR * config.hitRadiusMultiplier,
        speed: getFishTravelSpeed(config, size.speed || 0.4),
        baseSpeed: getFishTravelSpeed(config, size.speed || 0.4),
        createdAt: now,
        damageFlashUntil: 0,
        damageBy: {},
        nextSkillAt: now + config.bossSkillIntervalMs,
        skillCount: 0,
        activeSkill: null,
        skillEffectUntil: 0,
        surgeUntil: 0,
        phase: 1,
        phaseEffectUntil: 0,
        skillWarningFor: 0
    });
    roomState.bossSpawnCount += 1;
    scheduleNextBossSpawn(roomState, now, config);
    roomState.events.push({
        id: makeId("boss_spawn"),
        type: "boss_spawn",
        at: now,
        x: WIDTH / 2,
        y: 86,
        fishType: type,
        bossName: size.bossName || "Boss",
        message: (size.bossName || "Boss") + " \u51fa\u73b0"
    });
}

function spawnFish(roomState) {
    const config = getRoomConfig(roomState);
    spawnBossFish(roomState);
    if (roomState.fish.length >= MAX_FISH || Math.random() >= config.fishSpawnChance) {
        return;
    }
    const type = chooseFishType(NORMAL_FISH_TYPES);
    const size = FISH_SIZE[type];
    const fromRight = Math.random() < 0.5;
    const score = Math.round(size.score * config.fishScoreMultiplier);
    const rotate = fromRight ? rnd(91, 269) : rnd(-89, 89);
    roomState.fish.push({
        id: makeId("fish"),
        type,
        x: fromRight ? WIDTH + 50 : -50,
        y: getSpawnY(size),
        rotate,
        score,
        collR: size.collR * config.hitRadiusMultiplier,
        speed: getFishTravelSpeed(config, 1),
        createdAt: Date.now()
    });
}

function getBotAimRotate(player, target) {
    const seat = getPlayerSeatPoint(player);
    const cx = target.x - seat.x;
    const cy = seat.y - target.y;
    return 90 - Math.atan2(cy, cx) * 180 / Math.PI;
}

function getBotTargetScore(fish) {
    if (!fish) {
        return -Infinity;
    }
    const rarity = String(fish.rarity || "normal");
    const hp = fish.hp == null ? 1 : Math.max(1, Number(fish.hp) || 1);
    let score = Math.max(0, Number(fish.score) || 0);
    if (rarity === "rogue_elite" || rarity === "rogue_chest") {
        score += 8000;
    } else if (rarity === "boss") {
        score += 5000;
    } else if (rarity.indexOf("tide") >= 0) {
        score += 700;
    }
    return score - hp * 8;
}

function chooseBotTarget(roomState) {
    return roomState.fish
        .filter((fish) => fish.x > -120 && fish.x < WIDTH + 120 && fish.y > -120 && fish.y < HEIGHT + 120)
        .sort((a, b) => getBotTargetScore(b) - getBotTargetScore(a))[0] || null;
}

function chooseBotRogueBuff(roomState, player, now) {
    ensurePlayerRogueState(player);
    cleanupExpiredRogueChoice(player, now);
    const choice = player.roguePendingChoice;
    if (!choice || now < (player.botNextBuffAt || 0)) {
        return;
    }
    const options = choice.options || [];
    if (!options.length) {
        player.roguePendingChoice = null;
        return;
    }
    const preferred = options.find((item) => item.id === "rapid_shells")
        || options.find((item) => item.id === "wide_net")
        || options.find((item) => item.id === "golden_net")
        || options[0];
    applyRogueBuffChoice(roomState, player, { choiceId: choice.id, buffId: preferred.id });
    player.botNextBuffAt = now + rnd(1200, 2400);
}

function updateBots(roomState) {
    if (roomState.room.phase !== "playing") {
        return;
    }
    const now = Date.now();
    const config = getRoomConfig(roomState);
    for (const player of roomState.players.values()) {
        if (!isBotPlayer(player) || player.seatIndex < 0) {
            continue;
        }
        player.lastSeen = now;
        player.disconnectedAt = null;
        chooseBotRogueBuff(roomState, player, now);
        if (now < (player.botNextShotAt || 0)) {
            continue;
        }
        const target = chooseBotTarget(roomState);
        const interval = getBotShotIntervalMs(config);
        if (!target) {
            player.botNextShotAt = now + Math.round(interval * 0.45);
            continue;
        }
        const level = clampLevel(config.botCannonLevel || player.cannonLevel || 1, config);
        const cost = getPlayerShotCost(level, config, player);
        if (player.coins < cost) {
            player.coins = Math.max(cost * 60, Math.round(Number(config.botInitialCoins) || 0));
        }
        const accuracy = getBotAccuracy(config);
        const jitter = 2 + (1 - accuracy) * 28;
        const rotate = getBotAimRotate(player, target) + (Math.random() * 2 - 1) * jitter;
        const result = firePlayerBullet(roomState, player, level, rotate, {
            at: now,
            messagePrefix: "AI 开炮",
            note: "AI 开炮扣费"
        });
        player.botNextShotAt = now + Math.round(interval * (0.72 + Math.random() * 0.56));
        if (!result.ok) {
            player.message = result.message || "AI 等待开炮";
        }
    }
}

function getBossDamageRanking(fish) {
    if (!fish || !fish.damageBy) {
        return [];
    }
    return Object.values(fish.damageBy)
        .map((entry) => ({
            playerId: entry.playerId,
            playerName: entry.playerName,
            damage: Math.max(0, Math.round(Number(entry.damage) || 0)),
            lastHitAt: Math.round(Number(entry.lastHitAt) || 0)
        }))
        .filter((entry) => entry.damage > 0)
        .sort((a, b) => b.damage - a.damage || a.lastHitAt - b.lastHitAt)
        .slice(0, 4);
}

function addBossDamage(fish, player, damage, at) {
    if (!fish || !player || damage <= 0) {
        return getBossDamageRanking(fish);
    }
    if (!fish.damageBy) {
        fish.damageBy = {};
    }
    const key = player.id;
    ensurePlayerRoundStats(player);
    player.bossDamage += Math.max(0, Math.round(damage));
    const previous = fish.damageBy[key] || {
        playerId: player.id,
        playerName: player.name,
        damage: 0,
        lastHitAt: at
    };
    previous.playerName = player.name;
    previous.damage = Math.max(0, Math.round(Number(previous.damage) || 0)) + Math.max(0, Math.round(damage));
    previous.lastHitAt = at;
    fish.damageBy[key] = previous;
    return getBossDamageRanking(fish);
}

function awardPlayerCoins(roomState, player, amount, type, note, at, extra = {}) {
    if (!player || amount <= 0) {
        return 0;
    }
    const value = Math.max(0, Math.round(amount));
    if (!value) {
        return 0;
    }
    player.coins += value;
    player.earned += value;
    persistPlayerCoins(player);
    recordWalletTransaction(Object.assign({
        userId: player.userId,
        type,
        amount: value,
        balanceAfter: player.coins,
        roomId: roomState.id,
        roomName: roomState.name,
        roundNo: roomState.room.roundNo,
        matchId: roomState.room.matchId,
        note,
        createdAt: at
    }, extra));
    return value;
}

function chooseBossDrop(bossReward) {
    const reward = Math.max(0, Math.round(bossReward));
    const roll = Math.random();
    if (roll < 0.12) {
        return { id: "abyss_cache", name: "深海宝箱", amount: Math.max(120, Math.round(reward * 0.45)) };
    }
    if (roll < 0.38) {
        return { id: "golden_pearl", name: "金珍珠", amount: Math.max(80, Math.round(reward * 0.3)) };
    }
    return { id: "tide_shard", name: "潮汐碎片", amount: Math.max(40, Math.round(reward * 0.18)) };
}

function spawnBossFishTide(roomState, boss, now) {
    const config = getRoomConfig(roomState);
    const sourceEdge = boss.x > WIDTH / 2 ? "right" : "left";
    const spawned = spawnFishTideGroup(roomState, {
        now,
        count: config.bossFishTideCount,
        sourceEdge,
        centerY: boss.y,
        rarity: "tide",
        speedMultiplier: 1.35,
        scoreMultiplier: 1,
        seedOffset: roomState.bossSpawnCount
    });
    if (!spawned.length) {
        return 0;
    }
    roomState.events.push({
        id: makeId("boss_tide"),
        type: "boss_fish_tide",
        at: now,
        x: boss.x,
        y: boss.y,
        fishType: boss.type,
        bossName: boss.bossName,
        count: spawned.length,
        tideDirection: sourceEdge,
        sourceEdge,
        message: (boss.bossName || "Boss") + " 召唤鱼潮"
    });
    return spawned.length;
}

function spawnTimedFishTide(roomState, now, sourceEdge) {
    const config = getRoomConfig(roomState);
    const edge = sourceEdge === "right" ? "right" : "left";
    const spawned = spawnFishTideGroup(roomState, {
        now,
        count: config.timedTideFishCount,
        sourceEdge: edge,
        rarity: "event_tide",
        speedMultiplier: 1.45,
        scoreMultiplier: 1.15,
        seedOffset: roomState.timedTideCount + roomState.bossSpawnCount
    });
    if (!spawned.length) {
        return 0;
    }
    roomState.timedTideCount = Math.max(0, Math.round(Number(roomState.timedTideCount) || 0)) + 1;
    roomState.events.push({
        id: makeId("timed_tide"),
        type: "timed_fish_tide",
        at: now,
        x: edge === "right" ? WIDTH - 18 : 18,
        y: HEIGHT / 2,
        count: spawned.length,
        tideDirection: edge,
        sourceEdge: edge,
        message: "限时鱼潮来袭"
    });
    return spawned.length;
}

function getBossPhase(boss) {
    if (!boss || !boss.maxHp) {
        return 1;
    }
    const hpPercent = Math.max(0, Math.min(1, Number(boss.hp) / Math.max(1, Number(boss.maxHp))));
    if (hpPercent <= 0.4) {
        return 3;
    }
    if (hpPercent <= 0.7) {
        return 2;
    }
    return 1;
}

function getBossCruiseSpeed(boss) {
    const baseSpeed = Number(boss && boss.baseSpeed) || Number(boss && boss.speed) || 0.6;
    const phase = Number(boss && boss.phase) || 1;
    if (phase >= 3) {
        return baseSpeed * 1.28;
    }
    if (phase >= 2) {
        return baseSpeed * 1.12;
    }
    return baseSpeed;
}

function updateBossPhase(roomState, boss, now) {
    if (!roomState || !boss || !isBossFish(boss) || boss.hp <= 0) {
        return false;
    }
    const nextPhase = getBossPhase(boss);
    const currentPhase = Number(boss.phase) || 1;
    if (nextPhase <= currentPhase) {
        return false;
    }
    boss.phase = nextPhase;
    boss.phaseEffectUntil = now + (nextPhase >= 3 ? 4200 : 3200);
    boss.skillEffectUntil = Math.max(boss.skillEffectUntil || 0, boss.phaseEffectUntil);
    boss.activeSkill = nextPhase >= 3 ? "rage" : "phase";
    boss.speed = Math.max(Number(boss.speed) || 0, getBossCruiseSpeed(boss));
    if (nextPhase >= 3) {
        boss.surgeUntil = Math.max(boss.surgeUntil || 0, now + 3600);
        boss.speed = Math.max(Number(boss.speed) || 0, getBossCruiseSpeed(boss) * 1.55);
        boss.rotate += rnd(-24, 25);
    }
    roomState.events.push({
        id: makeId("boss_phase"),
        type: "boss_phase",
        at: now,
        x: boss.x,
        y: boss.y,
        rotate: boss.rotate,
        fishType: boss.type,
        bossName: boss.bossName,
        phase: nextPhase,
        threshold: nextPhase >= 3 ? 40 : 70,
        message: (boss.bossName || "Boss") + (nextPhase >= 3 ? " 进入狂暴阶段" : " 进入怒潮阶段")
    });
    return true;
}

function warnBossSkill(roomState, boss, now, config) {
    if (!boss || !config.bossSkillEnabled || !boss.nextSkillAt) {
        return;
    }
    const warningWindow = 1200;
    if (now < boss.nextSkillAt - warningWindow || now >= boss.nextSkillAt) {
        return;
    }
    if (boss.skillWarningFor === boss.nextSkillAt) {
        return;
    }
    boss.skillWarningFor = boss.nextSkillAt;
    const useTide = boss.skillCount % 2 === 0 || config.bossFishTideCount <= 0;
    const tideDirection = boss.x > WIDTH / 2 ? "right" : "left";
    roomState.events.push({
        id: makeId("boss_warning"),
        type: "boss_warning",
        at: now,
        x: boss.x,
        y: boss.y,
        rotate: boss.rotate,
        fishType: boss.type,
        bossName: boss.bossName,
        phase: boss.phase || 1,
        skill: useTide ? "fish_tide" : "surge",
        tideDirection: useTide ? tideDirection : null,
        sourceEdge: useTide ? tideDirection : null,
        triggerAt: boss.nextSkillAt,
        warningMs: warningWindow,
        message: (boss.bossName || "Boss") + (useTide ? " 正在召唤鱼潮" : " 正在蓄力冲刺")
    });
}

function triggerBossSkill(roomState, boss, now) {
    const config = getRoomConfig(roomState);
    if (!boss || !config.bossSkillEnabled || Math.random() > config.bossSkillChance) {
        return false;
    }
    const useTide = boss.skillCount % 2 === 0 || config.bossFishTideCount <= 0;
    boss.skillCount += 1;
    boss.nextSkillAt = now + config.bossSkillIntervalMs;
    if (useTide && config.bossFishTideCount > 0) {
        const count = spawnBossFishTide(roomState, boss, now);
        boss.activeSkill = count ? "fish_tide" : null;
        boss.skillEffectUntil = count ? now + 2600 : 0;
        return count > 0;
    }
    boss.activeSkill = "surge";
    boss.skillEffectUntil = now + 5200;
    boss.surgeUntil = now + 5200;
    boss.speed = Math.max(boss.speed || 0, getBossCruiseSpeed(boss) * 2.1);
    boss.rotate += rnd(-34, 35);
    roomState.events.push({
        id: makeId("boss_skill"),
        type: "boss_skill",
        at: now,
        x: boss.x,
        y: boss.y,
        fishType: boss.type,
        bossName: boss.bossName,
        skill: "surge",
        message: (boss.bossName || "Boss") + " 激流冲刺"
    });
    return true;
}

function updateBossSkills(roomState) {
    const now = Date.now();
    const config = getRoomConfig(roomState);
    for (const fish of roomState.fish) {
        if (!isBossFish(fish)) {
            continue;
        }
        if (fish.surgeUntil && now > fish.surgeUntil) {
            fish.speed = getBossCruiseSpeed(fish);
            fish.surgeUntil = 0;
            fish.activeSkill = null;
        }
        if (fish.skillEffectUntil && now > fish.skillEffectUntil && fish.activeSkill !== "surge") {
            fish.skillEffectUntil = 0;
            fish.activeSkill = null;
        }
        if (!fish.nextSkillAt) {
            fish.nextSkillAt = now + config.bossSkillIntervalMs;
        }
        warnBossSkill(roomState, fish, now, config);
        if (now >= fish.nextSkillAt) {
            fish.nextSkillAt = now + config.bossSkillIntervalMs;
            fish.skillWarningFor = 0;
            triggerBossSkill(roomState, fish, now);
        }
    }
}

function updateTimedTide(roomState) {
    const now = Date.now();
    const config = getRoomConfig(roomState);
    if (!config.timedTideEnabled || config.timedTideFishCount <= 0 || config.timedTideChance <= 0) {
        roomState.timedTideNextAt = 0;
        roomState.timedTideWarningFor = 0;
        return;
    }
    if (!getActivePlayers(roomState, now).length) {
        if (!roomState.timedTideNextAt || now >= roomState.timedTideNextAt) {
            scheduleNextTimedTide(roomState, now, config);
        }
        return;
    }
    if (!roomState.timedTideNextAt) {
        scheduleNextTimedTide(roomState, now, config);
    }
    const nextAt = roomState.timedTideNextAt;
    const warningMs = Math.max(500, Math.round(Number(config.timedTideWarningMs) || 1400));
    const sourceEdge = roomState.timedTideSourceEdge === "right" ? "right" : "left";
    const willSpawn = roomState.timedTideWillSpawn !== false;
    if (willSpawn && now >= nextAt - warningMs && now < nextAt && roomState.timedTideWarningFor !== nextAt) {
        roomState.timedTideWarningFor = nextAt;
        roomState.events.push({
            id: makeId("timed_tide_warning"),
            type: "timed_tide_warning",
            at: now,
            x: sourceEdge === "right" ? WIDTH - 18 : 18,
            y: HEIGHT / 2,
            tideDirection: sourceEdge,
            sourceEdge,
            count: config.timedTideFishCount,
            triggerAt: nextAt,
            warningMs,
            message: "限时鱼潮即将来袭"
        });
    }
    if (now >= nextAt) {
        if (willSpawn) {
            spawnTimedFishTide(roomState, now, sourceEdge);
        }
        scheduleNextTimedTide(roomState, now, config);
    }
}

function updateRogueEvent(roomState) {
    const now = Date.now();
    const config = getRoomConfig(roomState);
    if (!config.rogueEventEnabled || config.rogueEventChance <= 0 || config.rogueEventHp <= 0) {
        roomState.rogueEventNextAt = 0;
        roomState.rogueEventWarningFor = 0;
        roomState.rogueEventWillSpawn = false;
        return;
    }
    if (!getActivePlayers(roomState, now).length) {
        if (!roomState.rogueEventNextAt || now >= roomState.rogueEventNextAt) {
            scheduleNextRogueEvent(roomState, now, config);
        }
        return;
    }
    if (!roomState.rogueEventNextAt) {
        scheduleNextRogueEvent(roomState, now, config);
    }
    const nextAt = roomState.rogueEventNextAt;
    const intervalMs = Math.max(8000, Math.round(Number(config.rogueEventIntervalMs) || 35000));
    const warningMs = Math.max(900, Math.min(2200, Math.round(intervalMs * 0.08)));
    const willSpawn = roomState.rogueEventWillSpawn !== false;
    const hasActiveTarget = getRogueEventFishCount(roomState) > 0;
    if (willSpawn && !hasActiveTarget && now >= nextAt - warningMs && now < nextAt && roomState.rogueEventWarningFor !== nextAt) {
        roomState.rogueEventWarningFor = nextAt;
        roomState.events.push({
            id: makeId("rogue_event_warning"),
            type: "rogue_event_warning",
            at: now,
            x: WIDTH / 2,
            y: 92,
            triggerAt: nextAt,
            warningMs,
            message: "\u5f3a\u5316\u5b9d\u7bb1\u5373\u5c06\u51fa\u73b0"
        });
    }
    if (now >= nextAt) {
        if (willSpawn && !hasActiveTarget) {
            spawnRogueEliteFish(roomState, now);
        }
        scheduleNextRogueEvent(roomState, now, config);
    }
}

function updateFish(roomState) {
    const now = Date.now();
    for (let i = roomState.fish.length - 1; i >= 0; i -= 1) {
        const fish = roomState.fish[i];
        if (isRogueEventFish(fish) && fish.eventExpiresAt && now > fish.eventExpiresAt) {
            roomState.fish.splice(i, 1);
            continue;
        }
        if (isBossFish(fish) && fish.surgeUntil && now > fish.surgeUntil) {
            fish.speed = getBossCruiseSpeed(fish);
            fish.surgeUntil = 0;
            fish.activeSkill = null;
        }
        if (isBossFish(fish) && fish.skillEffectUntil && now > fish.skillEffectUntil && fish.activeSkill !== "surge") {
            fish.skillEffectUntil = 0;
            fish.activeSkill = null;
        }
        fish.x += Math.cos(fish.rotate * Math.PI / 180) * fish.speed;
        fish.y += Math.sin(fish.rotate * Math.PI / 180) * fish.speed;
        const size = FISH_SIZE[fish.type] || { w: 80, h: 80 };
        const margin = Math.max(80, Math.max(size.w || 80, size.h || 80) + 80);
        if (fish.x < -margin || fish.x > WIDTH + margin || fish.y < -margin || fish.y > HEIGHT + margin) {
            roomState.fish.splice(i, 1);
        }
    }
}

function updateBullets(roomState) {
    for (let i = roomState.bullets.length - 1; i >= 0; i -= 1) {
        const bullet = roomState.bullets[i];
        bullet.x += Math.sin(bullet.rotate * Math.PI / 180) * bullet.speed;
        bullet.y -= Math.cos(bullet.rotate * Math.PI / 180) * bullet.speed;
        if (bullet.x < -50 || bullet.x > WIDTH + 50 || bullet.y < -50 || bullet.y > HEIGHT + 50) {
            roomState.bullets.splice(i, 1);
        }
    }
}

function getBulletDamage(bullet) {
    return Math.max(1, Math.round(Number(bullet && bullet.type) || 1));
}

function detectHits(roomState) {
    const config = getRoomConfig(roomState);
    for (let bulletIndex = roomState.bullets.length - 1; bulletIndex >= 0; bulletIndex -= 1) {
        const bullet = roomState.bullets[bulletIndex];
        for (let fishIndex = roomState.fish.length - 1; fishIndex >= 0; fishIndex -= 1) {
            const fish = roomState.fish[fishIndex];
            const player = roomState.players.get(bullet.ownerId);
            const dx = fish.x - bullet.x;
            const dy = fish.y - bullet.y;
            if (Math.sqrt(dx * dx + dy * dy) <= fish.collR * getPlayerHitRadiusMultiplier(player)) {
                const hitAt = Date.now();
                const boss = isBossFish(fish);
                const rogueEventFish = isRogueEventFish(fish);
                const damage = boss ? getPlayerBulletDamage(bullet, player) : (rogueEventFish ? getBulletDamage(bullet) : 0);
                let dealtDamage = damage;
                let damageRanking = [];
                if (boss) {
                    const hpBefore = Math.max(0, Math.round(Number(fish.hp) || 0));
                    dealtDamage = Math.min(hpBefore, damage);
                    fish.hp = Math.max(0, hpBefore - damage);
                    fish.damageFlashUntil = hitAt + 260;
                    damageRanking = addBossDamage(fish, player, dealtDamage, hitAt);
                    recordPlayerTaskProgress(roomState, player, "boss_damage", dealtDamage, {
                        at: hitAt,
                        x: fish.x,
                        y: fish.y
                    });
                    updateBossPhase(roomState, fish, hitAt);
                    if (player) {
                        player.message = "\u51fb\u4e2dBoss -" + dealtDamage;
                    }
                    if (fish.hp > 0) {
                        if (hitAt - (Number(fish.lastHitEventAt) || 0) < HIT_EVENT_THROTTLE_MS) {
                            roomState.bullets.splice(bulletIndex, 1);
                            break;
                        }
                        fish.lastHitEventAt = hitAt;
                        roomState.events.push({
                            id: makeId("boss_hit"),
                            type: "boss_hit",
                            at: hitAt,
                            x: fish.x,
                            y: fish.y,
                            rotate: fish.rotate,
                            fishType: fish.type,
                            bossName: fish.bossName,
                            damage: dealtDamage,
                            hp: fish.hp,
                            maxHp: fish.maxHp,
                            damageRanking,
                            playerId: bullet.ownerId,
                            playerName: player ? player.name : "玩家"
                        });
                        Object.assign(roomState.events[roomState.events.length - 1], makePlayerSkinEventFields(player));
                        roomState.bullets.splice(bulletIndex, 1);
                        break;
                    }
                }
                if (rogueEventFish) {
                    const hpBefore = Math.max(0, Math.round(Number(fish.hp) || 0));
                    dealtDamage = Math.min(hpBefore, damage);
                    fish.hp = Math.max(0, hpBefore - damage);
                    fish.damageFlashUntil = hitAt + 260;
                    if (player) {
                        player.message = "\u547d\u4e2d\u5b9d\u7bb1 -" + dealtDamage;
                    }
                    if (fish.hp > 0) {
                        if (hitAt - (Number(fish.lastHitEventAt) || 0) < HIT_EVENT_THROTTLE_MS) {
                            roomState.bullets.splice(bulletIndex, 1);
                            break;
                        }
                        fish.lastHitEventAt = hitAt;
                        roomState.events.push({
                            id: makeId("rogue_elite_hit"),
                            type: "rogue_elite_hit",
                            at: hitAt,
                            x: fish.x,
                            y: fish.y,
                            rotate: fish.rotate,
                            fishType: fish.type,
                            eventName: fish.eventName || "\u5f3a\u5316\u5b9d\u7bb1",
                            eliteName: fish.eliteName || "\u5f3a\u5316\u5b9d\u7bb1\u9c7c",
                            damage: dealtDamage,
                            hp: fish.hp,
                            maxHp: fish.maxHp,
                            playerId: bullet.ownerId,
                            playerName: player ? player.name : "\u73a9\u5bb6"
                        });
                        Object.assign(roomState.events[roomState.events.length - 1], makePlayerSkinEventFields(player));
                        roomState.bullets.splice(bulletIndex, 1);
                        break;
                    }
                }
                const reward = getPlayerFishReward(fish, config, player);
                if (player) {
                    player.coins += reward;
                    player.score += fish.score;
                    player.earned += reward;
                    player.hits += 1;
                    player.message = boss ? ("\u51fb\u6740Boss +" + reward) : (rogueEventFish ? ("\u51fb\u7834\u5b9d\u7bb1 +" + reward) : ("捕获 +" + reward));
                    persistPlayerCoins(player);
                    recordWalletTransaction({
                        userId: player.userId,
                        type: "fish_reward",
                        amount: reward,
                        balanceAfter: player.coins,
                        roomId: roomState.id,
                        roomName: roomState.name,
                        roundNo: roomState.room.roundNo,
                        matchId: roomState.room.matchId,
                        fishType: fish.type,
                        fishScore: fish.score,
                        cannonLevel: bullet.type,
                        note: boss ? "\u51fb\u6740Boss\u5956\u52b1" : (rogueEventFish ? "\u5f3a\u5316\u5b9d\u7bb1\u9c7c\u5956\u52b1" : "捕鱼奖励"),
                        createdAt: hitAt
                    });
                    recordHitDetail(roomState, player, bullet, fish, reward, hitAt);
                    recordPlayerTaskProgress(roomState, player, "fish_catch", 1, {
                        at: hitAt,
                        x: fish.x,
                        y: fish.y
                    });
                    if (String(fish.rarity || "").indexOf("tide") >= 0) {
                        recordPlayerTaskProgress(roomState, player, "tide_hit", 1, {
                            at: hitAt,
                            x: fish.x,
                            y: fish.y
                        });
                    }
                    updatePlayerTaskCombo(roomState, player, hitAt, {
                        at: hitAt,
                        x: fish.x,
                        y: fish.y
                    });
                    if (boss) {
                        ensurePlayerRoundStats(player);
                        player.bossKills += 1;
                    }
                    if (rogueEventFish) {
                        ensurePlayerRogueState(player);
                        player.rogueChestCount += 1;
                        offerRogueChoice(roomState, player, "event_chest", { at: hitAt, x: fish.x, y: fish.y });
                    }
                    addRogueXp(roomState, player, fish, hitAt);
                    if (!rogueEventFish) {
                        maybeDropRogueChest(roomState, player, fish, reward, hitAt);
                    }
                }
                let mvp = null;
                let mvpBonus = 0;
                let drop = null;
                let dropBonus = 0;
                if (boss) {
                    damageRanking = damageRanking.length ? damageRanking : getBossDamageRanking(fish);
                    mvp = damageRanking[0] || null;
                    if (mvp) {
                        const mvpPlayer = roomState.players.get(mvp.playerId);
                        ensurePlayerRoundStats(mvpPlayer);
                        if (mvpPlayer) {
                            mvpPlayer.bossMvpCount += 1;
                        }
                        mvpBonus = awardPlayerCoins(
                            roomState,
                            mvpPlayer,
                            Math.round(reward * config.bossMvpBonusMultiplier),
                            "boss_mvp",
                            "Boss伤害MVP奖励",
                            hitAt,
                            { fishType: fish.type, fishScore: fish.score, cannonLevel: bullet.type }
                        );
                        if (mvpPlayer && mvpBonus > 0) {
                            mvpPlayer.bossMvpReward += mvpBonus;
                            mvpPlayer.message = "Boss MVP +" + mvpBonus;
                        }
                    }
                    if (player && Math.random() < config.bossRareDropChance) {
                        drop = chooseBossDrop(reward);
                        dropBonus = awardPlayerCoins(
                            roomState,
                            player,
                            drop.amount,
                            "boss_drop",
                            "Boss稀有掉落：" + drop.name,
                            hitAt,
                            { fishType: fish.type, fishScore: fish.score, cannonLevel: bullet.type }
                        );
                        if (dropBonus > 0) {
                            ensurePlayerRoundStats(player);
                            player.bossDropCount += 1;
                            player.bossDropReward += dropBonus;
                        }
                    }
                    if (mvpBonus > 0) {
                        roomState.events.push({
                            id: makeId("boss_mvp"),
                            type: "boss_mvp",
                            at: hitAt,
                            x: fish.x,
                            y: fish.y - 34,
                            fishType: fish.type,
                            bossName: fish.bossName,
                            playerId: mvp.playerId,
                            playerName: mvp.playerName,
                            damage: mvp.damage,
                            reward: mvpBonus,
                            message: "MVP " + mvp.playerName + " +" + mvpBonus
                        });
                        Object.assign(roomState.events[roomState.events.length - 1], makePlayerSkinEventFields(roomState.players.get(mvp.playerId)));
                    }
                    if (dropBonus > 0 && drop) {
                        roomState.events.push({
                            id: makeId("boss_drop"),
                            type: "boss_drop",
                            at: hitAt,
                            x: fish.x,
                            y: fish.y + 34,
                            fishType: fish.type,
                            bossName: fish.bossName,
                            playerId: bullet.ownerId,
                            playerName: player ? player.name : "玩家",
                            dropId: drop.id,
                            dropName: drop.name,
                            reward: dropBonus,
                            message: drop.name + " +" + dropBonus
                        });
                        Object.assign(roomState.events[roomState.events.length - 1], makePlayerSkinEventFields(player));
                    }
                }
                roomState.events.push({
                    id: makeId(boss ? "boss_kill" : (rogueEventFish ? "rogue_elite_kill" : "hit")),
                    type: boss ? "boss_kill" : (rogueEventFish ? "rogue_elite_kill" : "hit"),
                    at: hitAt,
                    x: fish.x,
                    y: fish.y,
                    rotate: fish.rotate,
                    fishType: fish.type,
                    bossName: fish.bossName || null,
                    eventName: fish.eventName || null,
                    eliteName: fish.eliteName || null,
                    score: fish.score,
                    reward,
                    damage: dealtDamage,
                    hp: 0,
                    maxHp: fish.maxHp || null,
                    damageRanking: boss ? damageRanking : null,
                    mvp: mvp ? {
                        playerId: mvp.playerId,
                        playerName: mvp.playerName,
                        damage: mvp.damage,
                        reward: mvpBonus
                    } : null,
                    drop: dropBonus > 0 && drop ? {
                        id: drop.id,
                        name: drop.name,
                        reward: dropBonus
                    } : null,
                    playerId: bullet.ownerId,
                    playerName: player ? player.name : "玩家",
                    message: rogueEventFish ? ((player ? player.name : "玩家") + " \u51fb\u7834\u5f3a\u5316\u5b9d\u7bb1") : null
                });
                Object.assign(roomState.events[roomState.events.length - 1], makePlayerSkinEventFields(player));
                roomState.fish.splice(fishIndex, 1);
                roomState.bullets.splice(bulletIndex, 1);
                break;
            }
        }
    }
    cleanupEvents(roomState);
}

function tickRoom(roomState) {
    roomState.tick += 1;
    cleanupPlayers(roomState);
    updateRoomClock(roomState);
    if (roomState.room.phase === "playing") {
        updateTimedTide(roomState);
        updateRogueEvent(roomState);
        spawnFish(roomState);
        updateBossSkills(roomState);
        updateFish(roomState);
        updateBots(roomState);
        updateBullets(roomState);
        detectHits(roomState);
    } else {
        cleanupEvents(roomState);
    }
}

function makeSnapshot(roomState, currentPlayerId) {
    const now = Date.now();
    const config = getRoomConfig(roomState);
    ensureRoomHost(roomState);
    const currentPlayer = currentPlayerId ? roomState.players.get(String(currentPlayerId)) : null;
    const snapshotPlayers = getSnapshotPlayers(roomState, now);
    const players = snapshotPlayers
        .map((player) => {
            const seat = SEATS[player.seatIndex] || { x: 0, y: 0, labelX: 0, labelY: 0, color: "#ffffff", name: "旁观" };
            const online = isPlayerOnline(player, now);
            const isSpectator = player.seatIndex < 0;
            ensurePlayerRoundStats(player);
            return {
                id: player.id,
                userId: player.userId || null,
                username: player.username || null,
                name: player.name,
                skinId: player.skinId || "classic",
                skin: player.skin || getSelectedSkin(null),
                seatIndex: player.seatIndex,
                seatName: seat.name,
                x: seat.x,
                y: seat.y,
                labelX: seat.labelX,
                labelY: seat.labelY,
                color: seat.color,
                coins: player.coins,
                score: player.score,
                shots: player.shots,
                hits: player.hits,
                spent: player.spent,
                earned: player.earned,
                net: player.earned - player.spent,
                bossDamage: player.bossDamage,
                bossKills: player.bossKills,
                bossMvpCount: player.bossMvpCount,
                bossMvpReward: player.bossMvpReward,
                bossDropCount: player.bossDropCount,
                bossDropReward: player.bossDropReward,
                rogue: makeRoguePayload(player, player.id === currentPlayerId, config),
                cannonLevel: player.cannonLevel,
                rotate: player.rotate,
                message: player.message,
                recoilUntil: player.recoilUntil,
                role: isSpectator ? "spectator" : "player",
                isSpectator,
                online,
                disconnectedAt: player.disconnectedAt || null,
                reconnectRemainingMs: player.seatIndex >= 0 ? Math.max(0, RECONNECT_GRACE_MS - (now - player.lastSeen)) : 0,
                isYou: player.id === currentPlayerId,
                isHost: player.id === roomState.room.hostId,
                isBot: isBotPlayer(player),
                botProfile: isBotPlayer(player) ? (player.botProfile || {}) : null
            };
        });
    const seatedCount = snapshotPlayers.filter((player) => player.seatIndex >= 0 && isPlayerRetained(player, now)).length;
    const onlineSeatedCount = snapshotPlayers.filter((player) => player.seatIndex >= 0 && isPlayerOnline(player, now)).length;
    const spectatorCount = snapshotPlayers.filter((player) => player.seatIndex < 0 && isPlayerOnline(player, now)).length;
    const botCount = snapshotPlayers.filter((player) => player.seatIndex >= 0 && isBotPlayer(player)).length;
    return {
        mode: "shared-room",
        roomId: roomState.id,
        roomName: roomState.name,
        serverTime: now,
        tick: roomState.tick,
        width: WIDTH,
        height: HEIGHT,
        you: currentPlayerId || null,
        account: makePlayerAccountPayload(currentPlayer),
        maxPlayers: MAX_PLAYERS,
        maxSpectators: MAX_SPECTATORS,
        reconnectGraceMs: RECONNECT_GRACE_MS,
        occupancy: {
            seated: seatedCount,
            onlineSeated: onlineSeatedCount,
            spectators: spectatorCount,
            bots: botCount,
            maxPlayers: MAX_PLAYERS,
            maxSpectators: MAX_SPECTATORS
        },
        seatLayout: SEATS.map((seat, index) => ({
            index,
            name: seat.name,
            x: seat.x,
            y: seat.y,
            labelX: seat.labelX,
            labelY: seat.labelY,
            color: seat.color
        })),
        room: {
            id: roomState.id,
            name: roomState.name,
            phase: roomState.room.phase,
            roundNo: roomState.room.roundNo,
            durationMs: roomState.room.durationMs,
            startedAt: roomState.room.startedAt,
            endsAt: roomState.room.endsAt,
            finishedAt: roomState.room.finishedAt,
            remainingMs: roomState.room.phase === "playing" ? Math.max(0, roomState.room.endsAt - now) : 0,
            winnerId: roomState.room.winnerId,
            matchId: roomState.room.matchId,
            hostId: roomState.room.hostId,
            hostName: roomState.room.hostName,
            isHost: currentPlayer ? currentPlayer.id === roomState.room.hostId : false,
            passwordRequired: !!roomState.room.passwordHash,
            passwordUpdatedAt: roomState.room.passwordUpdatedAt,
            message: roomState.room.message,
            standings: roomState.room.standings
        },
        players,
        fish: roomState.fish.map((fish) => ({
            id: fish.id,
            type: fish.type,
            rarity: fish.rarity || "normal",
            bossName: fish.bossName || null,
            eliteName: fish.eliteName || null,
            eventName: fish.eventName || null,
            eventExpiresAt: fish.eventExpiresAt || 0,
            rewardMultiplier: fish.rewardMultiplier || null,
            x: Math.round(fish.x * 10) / 10,
            y: Math.round(fish.y * 10) / 10,
            rotate: fish.rotate,
            speed: fish.speed,
            score: fish.score,
            hp: fish.hp == null ? null : Math.round(Number(fish.hp) || 0),
            maxHp: fish.maxHp == null ? null : Math.round(Number(fish.maxHp) || 0),
            phase: isBossFish(fish) ? (Number(fish.phase) || 1) : null,
            phaseEffectUntil: fish.phaseEffectUntil || 0,
            damageFlashUntil: fish.damageFlashUntil || 0,
            activeSkill: fish.activeSkill || null,
            surgeUntil: fish.surgeUntil || 0,
            nextSkillAt: fish.nextSkillAt || 0,
            damageRanking: isBossFish(fish) ? getBossDamageRanking(fish) : []
        })),
        bullets: roomState.bullets.map((bullet) => {
            const owner = roomState.players.get(bullet.ownerId);
            const seat = owner ? SEATS[owner.seatIndex] : null;
            const skinFields = makePlayerSkinEventFields(owner);
            return {
                id: bullet.id,
                ownerId: bullet.ownerId,
                ownerName: owner ? owner.name : "玩家",
                ownerColor: skinFields.killEffectColor || (seat ? seat.color : "#f8fafc"),
                ownerSkinId: skinFields.skinId,
                killEffectColor: skinFields.killEffectColor,
                feedStyle: skinFields.feedStyle,
                type: bullet.type,
                speed: bullet.speed,
                x: Math.round(bullet.x * 10) / 10,
                y: Math.round(bullet.y * 10) / 10,
                rotate: bullet.rotate
            };
        }),
        recentEvents: roomState.events.slice(-MAX_SNAPSHOT_EVENTS),
        bossEvent: {
            enabled: !!config.bossEnabled,
            nextAt: roomState.bossNextSpawnAt || 0,
            count: roomState.bossSpawnCount || 0,
            activeTargets: getBossFishCount(roomState),
            defeated: players.reduce((total, player) => total + (Number(player.bossKills) || 0), 0)
        },
        timedTide: {
            enabled: !!config.timedTideEnabled,
            nextAt: roomState.timedTideNextAt || 0,
            sourceEdge: roomState.timedTideSourceEdge || null,
            pending: roomState.timedTideWillSpawn !== false,
            count: roomState.timedTideCount || 0
        },
        rogueEvent: {
            enabled: !!config.rogueEventEnabled,
            nextAt: roomState.rogueEventNextAt || 0,
            pending: roomState.rogueEventWillSpawn !== false,
            count: roomState.rogueEventCount || 0,
            activeTargets: getRogueEventFishCount(roomState)
        },
        config,
        configOverrides: getRoomConfigOverrides(roomState),
        customConfig: hasRoomConfigOverrides(roomState)
    };
}

function makeLobbyRoomPayload(roomState) {
    cleanupPlayers(roomState);
    const now = Date.now();
    const snapshotPlayers = getSnapshotPlayers(roomState, now);
    const seated = snapshotPlayers.filter((player) => player.seatIndex >= 0 && isPlayerRetained(player, now)).length;
    const onlineSeated = snapshotPlayers.filter((player) => player.seatIndex >= 0 && isPlayerOnline(player, now)).length;
    const spectators = snapshotPlayers.filter((player) => player.seatIndex < 0 && isPlayerOnline(player, now)).length;
    const bots = snapshotPlayers.filter((player) => player.seatIndex >= 0 && isBotPlayer(player)).length;
    return {
        id: roomState.id,
        name: roomState.name,
        phase: roomState.room.phase,
        roundNo: roomState.room.roundNo,
        remainingMs: roomState.room.phase === "playing" ? Math.max(0, roomState.room.endsAt - now) : 0,
        hostName: roomState.room.hostName,
        passwordRequired: !!roomState.room.passwordHash,
        seated,
        onlineSeated,
        spectators,
        bots,
        maxPlayers: MAX_PLAYERS,
        maxSpectators: MAX_SPECTATORS,
        customConfig: hasRoomConfigOverrides(roomState),
        createdAt: roomState.createdAt,
        lastActiveAt: roomState.lastActiveAt
    };
}

function listLobbyRooms() {
    return Array.from(rooms.values())
        .map(makeLobbyRoomPayload)
        .sort((a, b) => {
            if (a.id === DEFAULT_ROOM_ID) {
                return -1;
            }
            if (b.id === DEFAULT_ROOM_ID) {
                return 1;
            }
            return b.lastActiveAt - a.lastActiveAt;
        });
}

function getConfigInputFromPayload(payload) {
    const body = payload && typeof payload === "object" ? payload : {};
    if (body.config && typeof body.config === "object") {
        return body.config;
    }
    if (body.overrides && typeof body.overrides === "object") {
        return body.overrides;
    }
    return body;
}

function countKnownConfigFields(input) {
    const source = input && typeof input === "object" ? input : {};
    return Object.keys(CONFIG_SCHEMA).filter((key) => Object.prototype.hasOwnProperty.call(source, key)).length;
}

function getAdminRoomConfigDetail(roomId) {
    const roomState = getRoomState(roomId);
    if (!roomState) {
        throw new Error("房间不存在");
    }
    return {
        room: makeLobbyRoomPayload(roomState),
        globalConfig: makeConfigPayload(),
        overrides: Object.assign({}, getRoomConfigOverrides(roomState)),
        config: makeConfigPayload(getRoomConfig(roomState)),
        hasOverrides: hasRoomConfigOverrides(roomState)
    };
}

function makeRoomConfigAuditPayload(detail) {
    return {
        roomId: detail.room.id,
        roomName: detail.room.name,
        hasOverrides: detail.hasOverrides,
        overrides: detail.overrides,
        config: detail.config
    };
}

function updateAdminRoomConfig(payload) {
    const roomId = normalizeRoomId(payload && payload.roomId);
    const roomState = getRoomState(roomId);
    if (!roomState) {
        throw new Error("房间不存在");
    }
    const source = getConfigInputFromPayload(payload);
    if (!countKnownConfigFields(source)) {
        throw new Error("没有可保存的房间配置字段");
    }
    roomState.configOverrides = normalizeRoomConfigOverrides(source, CONFIG);
    syncRoomConfigState(roomState);
    roomState.lastActiveAt = Date.now();
    persistRoomMeta(roomState);
    broadcastSnapshots(roomState.id);
    return getAdminRoomConfigDetail(roomState.id);
}

function resetAdminRoomConfig(roomId) {
    const id = normalizeRoomId(roomId);
    const roomState = getRoomState(id);
    if (!roomState) {
        throw new Error("房间不存在");
    }
    roomState.configOverrides = {};
    syncRoomConfigState(roomState);
    roomState.lastActiveAt = Date.now();
    persistRoomMeta(roomState);
    broadcastSnapshots(roomState.id);
    return getAdminRoomConfigDetail(roomState.id);
}

function getRequestedLobbyRoomId(payload) {
    const rawId = String((payload && (payload.roomId || payload.id)) || "").trim();
    if (rawId) {
        const normalized = normalizeRoomId(rawId);
        return normalized === DEFAULT_ROOM_ID && rawId.toLowerCase() !== DEFAULT_ROOM_ID
            ? normalizeRoomId(makeId("room"))
            : normalized;
    }
    return normalizeRoomId(makeId("room"));
}

function createLobbyRoom(payload) {
    const roomId = getRequestedLobbyRoomId(payload);
    const roomState = ensureRoom(roomId, payload.name || roomId);
    const password = normalizeRoomPassword(payload.password);
    if (password) {
        if (password.length < 3) {
            throw new Error("房间口令至少 3 位");
        }
        roomState.room.passwordHash = hashRoomPassword(password);
        roomState.room.passwordUpdatedAt = Date.now();
    }
    roomState.lastActiveAt = Date.now();
    persistRoomMeta(roomState);
    return makeLobbyRoomPayload(roomState);
}

function archiveLobbyRoom(payload) {
    const roomId = normalizeRoomId(payload && payload.roomId);
    if (roomId === DEFAULT_ROOM_ID) {
        throw new Error("默认房间不能归档");
    }
    const roomState = getRoomState(roomId);
    if (roomState) {
        cleanupPlayers(roomState);
        const now = Date.now();
        const hasOnline = Array.from(roomState.players.values()).some((player) => !isBotPlayer(player) && isPlayerOnline(player, now));
        if (hasOnline) {
            throw new Error("房间里还有在线玩家，不能归档");
        }
        persistRoomMeta(roomState, { archived: true });
        rooms.delete(roomId);
        return { id: roomId, archived: true };
    }
    const result = db.prepare("UPDATE lobby_rooms SET archived = 1, updated_at = ? WHERE id = ? AND id <> ?")
        .run(nowIso(), roomId, DEFAULT_ROOM_ID);
    if (!result.changes) {
        throw new Error("房间不存在");
    }
    return { id: roomId, archived: true };
}

function sendJson(res, status, body) {
    const text = JSON.stringify(body);
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": Buffer.byteLength(text),
        "Cache-Control": "no-store"
    });
    res.end(text);
}

function csvEscape(value) {
    if (value == null) {
        return "";
    }
    const text = String(value);
    if (/[",\r\n]/.test(text)) {
        return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
}

function makeCsv(rows, columns) {
    const lines = [columns.map((column) => csvEscape(column.header)).join(",")];
    for (const row of rows) {
        lines.push(columns.map((column) => {
            const value = typeof column.value === "function" ? column.value(row) : row[column.value];
            return csvEscape(value);
        }).join(","));
    }
    return lines.join("\r\n") + "\r\n";
}

function sendCsv(res, filename, csvText) {
    const safeName = String(filename || "fishjoy-export.csv").replace(/[^A-Za-z0-9._-]/g, "_");
    const text = "\uFEFF" + csvText;
    res.writeHead(200, {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="' + safeName + '"',
        "Content-Length": Buffer.byteLength(text),
        "Cache-Control": "no-store"
    });
    res.end(text);
}

function formatCsvTime(value) {
    if (!value) {
        return "";
    }
    const numeric = Number(value);
    const date = Number.isFinite(numeric) && numeric > 100000000000
        ? new Date(numeric)
        : new Date(String(value));
    if (Number.isNaN(date.getTime())) {
        return String(value);
    }
    return date.toISOString();
}

function formatCsvPercent(value) {
    const number = Number(value) || 0;
    return (Math.round(number * 10000) / 100).toFixed(2) + "%";
}

function makeWalletTransactionsCsv(options) {
    return makeCsv(listWalletTransactions(options), [
        { header: "创建时间", value: (row) => formatCsvTime(row.createdAt) },
        { header: "流水类型", value: "type" },
        { header: "变动金额", value: "amount" },
        { header: "变动后余额", value: "balanceAfter" },
        { header: "昵称", value: "displayName" },
        { header: "账号", value: "username" },
        { header: "用户ID", value: "userId" },
        { header: "房间ID", value: "roomId" },
        { header: "房间名", value: "roomName" },
        { header: "局号", value: "roundNo" },
        { header: "战绩ID", value: "matchId" },
        { header: "皮肤ID", value: "skinId" },
        { header: "皮肤名", value: "skinName" },
        { header: "鱼类型", value: "fishType" },
        { header: "鱼分值", value: "fishScore" },
        { header: "炮台等级", value: "cannonLevel" },
        { header: "备注", value: "note" }
    ]);
}

function makeSkinPurchasesCsv(options) {
    return makeCsv(listSkinPurchases(options), [
        { header: "创建时间", value: (row) => formatCsvTime(row.createdAt) },
        { header: "昵称", value: "displayName" },
        { header: "账号", value: "username" },
        { header: "用户ID", value: "userId" },
        { header: "皮肤ID", value: "skinId" },
        { header: "皮肤名", value: "skinName" },
        { header: "价格", value: "price" },
        { header: "购买后金币", value: "coinsAfter" }
    ]);
}

function makeHitRecordsCsv(options) {
    return makeCsv(listHitRecords(options), [
        { header: "创建时间", value: (row) => formatCsvTime(row.createdAt) },
        { header: "房间ID", value: "roomId" },
        { header: "房间名", value: "roomName" },
        { header: "局号", value: "roundNo" },
        { header: "战绩ID", value: "matchId" },
        { header: "昵称", value: "displayName" },
        { header: "账号", value: "username" },
        { header: "用户ID", value: "userId" },
        { header: "鱼类型", value: "fishType" },
        { header: "鱼分值", value: "fishScore" },
        { header: "奖励", value: "reward" },
        { header: "炮台等级", value: "cannonLevel" },
        { header: "命中X", value: "x" },
        { header: "命中Y", value: "y" }
    ]);
}

function makeRoomStatsCsv(options) {
    const stats = getRoomStats(options);
    return makeCsv(stats.summaries || [], [
        { header: "房间ID", value: "roomId" },
        { header: "房间名", value: "roomName" },
        { header: "总局数", value: "matches" },
        { header: "活跃玩家", value: "players" },
        { header: "总得分", value: "totalScore" },
        { header: "总开炮", value: "totalShots" },
        { header: "总命中", value: "totalHits" },
        { header: "命中率", value: (row) => formatCsvPercent(row.totalShots ? row.totalHits / row.totalShots : 0) },
        { header: "总消耗", value: "totalSpent" },
        { header: "总收益", value: "totalEarned" },
        { header: "净收益", value: "totalNet" },
        { header: "总时长毫秒", value: "totalDurationMs" },
        { header: "常胜玩家", value: "topWinnerName" },
        { header: "常胜次数", value: "topWinnerWins" },
        { header: "首局结束时间", value: (row) => formatCsvTime(row.firstFinishedAt) },
        { header: "最近结束时间", value: (row) => formatCsvTime(row.lastFinishedAt) }
    ]);
}

function makeRoomTrendsCsv(options) {
    const trends = listRoomDailyTrends(options);
    return makeCsv(trends.rows || [], [
        { header: "日期", value: "day" },
        { header: "局数", value: "matches" },
        { header: "玩家数", value: "players" },
        { header: "总得分", value: "totalScore" },
        { header: "总开炮", value: "totalShots" },
        { header: "总命中", value: "totalHits" },
        { header: "命中率", value: (row) => formatCsvPercent(row.hitRate) },
        { header: "总消耗", value: "totalSpent" },
        { header: "总收益", value: "totalEarned" },
        { header: "净收益", value: "totalNet" },
        { header: "总时长毫秒", value: "totalDurationMs" }
    ]);
}

function makeAdminAuditLogsCsv(options) {
    const columns = [
        { header: "创建时间", value: (row) => formatCsvTime(row.createdAt) },
        { header: "动作", value: "action" },
        { header: "对象类型", value: "targetType" },
        { header: "对象ID", value: "targetId" },
        { header: "对象名称", value: "targetName" },
        { header: "摘要", value: "summary" },
        { header: "变化", value: (row) => JSON.stringify(row.changes || {}) },
        { header: "IP", value: "ip" },
        { header: "User-Agent", value: "userAgent" }
    ];
    columns.splice(6, 0,
        { header: "管理员账号", value: "adminUsername" },
        { header: "管理员昵称", value: "adminDisplayName" },
        { header: "管理员角色", value: "adminRole" }
    );
    return makeCsv(listAdminAuditLogs(options), columns);
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let body = "";
        req.on("data", (chunk) => {
            body += chunk;
            if (body.length > 1024 * 1024) {
                reject(new Error("请求体过大"));
                req.destroy();
            }
        });
        req.on("end", () => {
            if (!body) {
                resolve({});
                return;
            }
            try {
                resolve(JSON.parse(body));
            } catch (error) {
                reject(error);
            }
        });
    });
}

function safePath(urlPath) {
    let decoded;
    try {
        decoded = decodeURIComponent(urlPath);
    } catch (error) {
        return null;
    }
    if (decoded === "/") {
        decoded = "/index.html";
    }
    const filePath = path.resolve(ROOT, "." + decoded);
    if (!filePath.startsWith(ROOT)) {
        return null;
    }
    return filePath;
}

function serveStatic(req, res, urlPath) {
    const filePath = safePath(urlPath);
    if (!filePath) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
    }
    fs.stat(filePath, (statError, stat) => {
        if (statError || !stat.isFile()) {
            res.writeHead(404);
            res.end("Not found");
            return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
            "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
            "Cache-Control": "no-cache"
        });
        fs.createReadStream(filePath).pipe(res);
    });
}

async function handleApi(req, res, pathname, url) {
    try {
        if (req.method === "GET" && pathname === "/api/admin/auth/status") {
            const auth = getAdminAuthFromRequest(req, url);
            sendJson(res, 200, {
                ok: true,
                configured: countAdminUsers() > 0,
                admin: auth ? auth.admin : null,
                roles: getAdminRolesPayload()
            });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/auth/me") {
            const auth = requireAdminForRequest(req, res, url, "admin:read");
            if (!auth) {
                return true;
            }
            sendJson(res, 200, { ok: true, admin: auth.admin, roles: getAdminRolesPayload() });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/admin/auth/bootstrap") {
            const result = bootstrapAdmin(await readBody(req));
            recordAdminAuditLog(Object.assign(getAuditSource(req, { admin: result.admin }), {
                action: "admin_bootstrap",
                targetType: "admin_user",
                targetId: result.admin.id,
                targetName: result.admin.username,
                summary: "创建首个 owner 管理员",
                before: {},
                after: result.admin,
                changes: makeAuditChanges({}, result.admin)
            }));
            sendJson(res, 200, Object.assign({ ok: true }, result));
            return true;
        }
        if (req.method === "POST" && pathname === "/api/admin/auth/login") {
            const result = loginAdmin(await readBody(req));
            recordAdminAuditLog(Object.assign(getAuditSource(req, { admin: result.admin }), {
                action: "admin_login",
                targetType: "admin_user",
                targetId: result.admin.id,
                targetName: result.admin.username,
                summary: "管理员登录",
                before: {},
                after: { id: result.admin.id, username: result.admin.username, role: result.admin.role },
                changes: {}
            }));
            sendJson(res, 200, Object.assign({ ok: true }, result));
            return true;
        }
        if (req.method === "POST" && pathname === "/api/admin/auth/logout") {
            const auth = getAdminAuthFromRequest(req, url);
            const body = await readBody(req);
            const token = (auth && auth.token) || body.token || getAdminTokenFromRequest(req, url);
            if (auth) {
                recordAdminAuditLog(Object.assign(getAuditSource(req, auth), {
                    action: "admin_logout",
                    targetType: "admin_user",
                    targetId: auth.admin.id,
                    targetName: auth.admin.username,
                    summary: "管理员退出登录",
                    before: {},
                    after: {},
                    changes: {}
                }));
            }
            logoutAdmin(token);
            sendJson(res, 200, { ok: true });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/users") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendJson(res, 200, { ok: true, items: listAdminUsers(), roles: getAdminRolesPayload(), admin: adminAuth.admin });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/admin/users") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin_users:write");
            if (!adminAuth) {
                return true;
            }
            const created = createAdminUserRecord(await readBody(req));
            recordAdminAuditLog(Object.assign(getAuditSource(req, adminAuth), {
                action: "admin_user_create",
                targetType: "admin_user",
                targetId: created.id,
                targetName: created.username,
                summary: "创建管理员 " + created.username + " / " + created.role,
                before: {},
                after: created,
                changes: makeAuditChanges({}, created)
            }));
            sendJson(res, 200, { ok: true, detail: { admin: created }, items: listAdminUsers() });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/admin/user/update") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin_users:write");
            if (!adminAuth) {
                return true;
            }
            const result = updateAdminUserRecord(await readBody(req), adminAuth);
            const changes = makeAuditChanges(result.before, result.after);
            recordAdminAuditLog(Object.assign(getAuditSource(req, adminAuth), {
                action: "admin_user_update",
                targetType: "admin_user",
                targetId: result.after.id,
                targetName: result.after.username,
                summary: "更新管理员 " + result.after.username + "，变更 " + Object.keys(changes).length + " 项",
                before: result.before,
                after: result.after,
                changes
            }));
            sendJson(res, 200, { ok: true, detail: { admin: result.after }, items: listAdminUsers() });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/config") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendJson(res, 200, { ok: true, config: makeConfigPayload() });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/config") {
            const adminAuth = requireAdminForRequest(req, res, url, "config:write");
            if (!adminAuth) {
                return true;
            }
            const body = await readBody(req);
            const before = makeConfigPayload();
            const config = saveConfigToDatabase(body);
            const changes = makeAuditChanges(before, config);
            recordAdminAuditLog(Object.assign(getAuditSource(req, adminAuth), {
                action: "config_update",
                targetType: "config",
                targetId: "game_config",
                targetName: "同房服务配置",
                summary: "保存同房服务配置，变更 " + Object.keys(changes).length + " 项",
                before,
                after: config,
                changes
            }));
            broadcastSnapshots();
            sendJson(res, 200, { ok: true, config });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/config/reset") {
            const adminAuth = requireAdminForRequest(req, res, url, "config:write");
            if (!adminAuth) {
                return true;
            }
            const before = makeConfigPayload();
            const config = saveConfigToDatabase(DEFAULT_SERVER_CONFIG);
            const changes = makeAuditChanges(before, config);
            recordAdminAuditLog(Object.assign(getAuditSource(req, adminAuth), {
                action: "config_reset",
                targetType: "config",
                targetId: "game_config",
                targetName: "同房服务配置",
                summary: "恢复服务端默认配置，变更 " + Object.keys(changes).length + " 项",
                before,
                after: config,
                changes
            }));
            broadcastSnapshots();
            sendJson(res, 200, { ok: true, config });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/room-config") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            const detail = getAdminRoomConfigDetail(url.searchParams.get("roomId") || DEFAULT_ROOM_ID);
            sendJson(res, 200, { ok: true, detail });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/admin/room-config") {
            const adminAuth = requireAdminForRequest(req, res, url, "config:write");
            if (!adminAuth) {
                return true;
            }
            const body = await readBody(req);
            const roomId = normalizeRoomId(body.roomId || DEFAULT_ROOM_ID);
            const beforeDetail = getAdminRoomConfigDetail(roomId);
            const before = makeRoomConfigAuditPayload(beforeDetail);
            const detail = updateAdminRoomConfig(Object.assign({}, body, { roomId }));
            const after = makeRoomConfigAuditPayload(detail);
            const changes = makeAuditChanges(before, after);
            recordAdminAuditLog(Object.assign(getAuditSource(req, adminAuth), {
                action: "room_config_update",
                targetType: "room",
                targetId: detail.room.id,
                targetName: detail.room.name,
                summary: "更新房间配置 " + detail.room.id + "，变更 " + Object.keys(changes).length + " 项",
                before,
                after,
                changes
            }));
            sendJson(res, 200, { ok: true, detail });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/admin/room-config/reset") {
            const adminAuth = requireAdminForRequest(req, res, url, "config:write");
            if (!adminAuth) {
                return true;
            }
            const body = await readBody(req);
            const roomId = normalizeRoomId(body.roomId || DEFAULT_ROOM_ID);
            const beforeDetail = getAdminRoomConfigDetail(roomId);
            const before = makeRoomConfigAuditPayload(beforeDetail);
            const detail = resetAdminRoomConfig(roomId);
            const after = makeRoomConfigAuditPayload(detail);
            const changes = makeAuditChanges(before, after);
            recordAdminAuditLog(Object.assign(getAuditSource(req, adminAuth), {
                action: "room_config_reset",
                targetType: "room",
                targetId: detail.room.id,
                targetName: detail.room.name,
                summary: "恢复房间默认配置 " + detail.room.id,
                before,
                after,
                changes
            }));
            sendJson(res, 200, { ok: true, detail });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/accounts") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendJson(res, 200, {
                ok: true,
                items: listAdminAccounts({
                    query: url.searchParams.get("q"),
                    limit: url.searchParams.get("limit")
                })
            });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/account") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendJson(res, 200, { ok: true, detail: getAdminAccountDetail(url.searchParams.get("id")) });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/admin/account/update") {
            const adminAuth = requireAdminForRequest(req, res, url, "accounts:write");
            if (!adminAuth) {
                return true;
            }
            const body = await readBody(req);
            const beforeDetail = getAdminAccountDetail(body.userId);
            const before = pickAuditFields(beforeDetail.account, [
                "id", "username", "displayName", "coins", "isBanned", "bannedReason", "bannedAt", "selectedSkinId"
            ]);
            const detail = updateAdminAccount(body);
            const after = pickAuditFields(detail.account, [
                "id", "username", "displayName", "coins", "isBanned", "bannedReason", "bannedAt", "selectedSkinId"
            ]);
            const changes = makeAuditChanges(before, after);
            recordAdminAuditLog(Object.assign(getAuditSource(req, adminAuth), {
                action: "account_update",
                targetType: "account",
                targetId: detail.account.id,
                targetName: detail.account.displayName + " / " + detail.account.username,
                summary: "更新账号 " + detail.account.username + "，变更 " + Object.keys(changes).length + " 项",
                before,
                after,
                changes
            }));
            sendJson(res, 200, { ok: true, detail });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/skins") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendJson(res, 200, { ok: true, items: listAdminSkins() });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/skin") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendJson(res, 200, { ok: true, detail: getAdminSkinDetail(url.searchParams.get("id")) });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/admin/skin/update") {
            const adminAuth = requireAdminForRequest(req, res, url, "skins:write");
            if (!adminAuth) {
                return true;
            }
            const body = await readBody(req);
            const skinId = String(body.id || body.skinId || "");
            const beforeDetail = getAdminSkinDetail(skinId);
            const before = pickAuditFields(beforeDetail.skin, [
                "id", "name", "price", "accentColor", "glowColor", "description", "assetPrefix", "assetFrames", "sortOrder", "enabled"
            ]);
            const detail = updateAdminSkin(body);
            const after = pickAuditFields(detail.skin, [
                "id", "name", "price", "accentColor", "glowColor", "description", "assetPrefix", "assetFrames", "sortOrder", "enabled"
            ]);
            const changes = makeAuditChanges(before, after);
            recordAdminAuditLog(Object.assign(getAuditSource(req, adminAuth), {
                action: "skin_update",
                targetType: "skin",
                targetId: detail.skin.id,
                targetName: detail.skin.name,
                summary: "更新皮肤 " + detail.skin.name + "，变更 " + Object.keys(changes).length + " 项",
                before,
                after,
                changes
            }));
            sendJson(res, 200, { ok: true, detail });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/audit-logs") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendJson(res, 200, {
                ok: true,
                items: listAdminAuditLogs({
                    action: url.searchParams.get("action"),
                    targetType: url.searchParams.get("targetType"),
                    query: url.searchParams.get("q"),
                    limit: url.searchParams.get("limit")
                })
            });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/export/wallet-transactions.csv") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendCsv(res, "fishjoy-wallet-transactions.csv", makeWalletTransactionsCsv({
                userId: url.searchParams.get("userId"),
                query: url.searchParams.get("q"),
                type: url.searchParams.get("type"),
                roomId: url.searchParams.get("roomId"),
                matchId: url.searchParams.get("matchId"),
                limit: url.searchParams.get("limit") || 5000,
                maxLimit: 5000
            }));
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/export/skin-purchases.csv") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendCsv(res, "fishjoy-skin-purchases.csv", makeSkinPurchasesCsv({
                userId: url.searchParams.get("userId"),
                query: url.searchParams.get("q"),
                skinId: url.searchParams.get("skinId"),
                limit: url.searchParams.get("limit") || 5000,
                maxLimit: 5000
            }));
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/export/hit-records.csv") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendCsv(res, "fishjoy-hit-records.csv", makeHitRecordsCsv({
                matchId: url.searchParams.get("matchId"),
                roomId: url.searchParams.get("roomId"),
                userId: url.searchParams.get("userId"),
                query: url.searchParams.get("q"),
                limit: url.searchParams.get("limit") || 5000,
                maxLimit: 5000
            }));
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/export/room-stats.csv") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendCsv(res, "fishjoy-room-stats.csv", makeRoomStatsCsv({
                roomId: url.searchParams.get("roomId"),
                limit: url.searchParams.get("limit") || 500,
                maxLimit: 500
            }));
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/export/room-trends.csv") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendCsv(res, "fishjoy-room-trends.csv", makeRoomTrendsCsv({
                roomId: url.searchParams.get("roomId"),
                days: url.searchParams.get("days")
            }));
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/export/audit-logs.csv") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendCsv(res, "fishjoy-admin-audit-logs.csv", makeAdminAuditLogsCsv({
                action: url.searchParams.get("action"),
                targetType: url.searchParams.get("targetType"),
                query: url.searchParams.get("q"),
                limit: url.searchParams.get("limit") || 5000,
                maxLimit: 5000
            }));
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/wallet-transactions") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendJson(res, 200, {
                ok: true,
                items: listWalletTransactions({
                    userId: url.searchParams.get("userId"),
                    query: url.searchParams.get("q"),
                    type: url.searchParams.get("type"),
                    roomId: url.searchParams.get("roomId"),
                    matchId: url.searchParams.get("matchId"),
                    limit: url.searchParams.get("limit")
                })
            });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/skin-purchases") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendJson(res, 200, {
                ok: true,
                items: listSkinPurchases({
                    userId: url.searchParams.get("userId"),
                    query: url.searchParams.get("q"),
                    skinId: url.searchParams.get("skinId"),
                    limit: url.searchParams.get("limit")
                })
            });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/hit-records") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendJson(res, 200, {
                ok: true,
                items: listHitRecords({
                    matchId: url.searchParams.get("matchId"),
                    roomId: url.searchParams.get("roomId"),
                    userId: url.searchParams.get("userId"),
                    query: url.searchParams.get("q"),
                    limit: url.searchParams.get("limit")
                })
            });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/room-stats") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendJson(res, 200, {
                ok: true,
                stats: getRoomStats({
                    roomId: url.searchParams.get("roomId"),
                    limit: url.searchParams.get("limit")
                })
            });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/admin/room-trends") {
            const adminAuth = requireAdminForRequest(req, res, url, "admin:read");
            if (!adminAuth) {
                return true;
            }
            sendJson(res, 200, {
                ok: true,
                trends: listRoomDailyTrends({
                    roomId: url.searchParams.get("roomId"),
                    days: url.searchParams.get("days")
                })
            });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/tasks") {
            sendJson(res, 200, { ok: true, tasks: listDailyTasks(url.searchParams.get("token")) });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/tasks/claim") {
            const body = await readBody(req);
            const tasks = claimDailyTaskReward(body.token, body.taskId);
            sendJson(res, 200, { ok: true, tasks });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/shop/skins") {
            sendJson(res, 200, { ok: true, shop: listSkinShop(url.searchParams.get("token")) });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/shop/buySkin") {
            const body = await readBody(req);
            const shop = buySkin(body.token, body.skinId);
            broadcastSnapshots();
            sendJson(res, 200, { ok: true, shop });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/shop/selectSkin") {
            const body = await readBody(req);
            const shop = selectSkin(body.token, body.skinId);
            broadcastSnapshots();
            sendJson(res, 200, { ok: true, shop });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/account/register") {
            const result = registerAccount(await readBody(req));
            sendJson(res, 200, { ok: true, token: result.token, account: result.account });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/account/login") {
            const result = loginAccount(await readBody(req));
            sendJson(res, 200, { ok: true, token: result.token, account: result.account });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/account/rename") {
            const body = await readBody(req);
            const account = renameAccount(body.token, body.displayName);
            sendJson(res, 200, { ok: true, account });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/account/logout") {
            const body = await readBody(req);
            sessions.delete(String(body.token || ""));
            sendJson(res, 200, { ok: true });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/account/me") {
            const auth = getAccountByToken(url.searchParams.get("token"));
            sendJson(res, 200, { ok: true, account: auth ? auth.account : null });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/leaderboard") {
            sendJson(res, 200, { ok: true, items: listLeaderboard(url.searchParams.get("limit")) });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/matches") {
            sendJson(res, 200, {
                ok: true,
                items: listMatches({
                    limit: url.searchParams.get("limit"),
                    roomId: url.searchParams.get("roomId")
                })
            });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/match") {
            sendJson(res, 200, { ok: true, detail: getMatchDetail(url.searchParams.get("id")) });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/lobby/rooms") {
            sendJson(res, 200, { ok: true, rooms: listLobbyRooms(), maxRooms: MAX_ROOMS, defaultRoomId: DEFAULT_ROOM_ID });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/lobby/create") {
            const room = createLobbyRoom(await readBody(req));
            broadcastSnapshots(room.id);
            sendJson(res, 200, { ok: true, room });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/lobby/archive") {
            const adminAuth = requireAdminForRequest(req, res, url, "rooms:archive");
            if (!adminAuth) {
                return true;
            }
            const body = await readBody(req);
            const roomId = normalizeRoomId(body.roomId);
            const beforeState = getRoomState(roomId);
            const before = beforeState
                ? pickAuditFields(makeLobbyRoomPayload(beforeState), ["id", "name", "phase", "seated", "onlineSeated", "spectators", "passwordRequired"])
                : { id: roomId };
            const room = archiveLobbyRoom(body);
            const after = Object.assign({}, before, { archived: true });
            const changes = makeAuditChanges(before, after);
            recordAdminAuditLog(Object.assign(getAuditSource(req, adminAuth), {
                action: "room_archive",
                targetType: "room",
                targetId: room.id,
                targetName: before.name || room.id,
                summary: "归档房间 " + room.id,
                before,
                after,
                changes
            }));
            sendJson(res, 200, { ok: true, room, rooms: listLobbyRooms() });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/room/state") {
            const roomState = getRoomState(url.searchParams.get("roomId") || DEFAULT_ROOM_ID);
            if (!roomState) {
                sendJson(res, 404, { ok: false, message: "房间不存在" });
                return true;
            }
            const playerId = url.searchParams.get("playerId");
            touchPlayer(roomState, playerId);
            sendJson(res, 200, { ok: true, state: makeSnapshot(roomState, playerId) });
            return true;
        }
        if (req.method === "GET" && pathname === "/api/room/info") {
            const roomState = getRoomState(url.searchParams.get("roomId") || DEFAULT_ROOM_ID) || ensureRoom(DEFAULT_ROOM_ID, "默认房间");
            sendJson(res, 200, { ok: true, state: makeSnapshot(roomState, null), seats: SEATS, port: PORT });
            return true;
        }
        if (req.method === "POST" && pathname === "/api/room/join") {
            const result = joinRoom(await readBody(req));
            sendJson(res, result.status, result.body);
            return true;
        }
        if (req.method === "POST" && pathname === "/api/room/action") {
            const result = handleAction(await readBody(req));
            sendJson(res, result.status, result.body);
            return true;
        }
        return false;
    } catch (error) {
        sendJson(res, 400, { ok: false, message: error.message || "请求失败" });
        return true;
    }
}

function wsSend(client, payload) {
    if (!client || !client.socket || client.socket.destroyed) {
        return;
    }
    const data = Buffer.from(JSON.stringify(payload), "utf8");
    let header;
    if (data.length < 126) {
        header = Buffer.from([0x81, data.length]);
    } else if (data.length < 65536) {
        header = Buffer.alloc(4);
        header[0] = 0x81;
        header[1] = 126;
        header.writeUInt16BE(data.length, 2);
    } else {
        header = Buffer.alloc(10);
        header[0] = 0x81;
        header[1] = 127;
        header.writeBigUInt64BE(BigInt(data.length), 2);
    }
    client.socket.write(Buffer.concat([header, data]));
}

function wsSendControl(socket, opcode, payload) {
    if (!socket || socket.destroyed) {
        return;
    }
    const data = payload || Buffer.alloc(0);
    socket.write(Buffer.concat([Buffer.from([0x80 | opcode, data.length]), data]));
}

function closeWebSocket(client) {
    if (!client || !client.socket || client.socket.destroyed) {
        return;
    }
    wsSendControl(client.socket, 0x8);
    client.socket.end();
}

function markPlayerDisconnected(roomId, playerId) {
    const roomState = getRoomState(roomId);
    const player = roomState ? roomState.players.get(String(playerId || "")) : null;
    if (!player) {
        return;
    }
    const now = Date.now();
    player.lastSeen = now;
    player.disconnectedAt = now;
    player.message = player.seatIndex >= 0 ? "断线，座位保留中" : "观战已离线";
}

function consumeWebSocketFrames(client, chunk) {
    client.buffer = client.buffer && client.buffer.length
        ? Buffer.concat([client.buffer, chunk])
        : chunk;
    while (client.buffer.length >= 2) {
        const first = client.buffer[0];
        const second = client.buffer[1];
        const opcode = first & 0x0f;
        const masked = (second & 0x80) !== 0;
        let length = second & 0x7f;
        let offset = 2;
        if (length === 126) {
            if (client.buffer.length < offset + 2) {
                return;
            }
            length = client.buffer.readUInt16BE(offset);
            offset += 2;
        } else if (length === 127) {
            if (client.buffer.length < offset + 8) {
                return;
            }
            const bigLength = client.buffer.readBigUInt64BE(offset);
            if (bigLength > BigInt(1024 * 1024)) {
                closeWebSocket(client);
                return;
            }
            length = Number(bigLength);
            offset += 8;
        }
        if (!masked) {
            closeWebSocket(client);
            return;
        }
        if (client.buffer.length < offset + 4 + length) {
            return;
        }
        const mask = client.buffer.subarray(offset, offset + 4);
        offset += 4;
        const payload = Buffer.from(client.buffer.subarray(offset, offset + length));
        for (let i = 0; i < payload.length; i += 1) {
            payload[i] ^= mask[i % 4];
        }
        client.buffer = client.buffer.subarray(offset + length);
        if (opcode === 0x8) {
            closeWebSocket(client);
            return;
        }
        if (opcode === 0x9) {
            wsSendControl(client.socket, 0xA, payload);
            continue;
        }
        if (opcode === 0x1) {
            handleWebSocketMessage(client, payload.toString("utf8"));
        }
    }
}

function handleWebSocketMessage(client, text) {
    let message;
    try {
        message = JSON.parse(text);
    } catch (error) {
        wsSend(client, { type: "error", message: "WebSocket 消息不是有效 JSON" });
        return;
    }
    try {
        if (message.type === "join") {
            const result = joinRoom(message);
            if (result.status !== 200 || !result.body.ok) {
                wsSend(client, {
                    type: "error",
                    code: result.body.code || null,
                    status: result.status,
                    message: result.body.message || "进入房间失败"
                });
                return;
            }
            client.roomId = result.body.roomId;
            client.playerId = result.body.playerId;
            wsSend(client, {
                type: "joined",
                ok: true,
                roomId: result.body.roomId,
                playerId: result.body.playerId,
                state: result.body.state
            });
            broadcastSnapshots(client.roomId);
            return;
        }
        if (message.type === "action") {
            if (!client.playerId || !client.roomId) {
                wsSend(client, { type: "error", message: "请先进入房间" });
                return;
            }
            const action = Object.assign({}, message.action || {}, { roomId: client.roomId, playerId: client.playerId });
            const result = handleAction(action);
            wsSend(client, Object.assign({ type: "actionResult" }, result.body));
            broadcastSnapshots(client.roomId);
            return;
        }
        if (message.type === "ping") {
            wsSend(client, { type: "pong", at: Date.now() });
            return;
        }
        wsSend(client, { type: "error", message: "未知 WebSocket 消息" });
    } catch (error) {
        wsSend(client, { type: "error", message: error.message || "WebSocket 处理失败" });
    }
}

function broadcastSnapshots(roomId) {
    if (!wsClients.size) {
        return;
    }
    for (const client of Array.from(wsClients)) {
        if (roomId && client.roomId !== roomId) {
            continue;
        }
        if (!client.socket || client.socket.destroyed) {
            wsClients.delete(client);
            markPlayerDisconnected(client.roomId, client.playerId);
            continue;
        }
        if (!client.playerId || !client.roomId) {
            continue;
        }
        const roomState = getRoomState(client.roomId);
        if (!roomState) {
            client.playerId = null;
            client.roomId = null;
            wsSend(client, { type: "error", message: "房间不存在，请回大厅重新进入" });
            continue;
        }
        const player = touchPlayer(roomState, client.playerId);
        if (!player) {
            client.playerId = null;
            client.roomId = null;
            wsSend(client, { type: "error", message: "座位已离线，请刷新重进" });
            continue;
        }
        wsSend(client, { type: "state", state: makeSnapshot(roomState, client.playerId) });
    }
}

function handleWebSocketUpgrade(req, socket) {
    const reqUrl = new URL(req.url, "http://127.0.0.1");
    if (reqUrl.pathname !== "/ws/room") {
        return false;
    }
    const key = req.headers["sec-websocket-key"];
    if (!key) {
        socket.destroy();
        return true;
    }
    const accept = crypto.createHash("sha1").update(key + WS_GUID).digest("base64");
    socket.write([
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        "Sec-WebSocket-Accept: " + accept,
        "",
        ""
    ].join("\r\n"));
    const client = { socket, roomId: null, playerId: null, buffer: Buffer.alloc(0) };
    const removeClient = () => {
        const roomId = client.roomId;
        const playerId = client.playerId;
        wsClients.delete(client);
        if (roomId && playerId) {
            const stillConnected = Array.from(wsClients).some((other) => other.roomId === roomId && other.playerId === playerId);
            if (!stillConnected) {
                markPlayerDisconnected(roomId, playerId);
            }
            client.playerId = null;
            client.roomId = null;
            const roomState = getRoomState(roomId);
            if (roomState) {
                ensureRoomHost(roomState);
            }
            broadcastSnapshots(roomId);
        }
    };
    wsClients.add(client);
    socket.on("data", (chunk) => consumeWebSocketFrames(client, chunk));
    socket.on("close", removeClient);
    socket.on("error", removeClient);
    return true;
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname.startsWith("/api/")) {
        const handled = await handleApi(req, res, url.pathname, url);
        if (!handled) {
            sendJson(res, 404, { ok: false, message: "API 不存在" });
        }
        return;
    }
    serveStatic(req, res, url.pathname);
});

server.on("upgrade", (req, socket) => {
    if (!handleWebSocketUpgrade(req, socket)) {
        socket.destroy();
    }
});

let lastSnapshotBroadcastAt = 0;

setInterval(() => {
    const now = Date.now();
    for (const roomState of rooms.values()) {
        tickRoom(roomState);
    }
    if (now - lastSnapshotBroadcastAt >= SNAPSHOT_MS) {
        lastSnapshotBroadcastAt = now;
        broadcastSnapshots();
    }
}, TICK_MS);

server.listen(PORT, "0.0.0.0", () => {
    const addresses = [];
    const networks = os.networkInterfaces();
    for (const infos of Object.values(networks)) {
        for (const info of infos || []) {
            if (info.family === "IPv4" && !info.internal) {
                addresses.push("http://" + info.address + ":" + PORT + "/lobby.html");
            }
        }
    }
    console.log("FishJoy LAN server started");
    console.log("Local: http://127.0.0.1:" + PORT + "/lobby.html");
    addresses.forEach((address) => console.log("LAN:   " + address));
});
