(function () {
    var FISH_SIZE = [
        null,
        { w: 55, h: 37, frames: 8 },
        { w: 78, h: 64, frames: 8 },
        { w: 72, h: 56, frames: 8 },
        { w: 77, h: 59, frames: 8 },
        { w: 107, h: 122, frames: 8 },
        { w: 66, h: 65, frames: 13, deadW: 66, deadH: 65, deadFrames: 3 },
        { w: 106, h: 120, frames: 12, deadW: 90, deadH: 120, deadFrames: 6 },
        { w: 70, h: 82, frames: 12, deadW: 62, deadH: 82, deadFrames: 3 },
        { w: 119, h: 107, frames: 12, deadW: 101, deadH: 99, deadFrames: 2 },
        { w: 127, h: 107, frames: 12, deadW: 127, deadH: 107, deadFrames: 6 },
        null,
        null,
        null,
        null,
        null,
        { w: 300, h: 500, drawW: 180, drawH: 300, frames: 7, deadW: 300, deadH: 500, deadDrawW: 180, deadDrawH: 300, deadFrames: 3, boss: true },
        { w: 231, h: 500, drawW: 150, drawH: 325, frames: 8, deadW: 231, deadH: 500, deadDrawW: 150, deadDrawH: 325, deadFrames: 3, boss: true },
        { w: 400, h: 400, drawW: 230, drawH: 230, frames: 9, deadW: 400, deadH: 400, deadDrawW: 230, deadDrawH: 230, deadFrames: 3, boss: true }
    ];

    var BULLET_SIZE = [
        null,
        { x: 86, y: 0, w: 24, h: 26 },
        { x: 62, y: 0, w: 25, h: 29 },
        { x: 30, y: 0, w: 31, h: 35 },
        { x: 32, y: 35, w: 27, h: 31 },
        { x: 30, y: 82, w: 29, h: 33 },
        { x: 0, y: 82, w: 30, h: 34 },
        { x: 0, y: 0, w: 30, h: 44 }
    ];

    var CANNON_SIZE = [
        null,
        { w: 74, h: 74 },
        { w: 74, h: 76 },
        { w: 74, h: 76 },
        { w: 74, h: 83 },
        { w: 74, h: 85 },
        { w: 74, h: 90 },
        { w: 74, h: 94 }
    ];

    var WEB_SIZE = [
        null,
        { x: 332, y: 373, w: 87, h: 86 },
        { x: 13, y: 413, w: 108, h: 106 },
        { x: 177, y: 369, w: 125, h: 124 },
        { x: 252, y: 179, w: 149, h: 149 },
        { x: 1, y: 244, w: 160, h: 154 },
        { x: 21, y: 22, w: 198, h: 199 },
        { x: 241, y: 0, w: 180, h: 179 }
    ];

    var CLIENT_KEY = "fishjoy_room_client_id";
    var ACCOUNT_TOKEN_KEY = "fishjoy_account_token";
    var ROOM_PASSWORD_KEY = "fishjoy_room_password";
    var DEFAULT_ROOM_ID = "main";
    var EVENT_TTL = 12000;
    var COMBO_WINDOW = 2800;

    function $(id) {
        return document.getElementById(id);
    }

    function sameHudState(a, b) {
        return !!a && !!b
            && a.playerText === b.playerText
            && a.coinsText === b.coinsText
            && a.netText === b.netText
            && a.netTone === b.netTone
            && a.levelText === b.levelText
            && a.hintText === b.hintText
            && a.hintActive === b.hintActive
            && a.levelDisabled === b.levelDisabled
            && a.levelTitle === b.levelTitle;
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function formatTime(ms) {
        var totalSeconds = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
        var minutes = Math.floor(totalSeconds / 60);
        var seconds = totalSeconds % 60;
        return (minutes < 10 ? "0" + minutes : minutes) + ":" + (seconds < 10 ? "0" + seconds : seconds);
    }

    function formatDateTime(ms) {
        var date = new Date(Number(ms) || Date.now());
        var month = date.getMonth() + 1;
        var day = date.getDate();
        var hour = date.getHours();
        var minute = date.getMinutes();
        return month + "/" + day + " " + (hour < 10 ? "0" + hour : hour) + ":" + (minute < 10 ? "0" + minute : minute);
    }

    function formatEventCountdown(nextAt, now, active, enabled, pending) {
        if (!enabled) {
            return "关闭";
        }
        if (active) {
            return "进行中";
        }
        if (!nextAt) {
            return "等待";
        }
        var seconds = Math.max(0, Math.ceil((Number(nextAt) - Number(now || Date.now())) / 1000));
        return (pending === false ? "判定 " : "") + seconds + "s";
    }

    function cloneState(state) {
        try {
            return JSON.parse(JSON.stringify(state));
        } catch (error) {
            return state;
        }
    }

    function createAmbientBubbles(count) {
        var list = [];
        for (var i = 0; i < count; i += 1) {
            list.push({
                x: Math.random(),
                y: Math.random(),
                radius: 1.4 + Math.random() * 3.8,
                speed: 0.12 + Math.random() * 0.3,
                drift: -0.18 + Math.random() * 0.36,
                alpha: 0.15 + Math.random() * 0.28,
                wobble: 14 + Math.random() * 40,
                offset: Math.random() * Math.PI * 2
            });
        }
        return list;
    }

    function createCurrentBands(count) {
        var list = [];
        for (var i = 0; i < count; i += 1) {
            list.push({
                x: Math.random(),
                y: Math.random(),
                width: 0.14 + Math.random() * 0.28,
                height: 0.03 + Math.random() * 0.07,
                speed: 0.015 + Math.random() * 0.03,
                alpha: 0.045 + Math.random() * 0.07,
                tilt: -0.36 + Math.random() * 0.72,
                hue: i % 2 === 0 ? "125,211,252" : "103,232,249"
            });
        }
        return list;
    }

    function getEventValue(event) {
        return Math.max(
            Number(event.reward) || 0,
            Number(event.score) || 0,
            Number(event.damage) || 0
        );
    }

    function isCatchEvent(event) {
        return event && (event.type === "hit" || event.type === "boss_kill" || event.type === "rogue_elite_kill");
    }

    function makeEventLabel(event) {
        if (event.type === "rogue_event_warning") {
            return event.message || "\u5f3a\u5316\u5b9d\u7bb1\u5373\u5c06\u51fa\u73b0";
        }
        if (event.type === "rogue_elite_spawn") {
            return event.message || "\u5f3a\u5316\u5b9d\u7bb1\u9c7c\u51fa\u73b0";
        }
        if (event.type === "rogue_elite_hit") {
            return (event.playerName || "\u73a9\u5bb6") + " \u547d\u4e2d\u5b9d\u7bb1 -" + (event.damage || 0);
        }
        if (event.type === "rogue_elite_kill") {
            return (event.playerName || "\u73a9\u5bb6") + " \u51fb\u7834\u5f3a\u5316\u5b9d\u7bb1 +" + (event.reward || 0);
        }
        if (event.type === "rogue_choice") {
            return (event.playerName || "\u73a9\u5bb6") + " " + ((event.trigger === "chest" || event.trigger === "event_chest") ? "\u6389\u843d\u5f3a\u5316\u5b9d\u7bb1" : "\u5347\u7ea7\u5f3a\u5316");
        }
        if (event.type === "rogue_buff") {
            return (event.playerName || "\u73a9\u5bb6") + " \u83b7\u5f97 " + (event.buffName || "\u5f3a\u5316") + (event.stack > 1 ? (" x" + event.stack) : "");
        }
        if (event.type === "rogue_chest") {
            return (event.playerName || "\u73a9\u5bb6") + " \u6389\u843d\u5f3a\u5316\u5b9d\u7bb1";
        }
        var name = event.playerName || "玩家";
        if (event.type === "boss_kill") {
            return name + " 击杀 " + (event.bossName || "Boss") + " +" + (event.reward || 0);
        }
        if (event.type === "boss_mvp") {
            return "MVP " + name + " +" + (event.reward || 0);
        }
        if (event.type === "boss_drop") {
            return name + " 获得 " + (event.dropName || "稀有掉落") + " +" + (event.reward || 0);
        }
        if (event.type === "boss_hit") {
            return name + " 命中Boss -" + (event.damage || 0);
        }
        return name + " 捕获 +" + (event.reward || 0);
    }

    function hexToRgb(color) {
        var text = String(color || "").trim();
        var match = /^#([0-9a-fA-F]{6})$/.exec(text);
        if (!match) {
            return null;
        }
        var value = parseInt(match[1], 16);
        return {
            r: (value >> 16) & 255,
            g: (value >> 8) & 255,
            b: value & 255
        };
    }

    function colorWithAlpha(color, alpha) {
        var rgb = hexToRgb(color);
        if (!rgb) {
            return color || "rgba(255,255,255," + alpha + ")";
        }
        return "rgba(" + rgb.r + "," + rgb.g + "," + rgb.b + "," + alpha + ")";
    }

    function getEventSkinColor(event, fallback) {
        return event && (event.killEffectColor || event.skinAccentColor || event.skinGlowColor) || fallback || "#facc15";
    }

    function getRogueRarityLabel(rarity) {
        if (rarity === "epic") {
            return "\u53f2\u8bd7";
        }
        if (rarity === "rare") {
            return "\u7a00\u6709";
        }
        return "\u666e\u901a";
    }

    function getRogueBuffIcon(buff) {
        var id = typeof buff === "string" ? buff : (buff && buff.id);
        var icon = buff && buff.icon;
        if (icon) {
            return icon;
        }
        var icons = {
            cheap_shot: "-%",
            golden_net: "$",
            rapid_shells: ">>",
            wide_net: "O",
            boss_hunter: "B",
            tide_harvester: "~",
            lucky_chest: "?"
        };
        return icons[id] || "*";
    }

    function getSkinAudioProfile(skinId, feedStyle) {
        var key = String(feedStyle || skinId || "classic").toLowerCase();
        if (key.indexOf("neon") >= 0) {
            return { rateOffset: 0.12, shotFreq: 820, hitFreq: 760, endFreq: 1180, wave: "square" };
        }
        if (key.indexOf("gold") >= 0 || key.indexOf("royal") >= 0) {
            return { rateOffset: -0.08, shotFreq: 420, hitFreq: 520, endFreq: 920, wave: "triangle" };
        }
        if (key.indexOf("coral") >= 0) {
            return { rateOffset: 0.04, shotFreq: 560, hitFreq: 440, endFreq: 680, wave: "sine" };
        }
        if (key.indexOf("violet") >= 0 || key.indexOf("star") >= 0) {
            return { rateOffset: -0.02, shotFreq: 660, hitFreq: 640, endFreq: 1080, wave: "sine" };
        }
        return { rateOffset: 0, shotFreq: 520, hitFreq: 520, endFreq: 720, wave: "triangle" };
    }

    function getClientId() {
        var id = localStorage.getItem(CLIENT_KEY);
        if (!id) {
            id = "client_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
            localStorage.setItem(CLIENT_KEY, id);
        }
        return id;
    }

    function getAccountToken() {
        return localStorage.getItem(ACCOUNT_TOKEN_KEY) || "";
    }

    function setAccountToken(token) {
        if (token) {
            localStorage.setItem(ACCOUNT_TOKEN_KEY, token);
        } else {
            localStorage.removeItem(ACCOUNT_TOKEN_KEY);
        }
    }

    function normalizeRoomId(value) {
        var normalized = String(value || DEFAULT_ROOM_ID)
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "")
            .slice(0, 32);
        return normalized || DEFAULT_ROOM_ID;
    }

    function getRoomIdFromLocation() {
        var params = new URLSearchParams(window.location.search || "");
        return normalizeRoomId(params.get("roomId") || params.get("room") || DEFAULT_ROOM_ID);
    }

    function getRoomPasswordKey(roomId) {
        return ROOM_PASSWORD_KEY + ":" + normalizeRoomId(roomId);
    }

    function getStoredRoomPassword(roomId) {
        var scoped = localStorage.getItem(getRoomPasswordKey(roomId));
        if (scoped) {
            return scoped;
        }
        return normalizeRoomId(roomId) === DEFAULT_ROOM_ID ? (localStorage.getItem(ROOM_PASSWORD_KEY) || "") : "";
    }

    function storeRoomPassword(roomId, password) {
        var normalized = String(password || "").trim().slice(0, 24);
        var key = getRoomPasswordKey(roomId);
        if (normalized) {
            localStorage.setItem(key, normalized);
        } else {
            localStorage.removeItem(key);
            if (normalizeRoomId(roomId) === DEFAULT_ROOM_ID) {
                localStorage.removeItem(ROOM_PASSWORD_KEY);
            }
        }
        return normalized;
    }

    function buildWsUrl(path) {
        var protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        return protocol + "//" + window.location.host + path;
    }

    function requestJson(url, options) {
        return fetch(url, options).then(function (response) {
            return response.json().then(function (data) {
                if (!response.ok || data.ok === false) {
                    var error = new Error(data.message || ("请求失败：" + response.status));
                    error.status = response.status;
                    error.code = data.code || null;
                    error.data = data;
                    throw error;
                }
                return data;
            });
        });
    }

    function postJson(url, payload) {
        return requestJson(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload || {})
        });
    }

    function loadResources(url) {
        return requestJson(url).then(function (manifest) {
            var images = {};
            var keys = Object.keys(manifest);
            var remain = keys.length;
            return new Promise(function (resolve, reject) {
                if (!remain) {
                    resolve(images);
                    return;
                }
                keys.forEach(function (key) {
                    var image = new Image();
                    image.onload = function () {
                        remain -= 1;
                        if (remain === 0) {
                            resolve(images);
                        }
                    };
                    image.onerror = function () {
                        reject(new Error("资源加载失败：" + manifest[key]));
                    };
                    image.src = manifest[key];
                    images[key] = image;
                });
            });
        });
    }

    function RoomClient(options) {
        this.canvas = $(options.canvasId);
        this.ctx = this.canvas.getContext("2d");
        this.resourcesUrl = options.resourcesUrl || "R.txt";
        this.playerName = options.playerName || "玩家";
        this.roomId = normalizeRoomId(options.roomId || getRoomIdFromLocation());
        this.clientId = getClientId();
        this.playerId = null;
        this.images = {};
        this.state = null;
        this.connected = false;
        this.transport = "http";
        this.statusText = "连接中";
        this.hintText = "";
        this.accountHint = "";
        this.tasks = null;
        this.taskHint = "";
        this.lastTaskRefreshAt = 0;
        this.lastPanelUpdateAt = 0;
        this.lastPanelSignature = "";
        this.lastEventPacingSignature = "";
        this.accountToken = getAccountToken();
        this.roomPassword = getStoredRoomPassword(this.roomId);
        this.account = null;
        this.leaderboard = [];
        this.matches = [];
        this.skins = [];
        this.cannonLevel = 1;
        this.lastAimAt = 0;
        this.pollTimer = null;
        this.metaTimer = null;
        this.ws = null;
        this.wsFallbackStarted = false;
        this.forceGuestJoin = false;
        this.pointerDown = false;
        this.accountDrawerOpen = false;
        this.seenEventIds = {};
        this.seenEventOrder = [];
        this.seenBulletIds = {};
        this.seenBulletOrder = [];
        this.lastRemoteShotSoundAt = 0;
        this.lastRemoteHitSoundAt = 0;
        this.lastRenderAt = 0;
        this.renderFrameMs = 1000 / 60;
        this.perfMetrics = {
            samples: new Array(120),
            sampleCount: 0,
            sampleIndex: 0,
            frames: 0,
            windowStartedAt: performance.now(),
            fps: 0,
            averageRenderMs: 0,
            p95RenderMs: 0,
            maxRenderMs: 0
        };
        this.currentFrameNow = 0;
        this.currentFrameWallNow = 0;
        this.currentServerNow = 0;
        this.hasSeenSnapshot = false;
        this.hudElements = null;
        this.lastHudState = null;
        this.rewardFeedListEl = null;
        this.rewardFeedSignature = "";
        this.rewardFeedDirty = true;
        this.nextRewardFeedExpiryAt = 0;
        this.rewardFeed = [];
        this.lastRewardFeedRender = 0;
        this.waterBubbles = createAmbientBubbles(28);
        this.currentBands = createCurrentBands(7);
        this.combo = { count: 0, lastAt: 0, pulseUntil: 0 };
        this.activeRogueChoiceId = null;
        this.rogueSelectedBuffId = null;
        this.bossKillSummary = null;
        this.dismissedBossKillSummaryIds = {};
        this.dropFlights = [];
        this.dropFlightIds = {};
        this.skinCeremony = null;
        this.banner = null;
        this.flashUntil = 0;
        this.flashStartedAt = 0;
        this.flashDuration = 0;
        this.flashPower = 0;
        this.flashColor = "255,255,255";
        this.shakeUntil = 0;
        this.shakeStartedAt = 0;
        this.shakeDuration = 0;
        this.shakePower = 0;
        this.freezeUntil = 0;
        this.freezeState = null;
        this.sound = window.SoundManager ? new SoundManager() : null;
        this.music = window.MusicManager ? new MusicManager({
            config: {
                bgmTrack: localStorage.getItem("fishjoy_bgm_track") || (window.GameConfig ? GameConfig.get().bgmTrack : "") || "reef"
            },
            senceNumber: 1
        }) : null;
        this.audioStarted = false;
        this.running = false;
        this.activeWebs = [];
        this.activeCoins = [];
        this.activePopups = [];
        this.trauma = 0;
        this.lastShakeNow = 0;
        this.causticRays = [
            { x: 0.15, width: 90, tilt: -0.22, speed: 0.8, alpha: 0.08 },
            { x: 0.35, width: 130, tilt: -0.18, speed: 1.1, alpha: 0.12 },
            { x: 0.62, width: 110, tilt: -0.25, speed: 0.9, alpha: 0.10 },
            { x: 0.82, width: 140, tilt: -0.19, speed: 1.2, alpha: 0.09 }
        ];
        this.lockedTargetFishId = null;
        this.feverEnergy = 0;
        this.feverActiveUntil = 0;
        this.waterRipples = [];
        this.planktons = [];
        for (var p = 0; p < 32; p += 1) {
            this.planktons.push({
                x: Math.random(),
                y: Math.random(),
                radius: 0.8 + Math.random() * 1.8,
                driftSpeed: 0.008 + Math.random() * 0.015,
                pulseSpeed: 0.002 + Math.random() * 0.003,
                offset: Math.random() * Math.PI * 2,
                color: p % 2 === 0 ? "rgba(56, 189, 248," : "rgba(52, 211, 153,"
            });
        }
    }

    RoomClient.prototype.start = function () {
        var self = this;
        this.bindEvents();
        this.updateAudioControls();
        this.running = true;
        this.renderLoop();
        window.render_game_to_text = function () {
            return JSON.stringify(self.toTextState());
        };
        window.advanceTime = function () {
            self.render();
        };
        this.setStatus("加载资源");
        loadResources(this.resourcesUrl)
            .then(function (images) {
                self.images = images;
                self.refreshAccount();
                self.refreshMeta();
                self.startMetaPolling();
                return self.join();
            })
            .catch(function (error) {
                self.connected = false;
                self.setStatus(error.message || "同房连接失败");
            });
    };

    RoomClient.prototype.join = function () {
        if (window.WebSocket) {
            return this.connectWebSocket();
        }
        return this.joinHttp();
    };

    RoomClient.prototype.joinHttp = function () {
        var self = this;
        this.setStatus("进入房间");
        this.transport = "http";
        return postJson("/api/room/join", {
            roomId: this.roomId,
            clientId: this.clientId,
            name: this.playerName,
            token: this.accountToken,
            guest: this.forceGuestJoin,
            roomPassword: this.roomPassword
        }).then(function (data) {
            self.forceGuestJoin = false;
            self.playerId = data.playerId;
            self.connected = true;
            self.applyState(data.state);
            self.setStatus("同房中 / 轮询");
            self.startPolling();
        }).catch(function (error) {
            self.handleJoinError(error);
        });
    };

    RoomClient.prototype.startPolling = function () {
        var self = this;
        if (this.transport === "ws") {
            return;
        }
        if (this.pollTimer) {
            clearInterval(this.pollTimer);
        }
        this.pollTimer = setInterval(function () {
            if (!self.playerId) {
                return;
            }
            requestJson("/api/room/state?roomId=" + encodeURIComponent(self.roomId) + "&playerId=" + encodeURIComponent(self.playerId))
                .then(function (data) {
                    self.connected = true;
                    self.applyState(data.state);
                    self.setStatus("同房中 / 轮询");
                })
                .catch(function (error) {
                    self.connected = false;
                    self.setStatus(error.message || "连接断开");
                });
        }, 160);
    };

    RoomClient.prototype.stopPolling = function () {
        if (this.pollTimer) {
            clearInterval(this.pollTimer);
            this.pollTimer = null;
        }
    };

    RoomClient.prototype.connectWebSocket = function () {
        var self = this;
        this.stopPolling();
        this.closeWebSocket();
        this.transport = "ws";
        this.wsFallbackStarted = false;
        this.setStatus("连接 WebSocket");
        return new Promise(function (resolve, reject) {
            var settled = false;
            var socket = new WebSocket(buildWsUrl("/ws/room"));
            var fallbackTimer = setTimeout(function () {
                if (!settled) {
                    settled = true;
                    self.closeWebSocket();
                    reject(new Error("WebSocket 连接超时"));
                }
            }, 2500);
            self.ws = socket;
            socket.onopen = function () {
                self.sendWs({
                    type: "join",
                    roomId: self.roomId,
                    clientId: self.clientId,
                    name: self.playerName,
                    token: self.accountToken,
                    guest: self.forceGuestJoin,
                    roomPassword: self.roomPassword
                });
            };
            socket.onmessage = function (event) {
                var wsData = null;
                try {
                    wsData = JSON.parse(event.data);
                } catch (error) {}
                if (!settled && wsData && wsData.type === "error") {
                    self.handleWsMessage(event.data);
                    settled = true;
                    clearTimeout(fallbackTimer);
                    var joinError = new Error(wsData.message || "进入房间失败");
                    joinError.code = wsData.code || null;
                    joinError.status = wsData.status || 0;
                    reject(joinError);
                    return;
                }
                self.handleWsMessage(event.data);
                if (!settled && self.playerId) {
                    settled = true;
                    clearTimeout(fallbackTimer);
                    resolve();
                }
            };
            socket.onerror = function () {
                if (!settled) {
                    settled = true;
                    clearTimeout(fallbackTimer);
                    reject(new Error("WebSocket 不可用"));
                }
            };
            socket.onclose = function () {
                if (!settled) {
                    settled = true;
                    clearTimeout(fallbackTimer);
                    reject(new Error("WebSocket 已断开"));
                    return;
                }
                self.connected = false;
                self.setStatus("WebSocket 断开");
                if (!self.wsFallbackStarted) {
                    self.wsFallbackStarted = true;
                    self.joinHttp();
                }
            };
        }).catch(function (error) {
            if (error && error.code === "ROOM_PASSWORD_REQUIRED") {
                self.handleJoinError(error);
                return;
            }
            self.transport = "http";
            self.wsFallbackStarted = true;
            return self.joinHttp();
        });
    };

    RoomClient.prototype.closeWebSocket = function () {
        if (this.ws) {
            this.ws.onopen = null;
            this.ws.onmessage = null;
            this.ws.onerror = null;
            this.ws.onclose = null;
            if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
                this.ws.close();
            }
            this.ws = null;
        }
    };

    RoomClient.prototype.sendWs = function (payload) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
            return false;
        }
        this.ws.send(JSON.stringify(payload));
        return true;
    };

    RoomClient.prototype.handleWsMessage = function (text) {
        var data;
        try {
            data = JSON.parse(text);
        } catch (error) {
            this.hintText = "WebSocket 数据错误";
            this.updateHud();
            return;
        }
        if (data.type === "joined") {
            this.forceGuestJoin = false;
            this.roomId = normalizeRoomId(data.roomId || this.roomId);
            this.playerId = data.playerId;
            this.connected = true;
            this.transport = "ws";
            this.applyState(data.state);
            this.setStatus("同房中 / WebSocket");
            return;
        }
        if (data.type === "state" && data.state) {
            this.connected = true;
            this.applyState(data.state);
            this.setStatus("同房中 / WebSocket");
            return;
        }
        if (data.type === "actionResult") {
            if (data.state) {
                this.applyState(data.state);
            }
            if (data.message) {
                this.hintText = data.message;
                this.updateHud();
            }
            return;
        }
        if (data.type === "error") {
            this.hintText = data.message || "WebSocket 错误";
            if (data.code === "ROOM_PASSWORD_REQUIRED") {
                this.setStatus("需要房间口令");
            }
            this.updateHud();
        }
    };

    RoomClient.prototype.handleJoinError = function (error) {
        this.connected = false;
        if (error && error.code === "ROOM_PASSWORD_REQUIRED") {
            this.setStatus("需要房间口令");
            this.hintText = error.message || "房间需要口令";
            if ($("roomPasswordInput")) {
                $("roomPasswordInput").focus();
            }
        } else {
            this.setStatus((error && error.message) || "请用 node server.js 打开同房页面");
            this.hintText = (error && error.message) || "";
        }
        this.updateHud();
        this.updateRoomMeta();
    };

    RoomClient.prototype.applyState = function (state) {
        this.state = state;
        this.lastStateReceivedAt = performance.now();
        if (state && state.roomId) {
            this.roomId = normalizeRoomId(state.roomId);
        }
        if (state && Object.prototype.hasOwnProperty.call(state, "account")) {
            this.account = state.account;
        }
        var me = this.getMe();
        if (me) {
            this.cannonLevel = me.cannonLevel || this.cannonLevel;
            this.hintText = me.message || "";
        }
        this.processNewBullets(state);
        this.processSnapshotEvents(state);
        this.syncBossKillSummary(state);
        this.updateHud();
        this.updateRoomMeta();
        var occupancy = state && state.occupancy ? state.occupancy : {};
        var room = state && state.room ? state.room : {};
        var rogueChoice = me && me.rogue ? me.rogue.pendingChoice : null;
        var signature = [
            room.phase || "",
            room.roundNo || 0,
            room.hostId || "",
            occupancy.seated || 0,
            occupancy.onlineSeated || 0,
            occupancy.spectators || 0,
            occupancy.bots || 0,
            rogueChoice ? rogueChoice.id : ""
        ].join("|");
        var now = performance.now();
        var shouldUpdatePanels = !this.lastPanelUpdateAt
            || signature !== this.lastPanelSignature
            || now - this.lastPanelUpdateAt >= 200;
        if (shouldUpdatePanels) {
            this.lastPanelUpdateAt = now;
            this.lastPanelSignature = signature;
            this.updateAccountPanel();
            this.updateSeatLegend();
            this.updateScoreboard();
            this.updateSettlement();
            this.updateRogueHud();
            this.updateRogueChoicePanel();
            this.updateEventPacingPanel();
        }
    };

    RoomClient.prototype.rememberId = function (map, order, id, limit) {
        if (!id) {
            return false;
        }
        if (map[id]) {
            return false;
        }
        map[id] = true;
        order.push(id);
        while (order.length > limit) {
            delete map[order.shift()];
        }
        return true;
    };

    RoomClient.prototype.ensureAudioStarted = function () {
        if (this.audioStarted) {
            return;
        }
        this.audioStarted = true;
        if (this.music) {
            this.music.play();
        }
    };

    RoomClient.prototype.processNewBullets = function (state) {
        var bullets = state && state.bullets ? state.bullets : [];
        if (!this.hasSeenSnapshot) {
            for (var i = 0; i < bullets.length; i += 1) {
                this.rememberId(this.seenBulletIds, this.seenBulletOrder, bullets[i].id, 240);
            }
            this.hasSeenSnapshot = true;
            return;
        }
        for (var b = 0; b < bullets.length; b += 1) {
            if (this.rememberId(this.seenBulletIds, this.seenBulletOrder, bullets[b].id, 240)) {
                var mine = bullets[b] && bullets[b].ownerId === this.playerId;
                var now = performance.now();
                if (mine || now - this.lastRemoteShotSoundAt > 140) {
                    if (!mine) {
                        this.lastRemoteShotSoundAt = now;
                    }
                    this.playShotSound(bullets[b]);
                }
            }
        }
    };

    RoomClient.prototype.processSnapshotEvents = function (state) {
        var events = state && state.recentEvents ? state.recentEvents : [];
        var now = state && state.serverTime ? state.serverTime : Date.now();
        var start = Math.max(0, events.length - 80);
        for (var i = start; i < events.length; i += 1) {
            var event = events[i];
            if (!event || !this.rememberId(this.seenEventIds, this.seenEventOrder, event.id, 220)) {
                continue;
            }
            var age = now - (Number(event.at) || now);
            if (age < -250 || age > EVENT_TTL) {
                continue;
            }
            this.handleEventFeedback(event, now);
        }
    };

    RoomClient.prototype.syncBossKillSummary = function (state) {
        var events = state && state.recentEvents ? state.recentEvents : [];
        var now = state && state.serverTime ? state.serverTime : Date.now();
        var latest = null;
        for (var i = 0; i < events.length; i += 1) {
            var event = events[i];
            if (!event || event.type !== "boss_kill" || this.dismissedBossKillSummaryIds[event.id]) {
                continue;
            }
            var age = now - (Number(event.at) || now);
            if (age < -250 || age > EVENT_TTL) {
                continue;
            }
            if (!latest || Number(event.at) > Number(latest.at)) {
                latest = event;
            }
        }
        if (latest && (!this.bossKillSummary || this.bossKillSummary.id !== latest.id)) {
            this.showBossKillSummary(latest);
        }
    };

    RoomClient.prototype.playShotSound = function (bullet) {
        if (!this.sound) {
            return;
        }
        var level = clamp(Number(bullet && bullet.type) || 1, 1, 7);
        var mine = bullet && bullet.ownerId === this.playerId;
        var profile = getSkinAudioProfile(bullet && bullet.ownerSkinId, bullet && bullet.feedStyle);
        var volume = (mine ? 0.34 : 0.12) + level * (mine ? 0.028 : 0.012);
        this.sound.play("shoot", volume, { rate: clamp(1.15 - level * 0.045 + profile.rateOffset, 0.72, 1.32) });
        if (mine) {
            this.sound.tone({
                frequency: profile.shotFreq + level * 12,
                endFrequency: Math.max(80, profile.shotFreq * 0.72),
                duration: 0.055,
                volume: 0.035 + level * 0.006,
                type: profile.wave
            });
        }
        if (level >= 6) {
            this.sound.play("cannon", mine ? 0.2 : 0.08, { rate: 0.95 });
        }
    };

    RoomClient.prototype.playEventSound = function (event, own) {
        if (!this.sound) {
            return;
        }
        var profile = getSkinAudioProfile(event.skinId, event.feedStyle);
        if (!own) {
            var remoteNow = performance.now();
            if (event.type === "hit") {
                var remoteValue = getEventValue(event);
                if (remoteValue < 180 || remoteNow - this.lastRemoteHitSoundAt < 220) {
                    return;
                }
                this.lastRemoteHitSoundAt = remoteNow;
            } else if (event.type === "boss_hit" || event.type === "rogue_elite_hit") {
                if (remoteNow - this.lastRemoteHitSoundAt < 220) {
                    return;
                }
                this.lastRemoteHitSoundAt = remoteNow;
            } else if (event.type === "rogue_choice" || event.type === "rogue_buff" || event.type === "rogue_chest") {
                return;
            }
        }
        if (event.type === "rogue_elite_kill") {
            this.sound.play("coin", own ? 0.68 : 0.3, { rate: 1.16 });
            this.sound.tone({ frequency: 520, endFrequency: 980, duration: 0.26, volume: own ? 0.18 : 0.08, type: "triangle" });
            this.sound.tone({ frequency: 210, endFrequency: 130, duration: 0.16, volume: own ? 0.1 : 0.04, type: "square" });
            return;
        }
        if (event.type === "rogue_elite_spawn" || event.type === "rogue_event_warning") {
            this.sound.tone({ frequency: event.type === "rogue_elite_spawn" ? 480 : 320, endFrequency: event.type === "rogue_elite_spawn" ? 760 : 420, duration: 0.2, volume: 0.12, type: "triangle" });
            return;
        }
        if (event.type === "rogue_elite_hit") {
            this.sound.tone({ frequency: own ? 260 : 210, endFrequency: 150, duration: 0.1, volume: own ? 0.13 : 0.05, type: "square" });
            return;
        }
        if (event.type === "boss_kill") {
            this.sound.play("coin", 0.72, { rate: clamp(0.82 + profile.rateOffset, 0.72, 1.18) });
            this.sound.tone({ frequency: 92, endFrequency: 54, duration: 0.34, volume: 0.32, type: "sawtooth" });
            this.sound.tone({ frequency: profile.hitFreq, endFrequency: profile.endFreq, duration: 0.24, volume: 0.16, type: profile.wave });
            return;
        }
        if (event.type === "boss_mvp" || event.type === "boss_drop") {
            this.sound.play("coin", 0.58, { rate: event.type === "boss_drop" ? 1.22 : 0.95 });
            this.sound.tone({ frequency: event.type === "boss_drop" ? 660 : 520, endFrequency: 980, duration: 0.24, volume: 0.14, type: "triangle" });
            return;
        }
        if (event.type === "task_complete") {
            this.sound.play("coin", 0.48, { rate: 1.16 });
            this.sound.tone({ frequency: 520, endFrequency: 820, duration: 0.16, volume: 0.12, type: "triangle" });
            return;
        }
        if (event.type === "rogue_choice" || event.type === "rogue_chest") {
            this.sound.play("coin", own ? 0.44 : 0.16, { rate: event.type === "rogue_chest" ? 0.92 : 1.08 });
            this.sound.tone({ frequency: 360, endFrequency: 620, duration: 0.18, volume: own ? 0.13 : 0.05, type: "triangle" });
            return;
        }
        if (event.type === "rogue_buff") {
            this.sound.play("coin", own ? 0.56 : 0.18, { rate: 1.24 });
            this.sound.tone({ frequency: 620, endFrequency: 1040, duration: 0.22, volume: own ? 0.16 : 0.06, type: "sine" });
            return;
        }
        if (event.type === "boss_spawn" || event.type === "boss_skill" || event.type === "boss_fish_tide" || event.type === "boss_phase" || event.type === "timed_fish_tide") {
            this.sound.tone({ frequency: event.type === "boss_phase" ? 190 : 140, endFrequency: event.type === "boss_phase" ? 92 : 84, duration: 0.36, volume: 0.16, type: "sawtooth" });
            return;
        }
        if (event.type === "boss_warning" || event.type === "timed_tide_warning") {
            this.sound.tone({ frequency: 300, endFrequency: 210, duration: 0.18, volume: 0.1, type: "square" });
            return;
        }
        if (event.type === "boss_hit") {
            this.sound.tone({ frequency: own ? 180 : 150, endFrequency: 110, duration: 0.1, volume: own ? 0.16 : 0.05, type: "square" });
            return;
        }
        if (event.type === "hit") {
            var value = getEventValue(event);
            this.sound.play("hit", own ? 0.45 : 0.12, { rate: clamp((value >= 140 ? 0.84 : 1.08) + profile.rateOffset, 0.72, 1.28) });
            if (own || value >= 140) {
                this.sound.tone({
                    frequency: value >= 140 ? Math.max(160, profile.hitFreq * 0.72) : profile.hitFreq,
                    endFrequency: value >= 140 ? Math.max(120, profile.hitFreq * 0.46) : profile.endFreq,
                    duration: 0.14,
                    volume: own ? 0.13 : 0.05,
                    type: profile.wave
                });
            }
        }
    };

    RoomClient.prototype.triggerShake = function (power, duration) {
        var now = performance.now();
        if (now > this.shakeUntil || power >= this.shakePower) {
            this.shakeStartedAt = now;
            this.shakeDuration = Math.max(80, duration || 260);
            this.shakePower = power;
            this.shakeUntil = now + this.shakeDuration;
            return;
        }
        this.shakeUntil = Math.max(this.shakeUntil, now + Math.max(80, duration || 220));
    };

    RoomClient.prototype.triggerFreeze = function (duration) {
        if (!this.state || duration <= 0) {
            return;
        }
        var until = performance.now() + duration;
        if (until > this.freezeUntil) {
            this.freezeState = cloneState(this.state);
            this.freezeUntil = until;
        }
    };

    RoomClient.prototype.triggerFlash = function (color, power, duration) {
        var now = performance.now();
        this.flashStartedAt = now;
        this.flashDuration = Math.max(80, duration || 260);
        this.flashPower = clamp(power || 0.18, 0, 0.55);
        this.flashColor = color || "255,255,255";
        this.flashUntil = now + this.flashDuration;
    };

    RoomClient.prototype.showBanner = function (text, kind, duration) {
        this.banner = {
            text: text,
            kind: kind || "gold",
            startedAt: performance.now(),
            duration: Math.max(700, duration || 1800)
        };
    };

    RoomClient.prototype.pushRewardFeed = function (event, kind) {
        this.rewardFeed.unshift({
            id: event.id,
            text: makeEventLabel(event),
            kind: kind || event.type,
            feedStyle: event.feedStyle || "clean",
            color: getEventSkinColor(event, this.getEventPlayerColor(event)),
            at: performance.now()
        });
        this.rewardFeed = this.rewardFeed.slice(0, 6);
        this.rewardFeedDirty = true;
        this.updateRewardFeed(this.currentFrameNow || performance.now());
    };

    RoomClient.prototype.showBossKillSummary = function (event) {
        if (!event || event.type !== "boss_kill") {
            return;
        }
        delete this.dismissedBossKillSummaryIds[event.id];
        this.bossKillSummary = {
            id: event.id,
            bossName: event.bossName || "Boss",
            killerName: event.playerName || "玩家",
            killerId: event.playerId || null,
            reward: Math.max(0, Math.round(Number(event.reward) || 0)),
            score: Math.max(0, Math.round(Number(event.score) || 0)),
            mvp: event.mvp || null,
            drop: event.drop || null,
            ranking: (event.damageRanking || []).slice(0, 4),
            startedAt: performance.now(),
            duration: 5400
        };
    };

    RoomClient.prototype.addDropFlight = function (event) {
        if (!event || !event.playerId || this.dropFlightIds[event.id]) {
            return;
        }
        this.dropFlightIds[event.id] = true;
        this.dropFlights.push({
            id: event.id,
            playerId: event.playerId,
            playerName: event.playerName || "玩家",
            dropName: event.dropName || (event.drop && event.drop.name) || "稀有掉落",
            reward: Math.max(0, Math.round(Number(event.reward || (event.drop && event.drop.reward)) || 0)),
            x: Number(event.x) || this.canvas.width / 2,
            y: Number(event.y) || this.canvas.height / 2,
            startedAt: performance.now(),
            duration: 1250
        });
        while (this.dropFlights.length > 8) {
            var old = this.dropFlights.shift();
            delete this.dropFlightIds[old.id];
        }
    };

    RoomClient.prototype.updateCombo = function (event, own) {
        if (!own || !isCatchEvent(event)) {
            return;
        }
        var eventAt = Number(event.at) || Date.now();
        if (eventAt - this.combo.lastAt <= COMBO_WINDOW) {
            this.combo.count += 1;
        } else {
            this.combo.count = 1;
        }
        this.combo.lastAt = eventAt;
        this.combo.pulseUntil = performance.now() + 1500;
        this.feverEnergy = Math.min(100, (this.feverEnergy || 0) + 12 + (this.combo.count || 1) * 2);
        if (this.combo.count === 5 || this.feverEnergy >= 100) {
            var nowTime = performance.now();
            if (!this.feverActiveUntil || nowTime >= this.feverActiveUntil) {
                this.triggerFeverMode();
            }
        }
        if (this.combo.count === 3 || this.combo.count === 5 || this.combo.count === 10 || this.combo.count % 15 === 0) {
            this.showBanner(this.combo.count + " 连击", "combo", 1300);
            if (this.sound) {
                this.sound.tone({ frequency: 460 + this.combo.count * 18, endFrequency: 720 + this.combo.count * 20, duration: 0.18, volume: 0.16, type: "triangle" });
            }
        }
    };

    RoomClient.prototype.handleEventFeedback = function (event) {
        var own = event.playerId && event.playerId === this.playerId;
        var value = getEventValue(event);
        var fishType = Number(event.fishType) || 0;
        if (event.x != null && event.y != null) {
            var effectColor = getEventSkinColor(event, "#facc15");
            if (event.type === "hit" || event.type === "boss_hit" || event.type === "rogue_elite_hit") {
                this.addWebBurst(event.x, event.y, event.cannonLevel || (own ? this.cannonLevel : 1), effectColor);
            }
            if (isCatchEvent(event) || event.type === "boss_kill" || event.type === "rogue_elite_kill") {
                this.addCoinFlightBurst(event);
            }
            this.addSpringPopup(event);
        }
        if (isCatchEvent(event)) {
            this.updateCombo(event, own);
            if (own || event.type === "boss_kill" || event.type === "rogue_elite_kill" || value >= 180 || fishType >= 10) {
                this.pushRewardFeed(event, event.type === "boss_kill" ? "boss" : (event.type === "rogue_elite_kill" ? "rogue" : (value >= 140 || fishType >= 9 ? "rare" : "hit")));
            }
        }
        if (own && (event.type === "rogue_buff" || event.type === "rogue_chest")) {
            this.pushRewardFeed(event, event.type);
        }
        if (own && (isCatchEvent(event) || event.type === "boss_hit" || event.type === "task_complete")) {
            this.scheduleTaskRefresh();
        }
        if (event.type === "hit") {
            var strong = value >= 140 || fishType >= 8;
            this.addTrauma(own ? (strong ? 0.38 : 0.16) : 0.08);
            if (own) {
                this.triggerShake(strong ? 12 : 6, strong ? 360 : 180);
            }
            if (own && strong) {
                this.triggerFreeze(85);
                this.triggerFlash("255,235,160", 0.14, 220);
            }
        } else if (event.type === "boss_hit") {
            this.addTrauma(own ? 0.28 : 0.12);
            if (own) {
                this.triggerShake(8, 170);
            }
        } else if (event.type === "boss_kill") {
            this.addTrauma(own ? 0.95 : 0.65);
            this.showBossKillSummary(event);
            this.triggerFreeze(150);
            this.triggerShake(24, 720);
            this.triggerFlash("255,245,190", 0.34, 520);
            this.showBanner(makeEventLabel(event), "boss", 2600);
            if (this.music) {
                this.music.duck(0.72, 1700);
            }
        } else if (event.type === "boss_mvp" || event.type === "boss_drop") {
            this.addTrauma(own ? 0.35 : 0.18);
            if (event.type === "boss_drop") {
                this.addDropFlight(event);
            }
            this.pushRewardFeed(event, event.type);
            this.triggerShake(10, 280);
            this.showBanner(makeEventLabel(event), event.type, 1900);
        } else if (event.type === "task_complete") {
            if (own) {
                this.refreshTasks();
            }
            this.triggerShake(7, 220);
            this.triggerFlash("250,204,21", 0.11, 260);
            this.showBanner((event.taskName || "\u6bcf\u65e5\u4efb\u52a1") + " \u5b8c\u6210", "task", 1700);
        } else if (event.type === "rogue_choice") {
            if (own) {
                this.triggerShake(9, 260);
                this.triggerFlash("125,211,252", 0.12, 280);
                this.showBanner(event.message || "\u9009\u62e9\u4e00\u9879\u5f3a\u5316", "rogue", 1600);
            }
        } else if (event.type === "rogue_buff") {
            if (own) {
                this.triggerShake(10, 260);
                this.triggerFlash("167,139,250", 0.15, 300);
                this.showBanner(makeEventLabel(event), "rogue", 1600);
            }
        } else if (event.type === "rogue_chest") {
            if (own) {
                this.triggerShake(12, 300);
                this.triggerFlash("250,204,21", 0.14, 300);
                this.showBanner(makeEventLabel(event), "rogue", 1600);
            }
        } else if (event.type === "rogue_event_warning") {
            this.triggerShake(5, 180);
            this.showBanner(makeEventLabel(event), "rogue", 1600);
        } else if (event.type === "rogue_elite_spawn") {
            this.triggerShake(10, 340);
            this.triggerFlash("250,204,21", 0.12, 320);
            this.showBanner(makeEventLabel(event), "rogue", 1800);
            if (this.music) {
                this.music.duck(0.82, 900);
            }
        } else if (event.type === "rogue_elite_hit") {
            if (own) {
                this.triggerShake(7, 160);
            }
        } else if (event.type === "rogue_elite_kill") {
            this.triggerFreeze(105);
            this.triggerShake(own ? 18 : 10, 520);
            this.triggerFlash("250,204,21", own ? 0.24 : 0.12, 420);
            this.showBanner(makeEventLabel(event), "rogue", 2200);
            if (this.music) {
                this.music.duck(0.74, 1300);
            }
        } else if (event.type === "boss_spawn") {
            this.triggerShake(14, 520);
            this.triggerFlash("120,210,255", 0.18, 420);
            this.showBanner(event.message || "Boss 出现", "boss", 1800);
            if (this.music) {
                this.music.duck(0.78, 1500);
            }
        } else if (event.type === "boss_phase") {
            this.triggerFreeze(Number(event.phase) >= 3 ? 120 : 80);
            this.triggerShake(Number(event.phase) >= 3 ? 20 : 15, Number(event.phase) >= 3 ? 680 : 480);
            this.triggerFlash(Number(event.phase) >= 3 ? "255,160,130" : "255,220,130", Number(event.phase) >= 3 ? 0.28 : 0.2, 440);
            this.showBanner(event.message || "Boss 阶段变化", Number(event.phase) >= 3 ? "rage" : "phase", 2100);
            if (this.music) {
                this.music.duck(0.72, 1500);
            }
        } else if (event.type === "boss_warning" || event.type === "timed_tide_warning") {
            this.triggerShake(7, 260);
            this.showBanner(event.message || "Boss 正在蓄力", "warning", 1200);
        } else if (event.type === "boss_skill" || event.type === "boss_fish_tide" || event.type === "timed_fish_tide") {
            var tideEvent = event.type === "boss_fish_tide" || event.type === "timed_fish_tide";
            this.triggerShake(tideEvent ? 12 : 9, 430);
            this.showBanner(event.message || "Boss 技能", event.type === "boss_fish_tide" ? "tide" : "skill", 1600);
            if (this.music) {
                this.music.duck(0.82, 1200);
            }
        }
        this.playEventSound(event, own);
    };

    RoomClient.prototype.startMetaPolling = function () {
        var self = this;
        if (this.metaTimer) {
            clearInterval(this.metaTimer);
        }
        this.metaTimer = setInterval(function () {
            self.refreshMeta();
        }, 5000);
    };

    RoomClient.prototype.refreshMeta = function () {
        var self = this;
        requestJson("/api/leaderboard?limit=8")
            .then(function (data) {
                self.leaderboard = data.items || [];
                self.updateLeaderboard();
            })
            .catch(function () {});
        requestJson("/api/matches?limit=6")
            .then(function (data) {
                self.matches = data.items || [];
                self.updateMatches();
            })
            .catch(function () {});
        this.refreshSkins();
        this.refreshTasks();
    };

    RoomClient.prototype.refreshSkins = function () {
        var self = this;
        var query = this.accountToken ? ("?token=" + encodeURIComponent(this.accountToken)) : "";
        return requestJson("/api/shop/skins" + query)
            .then(function (data) {
                self.skins = data.shop && data.shop.items ? data.shop.items : [];
                if (data.shop && data.shop.account) {
                    self.account = data.shop.account;
                }
                self.updateSkinShop();
                self.updateAccountPanel();
                return self.skins;
            })
            .catch(function () {
                self.skins = [];
                self.updateSkinShop();
                return [];
            });
    };

    RoomClient.prototype.refreshTasks = function () {
        var self = this;
        if (!this.accountToken) {
            this.tasks = null;
            this.taskHint = "";
            this.updateTasks();
            return Promise.resolve(null);
        }
        return requestJson("/api/tasks?token=" + encodeURIComponent(this.accountToken))
            .then(function (data) {
                self.tasks = data.tasks || null;
                if (self.tasks && self.tasks.account) {
                    self.account = self.tasks.account;
                }
                self.taskHint = "";
                self.updateTasks();
                self.updateAccountPanel();
                return self.tasks;
            })
            .catch(function (error) {
                self.taskHint = error.message || "\u4efb\u52a1\u8bfb\u53d6\u5931\u8d25";
                self.updateTasks();
                return null;
            });
    };

    RoomClient.prototype.scheduleTaskRefresh = function () {
        var self = this;
        if (!this.accountToken) {
            return;
        }
        var now = performance.now();
        if (now - this.lastTaskRefreshAt < 700) {
            return;
        }
        this.lastTaskRefreshAt = now;
        setTimeout(function () {
            self.refreshTasks();
        }, 220);
    };

    RoomClient.prototype.claimTask = function (taskId) {
        var self = this;
        if (!this.accountToken) {
            this.taskHint = "\u8bf7\u5148\u767b\u5f55\u8d26\u53f7";
            this.updateTasks();
            return;
        }
        this.taskHint = "\u6b63\u5728\u9886\u53d6\u5956\u52b1";
        this.updateTasks();
        return postJson("/api/tasks/claim", {
            token: this.accountToken,
            taskId: taskId
        }).then(function (data) {
            self.tasks = data.tasks || null;
            if (self.tasks && self.tasks.account) {
                self.account = self.tasks.account;
            }
            self.taskHint = "\u5956\u52b1\u5df2\u5165\u8d26";
            self.showBanner("\u4efb\u52a1\u5956\u52b1\u5df2\u9886\u53d6", "task", 1500);
            self.triggerFlash("250,204,21", 0.12, 300);
            if (self.sound) {
                self.sound.play("coin", 0.54, { rate: 1.12 });
            }
            self.updateTasks();
            self.updateAccountPanel();
            self.refreshMeta();
            return self.join();
        }).catch(function (error) {
            self.taskHint = error.message || "\u9886\u53d6\u5931\u8d25";
            self.updateTasks();
        });
    };

    RoomClient.prototype.refreshAccount = function () {
        var self = this;
        if (!this.accountToken) {
            this.account = null;
            this.tasks = null;
            this.updateAccountPanel();
            this.updateTasks();
            return Promise.resolve(null);
        }
        return requestJson("/api/account/me?token=" + encodeURIComponent(this.accountToken))
            .then(function (data) {
                self.account = data.account || null;
                if (!self.account) {
                    self.accountToken = "";
                    setAccountToken("");
                    self.tasks = null;
                } else {
                    self.playerName = self.account.displayName || self.playerName;
                    if ($("roomNameInput")) {
                        $("roomNameInput").value = self.playerName;
                    }
                }
                self.updateAccountPanel();
                self.updateTasks();
                return self.account;
            })
            .catch(function () {
                self.accountHint = "账号状态读取失败";
                self.updateAccountPanel();
                return null;
            });
    };

    RoomClient.prototype.applyAccountLogin = function (data, text) {
        this.accountToken = data.token || "";
        setAccountToken(this.accountToken);
        this.account = data.account || null;
        if (this.account) {
            this.playerName = this.account.displayName || this.playerName;
            if ($("roomNameInput")) {
                $("roomNameInput").value = this.playerName;
            }
        }
        this.accountHint = text || "账号已登录";
        this.updateAccountPanel();
        this.refreshMeta();
        return this.join();
    };

    RoomClient.prototype.loginAccount = function () {
        var self = this;
        this.accountHint = "登录中";
        this.updateAccountPanel();
        return postJson("/api/account/login", {
            username: $("accountUsername") ? $("accountUsername").value : "",
            password: $("accountPassword") ? $("accountPassword").value : ""
        }).then(function (data) {
            return self.applyAccountLogin(data, "登录成功");
        }).catch(function (error) {
            self.accountHint = error.message || "登录失败";
            self.updateAccountPanel();
        });
    };

    RoomClient.prototype.registerAccount = function () {
        var self = this;
        this.accountHint = "注册中";
        this.updateAccountPanel();
        return postJson("/api/account/register", {
            username: $("accountUsername") ? $("accountUsername").value : "",
            password: $("accountPassword") ? $("accountPassword").value : "",
            displayName: $("accountDisplayName") ? $("accountDisplayName").value : ""
        }).then(function (data) {
            return self.applyAccountLogin(data, "注册成功，已进房");
        }).catch(function (error) {
            self.accountHint = error.message || "注册失败";
            self.updateAccountPanel();
        });
    };

    RoomClient.prototype.renameCurrentPlayer = function () {
        var self = this;
        var input = $("roomNameInput");
        var nextName = input && input.value ? input.value : this.playerName;
        if (!this.accountToken || !this.account) {
            this.playerName = nextName;
            return this.join();
        }
        this.accountHint = "改名中";
        this.updateAccountPanel();
        return postJson("/api/account/rename", {
            token: this.accountToken,
            displayName: nextName
        }).then(function (data) {
            self.account = data.account || self.account;
            self.playerName = self.account.displayName || nextName;
            self.accountHint = "昵称已保存";
            self.updateAccountPanel();
            return self.join();
        }).catch(function (error) {
            self.accountHint = error.message || "改名失败";
            self.updateAccountPanel();
        });
    };

    RoomClient.prototype.logoutAccount = function () {
        var self = this;
        var oldToken = this.accountToken;
        this.accountToken = "";
        setAccountToken("");
        this.account = null;
        this.tasks = null;
        this.forceGuestJoin = true;
        this.accountHint = "已退出账号";
        this.updateAccountPanel();
        this.updateTasks();
        if (oldToken) {
            postJson("/api/account/logout", { token: oldToken }).catch(function () {});
        }
        return this.join().then(function () {
            self.refreshMeta();
        });
    };

    RoomClient.prototype.buySkin = function (skinId) {
        var self = this;
        if (!this.accountToken) {
            this.accountHint = "请先登录账号";
            this.updateAccountPanel();
            return;
        }
        this.accountHint = "正在兑换皮肤";
        this.updateAccountPanel();
        return postJson("/api/shop/buySkin", {
            token: this.accountToken,
            skinId: skinId
        }).then(function (data) {
            self.skins = data.shop && data.shop.items ? data.shop.items : [];
            self.account = data.shop && data.shop.account ? data.shop.account : self.account;
            self.accountHint = "皮肤已装备";
            self.showSkinCeremony(skinId, "兑换成功");
            self.updateAccountPanel();
            self.updateSkinShop();
            self.refreshMeta();
            return self.join();
        }).catch(function (error) {
            self.accountHint = error.message || "兑换失败";
            self.updateAccountPanel();
        });
    };

    RoomClient.prototype.selectSkin = function (skinId) {
        var self = this;
        if (!this.accountToken) {
            this.accountHint = "请先登录账号";
            this.updateAccountPanel();
            return;
        }
        this.accountHint = "正在切换皮肤";
        this.updateAccountPanel();
        return postJson("/api/shop/selectSkin", {
            token: this.accountToken,
            skinId: skinId
        }).then(function (data) {
            self.skins = data.shop && data.shop.items ? data.shop.items : [];
            self.account = data.shop && data.shop.account ? data.shop.account : self.account;
            self.accountHint = "皮肤已切换";
            self.showSkinCeremony(skinId, "装备成功");
            self.updateAccountPanel();
            self.updateSkinShop();
            return self.join();
        }).catch(function (error) {
            self.accountHint = error.message || "切换失败";
            self.updateAccountPanel();
        });
    };

    RoomClient.prototype.getMe = function () {
        if (!this.state || !this.state.players) {
            return null;
        }
        for (var i = 0; i < this.state.players.length; i += 1) {
            if (this.state.players[i].id === this.playerId) {
                return this.state.players[i];
            }
        }
        return null;
    };

    RoomClient.prototype.findPlayer = function (playerId) {
        if (!this.state || !this.state.players) {
            return null;
        }
        for (var i = 0; i < this.state.players.length; i += 1) {
            if (this.state.players[i].id === playerId) {
                return this.state.players[i];
            }
        }
        return null;
    };

    RoomClient.prototype.getEventPlayerColor = function (event) {
        var player = event && event.playerId ? this.findPlayer(event.playerId) : null;
        if (event && event.killEffectColor) {
            return event.killEffectColor;
        }
        if (player && player.skin) {
            return player.skin.killEffectColor || player.skin.accentColor || player.color;
        }
        return player ? player.color : "#fde68a";
    };

    RoomClient.prototype.setStatus = function (text) {
        this.statusText = text;
        if ($("roomStatus")) {
            var tone = "idle";
            if (/WebSocket/.test(text)) {
                tone = "live";
            } else if (/\u8f6e\u8be2/.test(text)) {
                tone = "polling";
            } else if (/\u9700\u8981|\u65ad\u5f00|\u5931\u8d25|\u9519\u8bef/.test(text)) {
                tone = "alert";
            } else if (/\u8fde\u63a5|\u52a0\u8f7d|\u8fdb\u5165/.test(text)) {
                tone = "busy";
            }
            $("roomStatus").textContent = text;
            $("roomStatus").setAttribute("data-state", tone);
        }
    };

    RoomClient.prototype.setAccountDrawer = function (open) {
        this.accountDrawerOpen = !!open;
        if (document.body && document.body.classList) {
            document.body.classList.toggle("account-drawer-open", this.accountDrawerOpen);
        }
        if ($("accountDrawerBtn")) {
            $("accountDrawerBtn").setAttribute("aria-expanded", this.accountDrawerOpen ? "true" : "false");
        }
    };

    RoomClient.prototype.toggleAccountDrawer = function () {
        this.setAccountDrawer(!this.accountDrawerOpen);
    };

    RoomClient.prototype.getHudElements = function () {
        if (!this.hudElements) {
            this.hudElements = {
                roomPlayer: $("roomPlayer"),
                roomCoins: $("roomCoins"),
                roomNet: $("roomNet"),
                roomLevel: $("roomLevel"),
                roomHint: $("roomHint"),
                levelDownBtn: $("levelDownBtn"),
                levelUpBtn: $("levelUpBtn")
            };
        }
        return this.hudElements;
    };

    RoomClient.prototype.getRewardFeedListElement = function () {
        if (!this.rewardFeedListEl) {
            this.rewardFeedListEl = $("rewardFeedList");
        }
        return this.rewardFeedListEl;
    };

    RoomClient.prototype.updateHud = function () {
        var me = this.getMe();
        var netValue = Number(me ? me.net : 0) || 0;
        var hintText = this.hintText || "\u70b9\u51fb\u753b\u9762\u5f00\u706b\uff0c\u62a2\u540c\u4e00\u7fa4\u9c7c";
        var nextState = {
            playerText: me ? me.name + " / " + (me.isSpectator ? "瑙傛垬" : me.seatName) : this.playerName,
            coinsText: String(me ? me.coins : 0),
            netText: String(me ? ((netValue >= 0 ? "+" : "") + netValue) : 0),
            netTone: netValue > 0 ? "positive" : (netValue < 0 ? "negative" : "neutral"),
            levelText: String(this.cannonLevel),
            hintText: hintText,
            hintActive: !!this.hintText,
            levelDisabled: !!(me && me.isSpectator),
            levelTitle: me && me.isSpectator ? "瑙傛垬涓笉鑳借皟鐐彴" : ""
        };
        if (sameHudState(this.lastHudState, nextState)) {
            return;
        }
        var els = this.getHudElements();
        if (els.roomPlayer && (!this.lastHudState || this.lastHudState.playerText !== nextState.playerText)) {
            els.roomPlayer.textContent = nextState.playerText;
        }
        if (els.roomCoins && (!this.lastHudState || this.lastHudState.coinsText !== nextState.coinsText)) {
            els.roomCoins.textContent = nextState.coinsText;
        }
        if (els.roomNet && (!this.lastHudState || this.lastHudState.netText !== nextState.netText)) {
            els.roomNet.textContent = nextState.netText;
        }
        if (els.roomNet && (!this.lastHudState || this.lastHudState.netTone !== nextState.netTone)) {
            els.roomNet.className = "money net-value " + nextState.netTone;
        }
        if (els.roomLevel && (!this.lastHudState || this.lastHudState.levelText !== nextState.levelText)) {
            els.roomLevel.textContent = nextState.levelText;
        }
        if (els.roomHint && (!this.lastHudState || this.lastHudState.hintText !== nextState.hintText)) {
            els.roomHint.textContent = nextState.hintText;
        }
        if (els.roomHint && (!this.lastHudState || this.lastHudState.hintActive !== nextState.hintActive)) {
            els.roomHint.className = nextState.hintActive ? "hint active" : "hint";
        }
        if (els.levelDownBtn) {
            if (els.levelDownBtn.disabled !== nextState.levelDisabled) {
                els.levelDownBtn.disabled = nextState.levelDisabled;
            }
            if (els.levelDownBtn.title !== nextState.levelTitle) {
                els.levelDownBtn.title = nextState.levelTitle;
            }
        }
        if (els.levelUpBtn) {
            if (els.levelUpBtn.disabled !== nextState.levelDisabled) {
                els.levelUpBtn.disabled = nextState.levelDisabled;
            }
            if (els.levelUpBtn.title !== nextState.levelTitle) {
                els.levelUpBtn.title = nextState.levelTitle;
            }
        }
        this.lastHudState = nextState;
    };

    RoomClient.prototype.updateRogueHud = function () {
        var box = $("rogueHud");
        if (!box) {
            return;
        }
        var me = this.getMe();
        var rogue = me && me.rogue;
        if (!rogue || me.isSpectator) {
            box.className = "rogue-hud muted";
            box.textContent = "\u672c\u5c40\u5f3a\u5316\uff1a\u7b49\u5f85\u5f00\u5c40";
            return;
        }
        box.className = "rogue-hud";
        box.textContent = "";

        var head = document.createElement("div");
        head.className = "rogue-hud-head";
        var title = document.createElement("span");
        title.textContent = "\u5f3a\u5316 Lv." + rogue.level;
        head.appendChild(title);
        var xp = document.createElement("b");
        xp.textContent = rogue.xp + "/" + rogue.nextXp;
        head.appendChild(xp);
        box.appendChild(head);

        var progress = document.createElement("div");
        progress.className = "rogue-progress";
        var fill = document.createElement("i");
        fill.style.width = Math.max(0, Math.min(100, Math.round((Number(rogue.xp) || 0) * 100 / Math.max(1, Number(rogue.nextXp) || 1)))) + "%";
        progress.appendChild(fill);
        box.appendChild(progress);

        var buffs = document.createElement("div");
        buffs.className = "rogue-buffs";
        var list = rogue.buffs || [];
        if (!list.length) {
            buffs.textContent = "\u672a\u9009\u62e9\u5f3a\u5316";
        } else {
            list.slice(0, 4).forEach(function (buff) {
                var chip = document.createElement("span");
                chip.className = "rogue-buff-chip " + (buff.rarity || "common");
                var icon = document.createElement("i");
                icon.className = "rogue-chip-icon";
                icon.textContent = getRogueBuffIcon(buff);
                chip.appendChild(icon);
                var text = document.createElement("span");
                text.textContent = buff.name + (buff.stack > 1 ? (" x" + buff.stack) : "");
                chip.appendChild(text);
                buffs.appendChild(chip);
            });
            if (list.length > 4) {
                var more = document.createElement("span");
                more.className = "rogue-buff-chip";
                more.textContent = "+" + (list.length - 4);
                buffs.appendChild(more);
            }
        }
        box.appendChild(buffs);
    };

    RoomClient.prototype.getEventPacingState = function () {
        var state = this.state || {};
        var now = Number(state.serverTime) || Date.now();
        var room = state.room || {};
        var boss = state.bossEvent || {};
        var tide = state.timedTide || {};
        var chest = state.rogueEvent || {};
        var playing = room.phase === "playing";
        var items = [
            {
                key: "boss",
                label: "首领",
                count: Number(boss.count) || 0,
                active: (Number(boss.activeTargets) || 0) > 0,
                enabled: playing && boss.enabled !== false,
                pending: true,
                nextAt: Number(boss.nextAt) || 0,
                defeated: Number(boss.defeated) || 0
            },
            {
                key: "tide",
                label: "鱼潮",
                count: Number(tide.count) || 0,
                active: false,
                enabled: playing && tide.enabled !== false,
                pending: tide.pending !== false,
                nextAt: Number(tide.nextAt) || 0
            },
            {
                key: "chest",
                label: "宝箱",
                count: Number(chest.count) || 0,
                active: (Number(chest.activeTargets) || 0) > 0,
                enabled: playing && chest.enabled !== false,
                pending: chest.pending !== false,
                nextAt: Number(chest.nextAt) || 0
            }
        ];
        items.forEach(function (item) {
            item.remainingMs = item.nextAt ? Math.max(0, item.nextAt - now) : 0;
            item.status = formatEventCountdown(item.nextAt, now, item.active, item.enabled, item.pending);
        });
        var activeItem = items.filter(function (item) { return item.active; })[0] || null;
        var nextItem = items.filter(function (item) {
            return item.enabled && item.pending !== false && item.nextAt > now;
        }).sort(function (a, b) {
            return a.nextAt - b.nextAt;
        })[0] || null;
        return {
            roundNo: Number(room.roundNo) || 0,
            phase: room.phase || "waiting",
            headline: activeItem
                ? activeItem.label + "进行中"
                : (nextItem ? ("下一事件 " + nextItem.label + " " + nextItem.status) : (playing ? "等待事件排程" : "本局已结束")),
            items: items
        };
    };

    RoomClient.prototype.updateEventPacingPanel = function () {
        var list = $("eventPacingStats");
        var headline = $("eventPacingNext");
        if (!list || !headline) {
            return;
        }
        var pacing = this.getEventPacingState();
        var signature = pacing.roundNo + "|" + pacing.phase + "|" + pacing.headline + "|" + pacing.items.map(function (item) {
            return item.key + ":" + item.count + ":" + item.status + ":" + (item.active ? 1 : 0);
        }).join("|");
        if (signature === this.lastEventPacingSignature) {
            return;
        }
        this.lastEventPacingSignature = signature;
        headline.textContent = pacing.headline;
        list.textContent = "";
        pacing.items.forEach(function (item) {
            var stat = document.createElement("div");
            stat.className = "event-pacing-stat" + (item.active ? " active" : "");
            var label = document.createElement("span");
            label.textContent = item.label;
            var count = document.createElement("b");
            count.textContent = "x" + item.count;
            var status = document.createElement("em");
            status.textContent = item.status;
            stat.appendChild(label);
            stat.appendChild(count);
            stat.appendChild(status);
            list.appendChild(stat);
        });
    };

    RoomClient.prototype.updateRogueChoicePanel = function () {
        var panel = $("rogueChoicePanel");
        var cards = $("rogueChoiceCards");
        if (!panel || !cards) {
            return;
        }
        var me = this.getMe();
        var choice = me && me.rogue && me.rogue.pendingChoice;
        if (!choice || !(choice.options || []).length) {
            panel.className = "panel rogue-choice-panel";
            cards.textContent = "";
            this.activeRogueChoiceId = null;
            this.rogueSelectedBuffId = null;
            return;
        }
        panel.className = "panel rogue-choice-panel visible";
        if ($("rogueChoiceTitle")) {
            $("rogueChoiceTitle").textContent = (choice.trigger === "chest" || choice.trigger === "event_chest") ? "\u5b9d\u7bb1\u5f3a\u5316" : "\u5347\u7ea7\u5f3a\u5316";
        }
        if ($("rogueChoiceTimer")) {
            var remain = Math.max(0, Math.ceil((Number(choice.expiresAt) - (this.state && this.state.serverTime || Date.now())) / 1000));
            $("rogueChoiceTimer").textContent = remain + "s";
        }
        if (this.activeRogueChoiceId === choice.id) {
            return;
        }
        this.activeRogueChoiceId = choice.id;
        this.rogueSelectedBuffId = null;
        cards.textContent = "";
        var self = this;
        choice.options.forEach(function (buff, index) {
            var button = document.createElement("button");
            button.type = "button";
            button.className = "rogue-card " + (buff.rarity || "common");
            button.style.setProperty("--delay", (index * 90) + "ms");
            button.dataset.buffId = buff.id;
            button.onclick = function () {
                if (self.rogueSelectedBuffId) {
                    return;
                }
                self.rogueSelectedBuffId = buff.id;
                var all = cards.querySelectorAll(".rogue-card");
                for (var i = 0; i < all.length; i += 1) {
                    all[i].disabled = true;
                    all[i].className += all[i].dataset.buffId === buff.id ? " selected" : " locked";
                }
                self.chooseRogueBuff(choice.id, buff.id);
            };

            var icon = document.createElement("span");
            icon.className = "rogue-card-icon";
            icon.textContent = getRogueBuffIcon(buff);
            button.appendChild(icon);

            var rarity = document.createElement("span");
            rarity.className = "rogue-card-rarity";
            rarity.textContent = getRogueRarityLabel(buff.rarity);
            button.appendChild(rarity);

            var name = document.createElement("strong");
            name.textContent = buff.name;
            button.appendChild(name);

            var description = document.createElement("em");
            description.textContent = buff.description;
            button.appendChild(description);

            cards.appendChild(button);
        });
    };

    RoomClient.prototype.updateRewardFeed = function (now) {
        var list = this.getRewardFeedListElement();
        if (!list) {
            return;
        }
        now = now || performance.now();
        var nextExpiryAt = 0;
        var items = this.rewardFeed.filter(function (item) {
            return now - item.at < 6800;
        });
        this.rewardFeed = items;
        for (var i = 0; i < items.length; i += 1) {
            var itemExpiryAt = items[i].at + 6800;
            if (!nextExpiryAt || itemExpiryAt < nextExpiryAt) {
                nextExpiryAt = itemExpiryAt;
            }
        }
        this.nextRewardFeedExpiryAt = nextExpiryAt;
        var signature = items.length ? items.map(function (item) {
            return item.id;
        }).join("|") : "empty";
        if (signature === this.rewardFeedSignature && !this.rewardFeedDirty) {
            return;
        }
        this.rewardFeedDirty = false;
        this.rewardFeedSignature = signature;
        list.textContent = "";
        if (!items.length) {
            var empty = document.createElement("div");
            empty.className = "reward-feed-empty";
            empty.textContent = "等待爆分";
            list.appendChild(empty);
            return;
        }
        items.forEach(function (item) {
            var row = document.createElement("div");
            row.className = "reward-feed-item " + (item.kind || "hit") + " feed-" + (item.feedStyle || "clean");
            row.style.borderLeftColor = item.color || "#fde68a";
            row.textContent = item.text;
            list.appendChild(row);
        });
    };

    RoomClient.prototype.updateAudioControls = function () {
        var select = $("bgmTrackSelect");
        if (select && window.MusicManager && MusicManager.tracks) {
            var current = this.music ? this.music.getTrack() : "classic";
            select.textContent = "";
            Object.keys(MusicManager.tracks).forEach(function (key) {
                var option = document.createElement("option");
                option.value = key;
                option.textContent = MusicManager.tracks[key].name || key;
                select.appendChild(option);
            });
            select.value = current;
        }
        if ($("bgmVolume") && this.music) {
            $("bgmVolume").value = Math.round(this.music.getVolume() * 100);
        }
        if ($("sfxVolume") && this.sound) {
            $("sfxVolume").value = Math.round(this.sound.getVolume() * 100);
        }
    };

    RoomClient.prototype.updateAccountPanel = function () {
        if ($("accountStatus")) {
            if (this.account) {
                var skinName = this.account.selectedSkin ? this.account.selectedSkin.name : "经典炮台";
                $("accountStatus").textContent = this.account.displayName + " / " + this.account.coins + " 币 / " + skinName;
            } else {
                $("accountStatus").textContent = "游客模式，战绩不会落库";
            }
        }
        if ($("accountHint")) {
            $("accountHint").textContent = this.accountHint || "";
        }
        if ($("accountUsername") && this.account) {
            $("accountUsername").value = this.account.username;
        }
        if ($("accountDisplayName") && this.account) {
            $("accountDisplayName").value = this.account.displayName;
        }
        if ($("accountLogoutBtn")) {
            $("accountLogoutBtn").disabled = !this.accountToken;
        }
        if ($("accountDrawerBtn")) {
            $("accountDrawerBtn").textContent = "账号";
            $("accountDrawerBtn").title = this.account
                ? (this.account.displayName + " / " + this.account.coins + "币")
                : "打开账号和皮肤商城";
        }
    };

    RoomClient.prototype.updateTasks = function () {
        var list = $("dailyTaskList");
        if (!list) {
            return;
        }
        list.textContent = "";
        if (!this.accountToken) {
            list.textContent = "\u767b\u5f55\u540e\u5f00\u542f\u6bcf\u65e5\u4efb\u52a1";
            return;
        }
        var tasks = this.tasks && this.tasks.items ? this.tasks.items : [];
        if (!tasks.length) {
            list.textContent = this.taskHint || "\u4efb\u52a1\u52a0\u8f7d\u4e2d";
            return;
        }
        var self = this;
        tasks.forEach(function (task) {
            var progress = Math.max(0, Math.round(Number(task.progress) || 0));
            var target = Math.max(1, Math.round(Number(task.target) || 1));
            var percent = clamp(progress / target, 0, 1);
            var row = document.createElement("div");
            row.className = "task-row" + (task.claimed ? " claimed" : (task.claimable ? " claimable" : ""));

            var main = document.createElement("div");
            main.className = "task-main";
            var title = document.createElement("strong");
            title.textContent = task.name;
            main.appendChild(title);
            var meta = document.createElement("span");
            meta.textContent = progress + "/" + target + " / +" + task.rewardCoins + "\u5e01";
            main.appendChild(meta);

            var bar = document.createElement("div");
            bar.className = "task-progress";
            var fill = document.createElement("i");
            fill.style.width = Math.round(percent * 100) + "%";
            bar.appendChild(fill);
            main.appendChild(bar);
            row.appendChild(main);

            var button = document.createElement("button");
            button.type = "button";
            if (task.claimed) {
                button.textContent = "\u5df2\u9886";
                button.disabled = true;
            } else if (task.claimable) {
                button.textContent = "\u9886";
                button.onclick = function () {
                    self.claimTask(task.id);
                };
            } else {
                button.textContent = "\u8fdb\u884c\u4e2d";
                button.disabled = true;
            }
            row.appendChild(button);
            list.appendChild(row);
        });
        if (this.taskHint) {
            var hint = document.createElement("div");
            hint.className = "task-hint";
            hint.textContent = this.taskHint;
            list.appendChild(hint);
        }
    };

    RoomClient.prototype.updateLeaderboard = function () {
        var list = $("leaderboardList");
        if (!list) {
            return;
        }
        list.textContent = "";
        if (!this.leaderboard.length) {
            list.textContent = "暂无账号战绩";
            return;
        }
        this.leaderboard.forEach(function (item, index) {
            var row = document.createElement("div");
            row.className = "mini-row";

            var rank = document.createElement("span");
            rank.textContent = "#" + (index + 1);
            row.appendChild(rank);

            var name = document.createElement("strong");
            name.textContent = item.displayName || item.username;
            row.appendChild(name);

            var coins = document.createElement("span");
            coins.textContent = item.coins + "币";
            row.appendChild(coins);

            list.appendChild(row);
        });
    };

    RoomClient.prototype.updateMatches = function () {
        var list = $("matchList");
        if (!list) {
            return;
        }
        list.textContent = "";
        if (!this.matches.length) {
            list.textContent = "暂无结算记录";
            return;
        }
        this.matches.forEach(function (item) {
            var row = document.createElement("div");
            row.className = "mini-row";

            var round = document.createElement("span");
            round.textContent = "#" + item.roundNo;
            row.appendChild(round);

            var winner = document.createElement("strong");
            winner.textContent = item.winnerName || "无人";
            row.appendChild(winner);

            var time = document.createElement("span");
            time.textContent = formatDateTime(item.finishedAt);
            row.appendChild(time);

            list.appendChild(row);
        });
    };

    RoomClient.prototype.updateRoomMeta = function () {
        var room = this.state && this.state.room;
        var isHost = !!(room && room.isHost);
        if ($("roomTitleInfo")) {
            $("roomTitleInfo").textContent = room ? (room.name + " / " + room.id) : ("房间 / " + this.roomId);
        }
        if (room && room.name) {
            document.title = room.name + " - FishJoy 同房";
        }
        if ($("roomRoundNo")) {
            $("roomRoundNo").textContent = room ? room.roundNo : "-";
        }
        if ($("roomTimer")) {
            $("roomTimer").textContent = room ? formatTime(room.remainingMs) : "--:--";
        }
        if ($("roomHostInfo")) {
            if (!room) {
                $("roomHostInfo").textContent = "房主：等待连接";
            } else if (isHost) {
                $("roomHostInfo").textContent = "房主：你";
            } else {
                $("roomHostInfo").textContent = "房主：" + (room.hostName || "暂无");
            }
        }
        if ($("roomPasswordInfo")) {
            $("roomPasswordInfo").textContent = room && room.passwordRequired ? "口令：已开启" : "口令：未开启";
        }
        if ($("roomOccupancy")) {
            var occupancy = this.state && this.state.occupancy;
            $("roomOccupancy").textContent = occupancy
                ? ("炮台 " + occupancy.seated + "/" + occupancy.maxPlayers + "，在线 " + occupancy.onlineSeated + "，AI " + (occupancy.bots || 0) + "，观战 " + occupancy.spectators)
                : "炮台 0/4，观战 0";
        }
        if ($("finishRoundBtn")) {
            $("finishRoundBtn").disabled = !room || !isHost || room.phase !== "playing";
            $("finishRoundBtn").title = isHost ? "结算当前局" : "只有房主可以结算";
        }
        if ($("startRoundBtn")) {
            $("startRoundBtn").disabled = !room || !isHost || room.phase !== "settled";
            $("startRoundBtn").title = isHost ? "开始新一局" : "只有房主可以开新局";
        }
        if ($("addBotBtn")) {
            var addFull = !!(this.state && this.state.occupancy && this.state.occupancy.seated >= this.state.occupancy.maxPlayers);
            $("addBotBtn").disabled = !room || !isHost || addFull;
            $("addBotBtn").title = isHost ? (addFull ? "炮台已满" : "添加一个同屏人机陪玩") : "只有房主可以添加人机";
        }
        if ($("removeBotBtn")) {
            var bots = this.state && this.state.occupancy ? (this.state.occupancy.bots || 0) : 0;
            $("removeBotBtn").disabled = !room || !isHost || bots <= 0;
            $("removeBotBtn").title = isHost ? (bots > 0 ? "移除一个人机陪玩" : "当前没有人机") : "只有房主可以移除人机";
        }
        if ($("setRoomPasswordBtn")) {
            $("setRoomPasswordBtn").disabled = !isHost;
            $("setRoomPasswordBtn").title = isHost ? "设置或更新房间口令" : "只有房主可以设置口令";
        }
        if ($("clearRoomPasswordBtn")) {
            $("clearRoomPasswordBtn").disabled = !isHost || !(room && room.passwordRequired);
            $("clearRoomPasswordBtn").title = isHost ? "清除房间口令" : "只有房主可以清除口令";
        }
        if ($("joinRoomPasswordBtn")) {
            $("joinRoomPasswordBtn").disabled = false;
            $("joinRoomPasswordBtn").textContent = room && room.passwordRequired ? "用口令进房" : "进房";
        }
    };

    RoomClient.prototype.joinWithPassword = function () {
        var input = $("roomPasswordInput");
        this.roomPassword = storeRoomPassword(this.roomId, input ? input.value : this.roomPassword);
        this.hintText = this.roomPassword ? "正在使用口令进房" : "正在重新进房";
        this.updateHud();
        return this.join();
    };

    RoomClient.prototype.setRoomPassword = function () {
        if (!this.state || !this.state.room || !this.state.room.isHost) {
            this.hintText = "只有房主可以设置口令";
            this.updateHud();
            return;
        }
        var input = $("roomPasswordInput");
        var nextPassword = String(input ? input.value : "").trim().slice(0, 24);
        if (!nextPassword) {
            this.hintText = "口令不能为空，清除请点清除口令";
            this.updateHud();
            return;
        }
        if (nextPassword.length < 3) {
            this.hintText = "口令至少 3 位";
            this.updateHud();
            return;
        }
        this.roomPassword = storeRoomPassword(this.roomId, nextPassword);
        this.sendAction({ type: "setRoomPassword", password: this.roomPassword });
    };

    RoomClient.prototype.clearRoomPassword = function () {
        if (!this.state || !this.state.room || !this.state.room.isHost) {
            this.hintText = "只有房主可以清除口令";
            this.updateHud();
            return;
        }
        this.roomPassword = storeRoomPassword(this.roomId, "");
        if ($("roomPasswordInput")) {
            $("roomPasswordInput").value = "";
        }
        this.sendAction({ type: "setRoomPassword", password: "" });
    };

    RoomClient.prototype.updateSeatLegend = function () {
        var info = $("seatInfo");
        var legend = $("seatLegend");
        if (!this.state) {
            return;
        }
        if (info) {
            var occupancy = this.state.occupancy || {};
            info.textContent = "最多 " + (this.state.maxPlayers || 4) + " 个炮台，满座后可观战";
            if (occupancy.spectators) {
                info.textContent += "，当前观战 " + occupancy.spectators + " 人";
            }
        }
        if (!legend) {
            return;
        }
        legend.textContent = "";
        var seats = this.state.seatLayout || [];
        seats.forEach(function (seat) {
            var item = document.createElement("div");
            item.className = "seat-chip";

            var dot = document.createElement("span");
            dot.className = "seat-dot";
            dot.style.background = seat.color;
            item.appendChild(dot);

            var label = document.createElement("span");
            label.textContent = seat.name + "炮台";
            item.appendChild(label);

            legend.appendChild(item);
        });
    };

    RoomClient.prototype.updateScoreboard = function () {
        var list = $("roomScoreList");
        if (!list || !this.state) {
            return;
        }
        list.textContent = "";
        var players = this.state.players.slice().sort(function (a, b) {
            if (a.isSpectator !== b.isSpectator) {
                return a.isSpectator ? 1 : -1;
            }
            if (a.online !== b.online) {
                return a.online ? -1 : 1;
            }
            if (b.score !== a.score) {
                return b.score - a.score;
            }
            return b.coins - a.coins;
        });
        players.forEach(function (player, index) {
            var row = document.createElement("div");
            row.className = "score-row" + (player.isYou ? " you" : "") + (player.isSpectator ? " spectator" : "") + (!player.online ? " offline" : "");

            var rank = document.createElement("span");
            rank.textContent = player.isSpectator ? "看" : "#" + (index + 1);
            row.appendChild(rank);

            var name = document.createElement("strong");
            name.textContent = player.name + (player.isBot ? "（AI）" : "") + (player.isSpectator ? "（观战）" : (!player.online ? "（离线）" : ""));
            name.style.color = player.color;
            row.appendChild(name);

            var score = document.createElement("span");
            score.textContent = player.isSpectator ? "等待座位" : (player.score + "分 / " + player.coins + "币");
            row.appendChild(score);

            list.appendChild(row);
        });
    };

    RoomClient.prototype.updateSettlement = function () {
        var panel = $("settlementPanel");
        if (!panel || !this.state || !this.state.room) {
            return;
        }
        var room = this.state.room;
        panel.className = "panel" + (room.phase === "settled" ? " visible" : "");
        var list = $("settlementList");
        if (!list) {
            return;
        }
        list.textContent = "";
        var standings = room.standings && room.standings.length ? room.standings : this.state.players.filter(function (player) {
            return !player.isSpectator;
        }).slice().sort(function (a, b) {
            return b.score - a.score;
        });
        var reason = $("settlementReason");
        if (reason) {
            reason.textContent = "";
            var line = document.createElement("div");
            line.className = "settlement-reason-line";
            line.textContent = room.message || "本局已结算";
            reason.appendChild(line);

            var totals = standings.reduce(function (acc, player) {
                acc.shots += Number(player.shots) || 0;
                acc.hits += Number(player.hits) || 0;
                acc.spent += Number(player.spent) || 0;
                acc.earned += Number(player.earned) || 0;
                acc.bossDamage += Number(player.bossDamage) || 0;
                acc.bossKills += Number(player.bossKills) || 0;
                acc.bossBonus += (Number(player.bossMvpReward) || 0) + (Number(player.bossDropReward) || 0);
                return acc;
            }, { shots: 0, hits: 0, spent: 0, earned: 0, bossDamage: 0, bossKills: 0, bossBonus: 0 });
            var hitRate = totals.shots ? Math.round(totals.hits * 100 / totals.shots) + "%" : "0%";
            var winner = standings[0] || null;
            var summary = document.createElement("div");
            summary.className = "settlement-summary";
            [
                { label: "赢家", value: winner ? winner.name : "-" },
                { label: "命中率", value: hitRate },
                { label: "总消耗", value: totals.spent + "币" },
                { label: "总收益", value: totals.earned + "币" }
            ].forEach(function (item) {
                var metric = document.createElement("div");
                metric.className = "settlement-metric";
                var label = document.createElement("span");
                label.textContent = item.label;
                var value = document.createElement("b");
                value.textContent = item.value;
                metric.appendChild(label);
                metric.appendChild(value);
                summary.appendChild(metric);
            });
            [
                { label: "Boss伤害", value: Math.round(totals.bossDamage) + "伤" },
                { label: "Boss奖励", value: "+" + Math.round(totals.bossBonus) + "币" }
            ].forEach(function (item) {
                var metric = document.createElement("div");
                metric.className = "settlement-metric";
                var label = document.createElement("span");
                label.textContent = item.label;
                var value = document.createElement("b");
                value.textContent = item.value;
                metric.appendChild(label);
                metric.appendChild(value);
                summary.appendChild(metric);
            });
            reason.appendChild(summary);
        }
        standings.forEach(function (player, index) {
            var row = document.createElement("div");
            var shots = Number(player.shots) || 0;
            var hits = Number(player.hits) || 0;
            var net = Number(player.net) || 0;
            var bossDamage = Math.round(Number(player.bossDamage) || 0);
            var bossKills = Math.round(Number(player.bossKills) || 0);
            var bossMvpCount = Math.round(Number(player.bossMvpCount) || 0);
            var bossMvpReward = Math.round(Number(player.bossMvpReward) || 0);
            var bossDropCount = Math.round(Number(player.bossDropCount) || 0);
            var bossDropReward = Math.round(Number(player.bossDropReward) || 0);
            var hitRate = shots ? Math.round(hits * 100 / shots) + "%" : "0%";
            row.className = "settle-row" + (index === 0 ? " winner" : "");

            var rank = document.createElement("span");
            rank.textContent = "#" + (index + 1);
            row.appendChild(rank);

            var name = document.createElement("div");
            name.className = "settle-player";
            var title = document.createElement("strong");
            title.textContent = player.name;
            name.appendChild(title);
            var meta = document.createElement("span");
            meta.textContent = "命中 " + hits + "/" + shots + " · " + hitRate;
            name.appendChild(meta);
            var metaParts = ["命中 " + hits + "/" + shots + " · " + hitRate];
            if (bossDamage > 0) {
                metaParts.push("Boss " + bossDamage + "伤");
            }
            if (bossKills > 0) {
                metaParts.push("击杀 " + bossKills);
            }
            meta.textContent = metaParts.join(" · ");
            var build = player.rogueBuffs || (player.rogue && player.rogue.buffs) || [];
            if (build.length || player.rogueLevel || player.rogueBuffCount) {
                var buildLine = document.createElement("div");
                buildLine.className = "settle-rogue-build";
                var levelChip = document.createElement("span");
                levelChip.className = "settle-rogue-chip";
                levelChip.textContent = "Lv." + (player.rogueLevel || 1);
                buildLine.appendChild(levelChip);
                build.slice(0, 3).forEach(function (buff) {
                    var chip = document.createElement("span");
                    chip.className = "settle-rogue-chip " + (buff.rarity || "common");
                    chip.textContent = getRogueBuffIcon(buff) + " " + buff.name + (buff.stack > 1 ? (" x" + buff.stack) : "");
                    buildLine.appendChild(chip);
                });
                if (build.length > 3) {
                    var more = document.createElement("span");
                    more.className = "settle-rogue-chip";
                    more.textContent = "+" + (build.length - 3);
                    buildLine.appendChild(more);
                }
                name.appendChild(buildLine);
            }
            row.appendChild(name);

            var detail = document.createElement("div");
            detail.className = "settle-score";
            var score = document.createElement("b");
            score.textContent = player.score + "分";
            detail.appendChild(score);
            var netText = document.createElement("span");
            netText.className = net >= 0 ? "settle-net-positive" : "settle-net-negative";
            netText.textContent = (net >= 0 ? "+" : "") + net + "币";
            detail.appendChild(netText);
            if (bossMvpCount > 0 || bossDropCount > 0 || bossMvpReward > 0 || bossDropReward > 0) {
                var bossBonusText = document.createElement("span");
                bossBonusText.textContent = "MVP " + bossMvpCount + " / 掉落 " + bossDropCount + " / +" + (bossMvpReward + bossDropReward) + "币";
                detail.appendChild(bossBonusText);
            }
            row.appendChild(detail);

            var coins = document.createElement("div");
            coins.className = "settle-coins";
            var coinValue = document.createElement("b");
            coinValue.textContent = (Number(player.coins) || 0) + "币";
            coins.appendChild(coinValue);
            var coinLabel = document.createElement("span");
            coinLabel.textContent = "结余";
            coins.appendChild(coinLabel);
            row.appendChild(coins);

            list.appendChild(row);
        });
    };

    RoomClient.prototype.updateSkinShop = function () {
        var list = $("skinShopList");
        if (!list) {
            return;
        }
        list.textContent = "";
        if (!this.skins.length) {
            list.textContent = this.accountToken ? "皮肤加载中" : "登录后可兑换皮肤";
            return;
        }
        var self = this;
        this.skins.forEach(function (skin) {
            var row = document.createElement("div");
            row.className = "skin-row";

            var swatch = document.createElement("span");
            var previewImage = skin.assetPrefix ? self.images[skin.assetPrefix + "1"] : null;
            swatch.className = "skin-swatch" + (previewImage ? " skin-swatch-image" : "");
            swatch.style.color = skin.glowColor || skin.accentColor || "#38bdf8";
            if (previewImage) {
                swatch.style.backgroundImage = "url(" + previewImage.src + ")";
            } else {
                swatch.style.background = skin.accentColor || "#38bdf8";
            }
            row.appendChild(swatch);

            var name = document.createElement("div");
            name.className = "skin-name";
            var title = document.createElement("strong");
            title.textContent = skin.name;
            name.appendChild(title);
            var meta = document.createElement("span");
            meta.textContent = skin.owned ? (skin.selected ? "当前装备" : "已拥有") : (skin.price + "币");
            name.appendChild(meta);
            row.appendChild(name);

            var button = document.createElement("button");
            button.type = "button";
            button.dataset.skinId = skin.id;
            if (skin.selected) {
                button.textContent = "已装";
                button.disabled = true;
            } else if (skin.owned) {
                button.textContent = "装备";
                button.onclick = function () {
                    self.selectSkin(skin.id);
                };
            } else {
                button.textContent = "兑换";
                button.disabled = !self.accountToken;
                button.onclick = function () {
                    self.buySkin(skin.id);
                };
            }
            row.appendChild(button);
            list.appendChild(row);
        });
    };

    RoomClient.prototype.findShopSkin = function (skinId) {
        for (var i = 0; i < this.skins.length; i += 1) {
            if (this.skins[i].id === skinId) {
                return this.skins[i];
            }
        }
        return this.account && this.account.selectedSkin && this.account.selectedSkin.id === skinId
            ? this.account.selectedSkin
            : null;
    };

    RoomClient.prototype.showSkinCeremony = function (skinId, title) {
        var skin = this.findShopSkin(skinId);
        if (!skin) {
            return;
        }
        this.skinCeremony = {
            skin: skin,
            title: title || "装备成功",
            startedAt: performance.now(),
            duration: 2600
        };
        this.showBanner((title || "装备成功") + " " + skin.name, "skin", 1500);
        this.triggerFlash("250,204,21", 0.16, 360);
        if (this.sound) {
            this.sound.play("coin", 0.58, { rate: 1.18 });
            this.sound.tone({ frequency: 520, endFrequency: 880, duration: 0.22, volume: 0.14, type: "triangle" });
            this.sound.tone({ frequency: 980, endFrequency: 1240, duration: 0.16, volume: 0.08, type: "sine" });
        }
    };

    RoomClient.prototype.aimAtEvent = function (event, force) {
        var point = this.getCanvasPoint(event);
        var rotate = this.getRotateTo(point.x, point.y);
        if (rotate === null) {
            return null;
        }
        var now = Date.now();
        if (force || now - this.lastAimAt > 70) {
            this.lastAimAt = now;
            this.sendAction({ type: "aim", rotate: rotate });
        }
        return point;
    };

    RoomClient.prototype.toggleFullscreen = function () {
        var target = document.documentElement;
        if (document.fullscreenElement) {
            document.exitFullscreen().catch(function () {});
            return;
        }
        if (target.requestFullscreen) {
            target.requestFullscreen().catch(function () {});
        }
    };

    RoomClient.prototype.bindCanvasInput = function () {
        var self = this;
        if (window.PointerEvent) {
            this.canvas.addEventListener("pointerdown", function (event) {
                event.preventDefault();
                self.pointerDown = true;
                if (self.canvas.setPointerCapture) {
                    self.canvas.setPointerCapture(event.pointerId);
                }
                var point = self.aimAtEvent(event, true);
                if (point) {
                    self.addWaterRipple(point.x, point.y);
                    self.shootAt(point.x, point.y);
                }
            });
            this.canvas.addEventListener("pointermove", function (event) {
                if (event.pointerType !== "mouse" && !self.pointerDown) {
                    return;
                }
                event.preventDefault();
                self.aimAtEvent(event, false);
            });
            this.canvas.addEventListener("pointerup", function (event) {
                self.pointerDown = false;
                if (self.canvas.releasePointerCapture) {
                    try {
                        self.canvas.releasePointerCapture(event.pointerId);
                    } catch (error) {}
                }
            });
            this.canvas.addEventListener("pointercancel", function () {
                self.pointerDown = false;
            });
            return;
        }
        this.canvas.addEventListener("mousemove", function (event) {
            self.aimAtEvent(event, false);
        });
        this.canvas.addEventListener("mousedown", function (event) {
            event.preventDefault();
            var point = self.aimAtEvent(event, true) || self.getCanvasPoint(event);
            if (point) {
                self.addWaterRipple(point.x, point.y);
                self.shootAt(point.x, point.y);
            }
        });
        this.canvas.addEventListener("touchstart", function (event) {
            if (!event.changedTouches.length) {
                return;
            }
            event.preventDefault();
            var point = self.aimAtEvent(event.changedTouches[0], true) || self.getCanvasPoint(event.changedTouches[0]);
            if (point) {
                self.addWaterRipple(point.x, point.y);
                self.shootAt(point.x, point.y);
            }
        }, { passive: false });
        this.canvas.addEventListener("touchmove", function (event) {
            if (!event.changedTouches.length) {
                return;
            }
            event.preventDefault();
            self.aimAtEvent(event.changedTouches[0], false);
        }, { passive: false });
    };

    RoomClient.prototype.bindEvents = function () {
        var self = this;
        this.bindCanvasInput();
        if ($("levelDownBtn")) {
            $("levelDownBtn").onclick = function () {
                self.setLevel(self.cannonLevel - 1);
            };
        }
        if ($("levelUpBtn")) {
            $("levelUpBtn").onclick = function () {
                self.setLevel(self.cannonLevel + 1);
            };
        }
        if ($("renameBtn")) {
            $("renameBtn").onclick = function () {
                self.renameCurrentPlayer();
            };
        }
        if ($("fullscreenBtn")) {
            $("fullscreenBtn").onclick = function () {
                self.toggleFullscreen();
            };
        }
        if ($("accountDrawerBtn")) {
            $("accountDrawerBtn").setAttribute("aria-controls", "accountPanel");
            $("accountDrawerBtn").setAttribute("aria-expanded", "false");
            $("accountDrawerBtn").onclick = function () {
                self.toggleAccountDrawer();
            };
        }
        if ($("accountDrawerClose")) {
            $("accountDrawerClose").onclick = function () {
                self.setAccountDrawer(false);
            };
        }
        if ($("accountDrawerBackdrop")) {
            $("accountDrawerBackdrop").onclick = function () {
                self.setAccountDrawer(false);
            };
        }
        document.addEventListener("keydown", function (event) {
            if (event.key === "f" || event.key === "F") {
                self.toggleFullscreen();
            }
            if (event.key === "Escape" && self.accountDrawerOpen) {
                self.setAccountDrawer(false);
            }
        });
        if ($("accountLoginBtn")) {
            $("accountLoginBtn").onclick = function () {
                self.loginAccount();
            };
        }
        if ($("accountRegisterBtn")) {
            $("accountRegisterBtn").onclick = function () {
                self.registerAccount();
            };
        }
        if ($("accountLogoutBtn")) {
            $("accountLogoutBtn").onclick = function () {
                self.logoutAccount();
            };
        }
        if ($("finishRoundBtn")) {
            $("finishRoundBtn").onclick = function () {
                self.sendAction({ type: "finishRound" });
            };
        }
        if ($("startRoundBtn")) {
            $("startRoundBtn").onclick = function () {
                self.sendAction({ type: "startRound" });
            };
        }
        if ($("addBotBtn")) {
            $("addBotBtn").onclick = function () {
                self.sendAction({ type: "addBot" });
            };
        }
        if ($("removeBotBtn")) {
            $("removeBotBtn").onclick = function () {
                self.sendAction({ type: "removeBot" });
            };
        }
        if ($("roomPasswordInput")) {
            $("roomPasswordInput").value = this.roomPassword;
            $("roomPasswordInput").onkeydown = function (event) {
                if (event.key === "Enter") {
                    self.joinWithPassword();
                }
            };
        }
        if ($("joinRoomPasswordBtn")) {
            $("joinRoomPasswordBtn").onclick = function () {
                self.joinWithPassword();
            };
        }
        if ($("setRoomPasswordBtn")) {
            $("setRoomPasswordBtn").onclick = function () {
                self.setRoomPassword();
            };
        }
        if ($("clearRoomPasswordBtn")) {
            $("clearRoomPasswordBtn").onclick = function () {
                self.clearRoomPassword();
            };
        }
        if ($("bgmTrackSelect")) {
            $("bgmTrackSelect").onchange = function () {
                self.ensureAudioStarted();
                if (self.music) {
                    self.music.switchTo($("bgmTrackSelect").value);
                }
            };
        }
        if ($("bgmVolume")) {
            $("bgmVolume").oninput = function () {
                self.ensureAudioStarted();
                if (self.music) {
                    self.music.setVolume(Number($("bgmVolume").value) / 100);
                }
            };
        }
        if ($("sfxVolume")) {
            $("sfxVolume").oninput = function () {
                if (self.sound) {
                    self.sound.setVolume(Number($("sfxVolume").value) / 100);
                    self.sound.tone({ frequency: 520, endFrequency: 640, duration: 0.08, volume: 0.08, type: "triangle" });
                }
            };
        }
    };

    RoomClient.prototype.getCanvasPoint = function (event) {
        var rect = this.canvas.getBoundingClientRect();
        return {
            x: (event.clientX - rect.left) * this.canvas.width / rect.width,
            y: (event.clientY - rect.top) * this.canvas.height / rect.height
        };
    };

    RoomClient.prototype.getRotateTo = function (x, y) {
        var me = this.getMe();
        if (!me || me.isSpectator) {
            return null;
        }
        var cx = x - me.x;
        var cy = me.y - y;
        return 90 - Math.atan2(cy, cx) * 180 / Math.PI;
    };

    RoomClient.prototype.setLevel = function (level) {
        var me = this.getMe();
        if (me && me.isSpectator) {
            this.hintText = "观战中不能调炮台";
            this.updateHud();
            return;
        }
        var max = this.state && this.state.config ? this.state.config.maxCannonLevel : 7;
        this.cannonLevel = clamp(Math.round(level), 1, max);
        this.updateHud();
        this.sendAction({ type: "level", level: this.cannonLevel });
    };

    RoomClient.prototype.findFishAt = function (x, y) {
        if (!this.state || !this.state.fish) {
            return null;
        }
        var fishList = this.state.fish;
        for (var i = fishList.length - 1; i >= 0; i -= 1) {
            var f = fishList[i];
            var size = FISH_SIZE[f.type] || { w: 60, h: 60, collR: 45 };
            var radius = Math.max(35, (size.collR || 45) * 0.9);
            if (Math.hypot(f.x - x, f.y - y) <= radius) {
                return f;
            }
        }
        return null;
    };

    RoomClient.prototype.shootAt = function (x, y) {
        var me = this.getMe();
        if (me && me.isSpectator) {
            this.hintText = "观战中不能开炮，等炮台空出会自动上座";
            this.updateHud();
            return;
        }
        if (this.state && this.state.room && this.state.room.phase !== "playing") {
            this.hintText = "本局已结算，点新一局继续";
            this.updateHud();
            return;
        }
        var clickedFish = this.findFishAt(x, y);
        if (clickedFish) {
            this.lockedTargetFishId = clickedFish.id;
        } else {
            var currTarget = this.getLockedTargetFish();
            if (currTarget && Math.hypot(currTarget.x - x, currTarget.y - y) > 160) {
                this.lockedTargetFishId = null;
            }
        }
        var activeTarget = this.getLockedTargetFish();
        var shootX = activeTarget ? activeTarget.x : x;
        var shootY = activeTarget ? activeTarget.y : y;
        var rotate = this.getRotateTo(shootX, shootY);
        if (rotate === null) {
            return;
        }
        this.ensureAudioStarted();
        this.sendAction({
            type: "shoot",
            rotate: rotate,
            level: this.cannonLevel
        });
    };

    RoomClient.prototype.chooseRogueBuff = function (choiceId, buffId) {
        if (!choiceId || !buffId) {
            return;
        }
        this.ensureAudioStarted();
        if (this.sound) {
            this.sound.tone({ frequency: 520, endFrequency: 860, duration: 0.12, volume: 0.12, type: "triangle" });
        }
        this.sendAction({
            type: "chooseRogueBuff",
            choiceId: choiceId,
            buffId: buffId
        });
    };

    RoomClient.prototype.sendAction = function (payload) {
        var self = this;
        if (!this.playerId) {
            return;
        }
        payload.roomId = this.roomId;
        payload.playerId = this.playerId;
        if (this.transport === "ws" && this.sendWs({ type: "action", action: payload })) {
            if (payload.type === "finishRound" || payload.type === "startRound") {
                setTimeout(function () {
                    self.refreshMeta();
                }, 500);
            }
            return;
        }
        postJson("/api/room/action", payload)
            .then(function (data) {
                if (data.state) {
                    self.applyState(data.state);
                }
                if (data.message) {
                    self.hintText = data.message;
                    self.updateHud();
                }
                if (payload.type === "finishRound" || payload.type === "startRound") {
                    self.refreshMeta();
                }
            })
            .catch(function (error) {
                self.hintText = error.message || "动作失败";
                self.updateHud();
            });
    };

    RoomClient.prototype.renderLoop = function () {
        var self = this;
        if (!this.running) {
            return;
        }
        var now = performance.now();
        if (!this.lastRenderAt || now - this.lastRenderAt >= this.renderFrameMs - 2) {
            this.lastRenderAt = now;
            this.render(now);
        }
        requestAnimationFrame(function () {
            self.renderLoop();
        });
    };

    RoomClient.prototype.render = function (frameNow) {
        var renderStartedAt = performance.now();
        var ctx = this.ctx;
        var liveState = this.state;
        var now = frameNow || performance.now();
        this.currentFrameNow = now;
        this.currentFrameWallNow = Date.now();
        this.currentServerNow = liveState && liveState.serverTime ? liveState.serverTime : this.currentFrameWallNow;
        var renderState = this.getRenderState(now);
        var offset = this.getShakeOffset(now);
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.save();
        ctx.translate(offset.x, offset.y);
        this.state = renderState;
        this.drawBackground();
        if (renderState) {
            this.drawFish(now);
            this.drawPlayers(now);
            this.drawBullets();
            this.drawActiveWebs(now);
            this.drawHitEvents(now);
            this.drawActiveCoins(now);
            this.drawActivePopups(now);
            this.drawBossDamageBoard();
            this.drawLockOnTarget(now);
        }
        this.state = liveState;
        ctx.restore();
        if (liveState) {
            this.drawFeverVignette(now);
            this.drawScreenFlash(now);
            this.drawDropFlights(now);
            this.drawBossKillSummary(now);
            this.drawSkinCeremony(now);
            this.drawCinematicBanner(now);
            this.drawComboOverlay(now);
        }
        if (this.rewardFeedDirty || (this.nextRewardFeedExpiryAt && now >= this.nextRewardFeedExpiryAt)) {
            this.updateRewardFeed(now);
        }
        if (!this.connected || !liveState) {
            this.drawStatusOverlay();
        }
        this.recordRenderPerformance(renderStartedAt, performance.now());
    };

    RoomClient.prototype.recordRenderPerformance = function (startedAt, finishedAt) {
        var metrics = this.perfMetrics;
        if (!metrics) {
            return;
        }
        var duration = Math.max(0, Number(finishedAt) - Number(startedAt));
        metrics.samples[metrics.sampleIndex] = duration;
        metrics.sampleIndex = (metrics.sampleIndex + 1) % metrics.samples.length;
        metrics.sampleCount = Math.min(metrics.sampleCount + 1, metrics.samples.length);
        metrics.frames += 1;
        var elapsed = finishedAt - metrics.windowStartedAt;
        if (elapsed < 1000) {
            return;
        }
        var values = metrics.samples.slice(0, metrics.sampleCount).sort(function (a, b) { return a - b; });
        var total = values.reduce(function (sum, value) { return sum + value; }, 0);
        metrics.fps = Math.round(metrics.frames * 1000 / Math.max(1, elapsed) * 10) / 10;
        metrics.averageRenderMs = Math.round(total / Math.max(1, values.length) * 1000) / 1000;
        metrics.p95RenderMs = Math.round(values[Math.min(values.length - 1, Math.floor(values.length * 0.95))] * 1000) / 1000;
        metrics.maxRenderMs = Math.round(values[values.length - 1] * 1000) / 1000;
        metrics.frames = 0;
        metrics.windowStartedAt = finishedAt;
    };

    RoomClient.prototype.getRenderState = function (now) {
        now = now || this.currentFrameNow || performance.now();
        if (this.freezeState && now < this.freezeUntil) {
            return this.freezeState;
        }
        if (this.freezeState && now >= this.freezeUntil) {
            this.freezeState = null;
        }
        return this.state;
    };

    RoomClient.prototype.addTrauma = function (amount) {
        this.trauma = Math.min(1.0, (this.trauma || 0) + amount);
    };

    RoomClient.prototype.getShakeOffset = function (now) {
        now = now || this.currentFrameNow || performance.now();
        var dt = this.lastShakeNow ? Math.min(0.1, (now - this.lastShakeNow) / 1000) : 0.016;
        this.lastShakeNow = now;
        if (this.trauma > 0) {
            this.trauma = Math.max(0, this.trauma - dt * 1.35);
        }
        var shake = (this.trauma || 0) * (this.trauma || 0);
        var baseShakeX = 0;
        var baseShakeY = 0;
        if (now < this.shakeUntil && this.shakeDuration) {
            var progress = clamp((now - this.shakeStartedAt) / this.shakeDuration, 0, 1);
            var fade = 1 - progress;
            baseShakeX = (Math.random() - 0.5) * this.shakePower * fade;
            baseShakeY = (Math.random() - 0.5) * this.shakePower * fade;
        }
        if (shake > 0.001) {
            var freq = now * 0.045;
            var traumaMax = 24;
            baseShakeX += (Math.sin(freq * 1.1) + Math.cos(freq * 1.7)) * 0.5 * traumaMax * shake;
            baseShakeY += (Math.cos(freq * 1.3) + Math.sin(freq * 1.9)) * 0.5 * traumaMax * shake;
        }
        return {
            x: baseShakeX,
            y: baseShakeY
        };
    };

    RoomClient.prototype.drawScreenFlash = function (now) {
        now = now || this.currentFrameNow || performance.now();
        if (now >= this.flashUntil || !this.flashDuration) {
            return;
        }
        var progress = clamp((now - this.flashStartedAt) / this.flashDuration, 0, 1);
        var alpha = this.flashPower * (1 - progress);
        this.ctx.save();
        this.ctx.fillStyle = "rgba(" + this.flashColor + "," + alpha + ")";
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.restore();
    };

    RoomClient.prototype.drawCinematicBanner = function (now) {
        if (!this.banner) {
            return;
        }
        now = now || this.currentFrameNow || performance.now();
        var age = now - this.banner.startedAt;
        if (age > this.banner.duration) {
            this.banner = null;
            return;
        }
        var progress = age / this.banner.duration;
        var alpha = progress < 0.12 ? progress / 0.12 : (progress > 0.78 ? (1 - progress) / 0.22 : 1);
        var ctx = this.ctx;
        var y = this.banner.kind === "combo" ? 132 : 96;
        var color = this.banner.kind === "rogue"
            ? "#c4b5fd"
            : (this.banner.kind === "boss" || this.banner.kind === "phase"
            ? "#fde68a"
            : (this.banner.kind === "rage" ? "#fecaca" : (this.banner.kind === "warning" ? "#fed7aa" : (this.banner.kind === "boss_drop" ? "#bbf7d0" : (this.banner.kind === "combo" ? "#fef08a" : "#e0f2fe")))));
        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = this.banner.kind === "boss" ? "bold 27px Arial, Microsoft YaHei, sans-serif" : "bold 22px Arial, Microsoft YaHei, sans-serif";
        ctx.lineWidth = 7;
        ctx.strokeStyle = "rgba(2, 6, 23, .82)";
        ctx.strokeText(this.banner.text, this.canvas.width / 2, y);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 18;
        ctx.fillText(this.banner.text, this.canvas.width / 2, y);
        ctx.restore();
    };

    RoomClient.prototype.drawComboOverlay = function (now) {
        if (!this.combo.count || this.combo.count < 3) {
            return;
        }
        now = now || this.currentFrameNow || performance.now();
        if (now > this.combo.pulseUntil) {
            return;
        }
        var alpha = clamp((this.combo.pulseUntil - now) / 900, 0, 1);
        var scale = 1 + Math.sin(now / 70) * 0.04;
        var ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(this.canvas.width / 2, 132);
        ctx.scale(scale, scale);
        ctx.textAlign = "center";
        ctx.font = "bold 30px Arial, Microsoft YaHei, sans-serif";
        ctx.lineWidth = 7;
        ctx.strokeStyle = "rgba(2, 6, 23, .8)";
        ctx.strokeText(this.combo.count + " COMBO", 0, 0);
        ctx.fillStyle = "#fef08a";
        ctx.shadowColor = "#facc15";
        ctx.shadowBlur = 22;
        ctx.fillText(this.combo.count + " COMBO", 0, 0);
        ctx.restore();
    };

    RoomClient.prototype.drawDropFlights = function (now) {
        if (!this.dropFlights.length) {
            return;
        }
        now = now || this.currentFrameNow || performance.now();
        var ctx = this.ctx;
        var keep = [];
        for (var i = 0; i < this.dropFlights.length; i += 1) {
            var flight = this.dropFlights[i];
            var player = this.findPlayer(flight.playerId);
            var targetX = player ? player.x : this.canvas.width / 2;
            var targetY = player ? player.y : this.canvas.height - 42;
            var progress = clamp((now - flight.startedAt) / flight.duration, 0, 1);
            if (progress < 1) {
                keep.push(flight);
            } else {
                delete this.dropFlightIds[flight.id];
            }
            var lift = Math.sin(progress * Math.PI) * 110;
            var eased = progress * progress * (3 - 2 * progress);
            var x = flight.x + (targetX - flight.x) * eased;
            var y = flight.y + (targetY - flight.y) * eased - lift;
            var alpha = progress > 0.85 ? (1 - progress) / 0.15 : 1;
            ctx.save();
            ctx.globalAlpha = clamp(alpha, 0, 1);
            ctx.globalCompositeOperation = "lighter";
            ctx.strokeStyle = "rgba(250, 204, 21, .42)";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(flight.x, flight.y);
            ctx.quadraticCurveTo((flight.x + targetX) / 2, Math.min(flight.y, targetY) - 120, x, y);
            ctx.stroke();
            ctx.shadowColor = "#facc15";
            ctx.shadowBlur = 18;
            ctx.fillStyle = "#fde68a";
            ctx.beginPath();
            ctx.arc(x, y, 9 + Math.sin(now / 60) * 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#34d399";
            ctx.beginPath();
            ctx.arc(x - 3, y - 3, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalCompositeOperation = "source-over";
            ctx.font = "bold 13px Arial, Microsoft YaHei, sans-serif";
            ctx.textAlign = "center";
            ctx.lineWidth = 4;
            ctx.strokeStyle = "rgba(2, 6, 23, .75)";
            ctx.fillStyle = "#dcfce7";
            var text = flight.dropName + (flight.reward ? " +" + flight.reward : "");
            ctx.strokeText(text, x, y - 18);
            ctx.fillText(text, x, y - 18);
            ctx.restore();
        }
        this.dropFlights = keep;
    };

    RoomClient.prototype.drawBossKillSummary = function (now) {
        var summary = this.bossKillSummary;
        if (!summary) {
            return;
        }
        now = now || this.currentFrameNow || performance.now();
        var age = now - summary.startedAt;
        if (age > summary.duration) {
            if (summary.id) {
                this.dismissedBossKillSummaryIds[summary.id] = true;
            }
            this.bossKillSummary = null;
            return;
        }
        var progress = age / summary.duration;
        var alpha = progress < 0.12 ? progress / 0.12 : (progress > 0.84 ? (1 - progress) / 0.16 : 1);
        var ctx = this.ctx;
        var w = 520;
        var h = 226;
        var x = (this.canvas.width - w) / 2;
        var y = 142;
        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.fillStyle = "rgba(2, 6, 23, .78)";
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = "rgba(250, 204, 21, .82)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
        ctx.fillStyle = "rgba(250, 204, 21, .12)";
        ctx.fillRect(x, y, w, 48);

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "bold 26px Arial, Microsoft YaHei, sans-serif";
        ctx.lineWidth = 6;
        ctx.strokeStyle = "rgba(0, 0, 0, .7)";
        ctx.fillStyle = "#fde68a";
        ctx.strokeText("BOSS 击杀", x + w / 2, y + 25);
        ctx.fillText("BOSS 击杀", x + w / 2, y + 25);

        ctx.textAlign = "left";
        ctx.font = "bold 17px Arial, Microsoft YaHei, sans-serif";
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(summary.bossName + " 被 " + summary.killerName + " 击杀", x + 24, y + 72);
        ctx.font = "14px Arial, Microsoft YaHei, sans-serif";
        ctx.fillStyle = "#fde68a";
        ctx.fillText("击杀奖励 +" + summary.reward + "  /  分值 " + summary.score, x + 24, y + 98);

        var infoY = y + 126;
        ctx.fillStyle = "#e0f2fe";
        if (summary.mvp) {
            ctx.fillText("MVP " + (summary.mvp.playerName || "玩家") + "  伤害 " + (summary.mvp.damage || 0) + "  奖励 +" + (summary.mvp.reward || 0), x + 24, infoY);
        } else {
            ctx.fillText("MVP 等待统计", x + 24, infoY);
        }
        ctx.fillStyle = summary.drop ? "#bbf7d0" : "#94a3b8";
        ctx.fillText(summary.drop ? ("稀有掉落 " + (summary.drop.name || "奖励") + " +" + (summary.drop.reward || 0)) : "本次无稀有掉落", x + 24, infoY + 25);

        ctx.font = "bold 13px Arial, Microsoft YaHei, sans-serif";
        ctx.fillStyle = "#c4b5fd";
        ctx.fillText("伤害排行", x + 332, y + 72);
        ctx.font = "12px Arial, Microsoft YaHei, sans-serif";
        var ranking = summary.ranking || [];
        if (!ranking.length) {
            ctx.fillStyle = "#94a3b8";
            ctx.fillText("暂无伤害明细", x + 332, y + 98);
        } else {
            for (var i = 0; i < Math.min(4, ranking.length); i += 1) {
                var row = ranking[i];
                var rowY = y + 98 + i * 24;
                ctx.fillStyle = i === 0 ? "#fde68a" : "#e2e8f0";
                ctx.fillText("#" + (i + 1) + " " + (row.playerName || "玩家"), x + 332, rowY);
                ctx.textAlign = "right";
                ctx.fillText(String(row.damage || 0), x + w - 24, rowY);
                ctx.textAlign = "left";
            }
        }

        ctx.fillStyle = "rgba(255, 255, 255, .08)";
        ctx.fillRect(x + 24, y + h - 28, w - 48, 4);
        ctx.fillStyle = "#facc15";
        ctx.fillRect(x + 24, y + h - 28, (w - 48) * clamp(1 - progress, 0, 1), 4);
        ctx.restore();
    };

    RoomClient.prototype.drawSkinCeremony = function (now) {
        var ceremony = this.skinCeremony;
        if (!ceremony || !ceremony.skin) {
            return;
        }
        now = now || this.currentFrameNow || performance.now();
        var age = now - ceremony.startedAt;
        if (age > ceremony.duration) {
            this.skinCeremony = null;
            return;
        }
        var progress = age / ceremony.duration;
        var alpha = progress < 0.12 ? progress / 0.12 : (progress > 0.84 ? (1 - progress) / 0.16 : 1);
        var skin = ceremony.skin;
        var accent = skin.accentColor || "#facc15";
        var glow = skin.glowColor || accent;
        var ctx = this.ctx;
        var w = 390;
        var h = 190;
        var x = (this.canvas.width - w) / 2;
        var y = this.canvas.height - h - 86;
        var level = clamp(this.cannonLevel || 7, 1, 7);
        var image = skin.assetPrefix ? this.images[skin.assetPrefix + level] : this.images["cannon" + level];
        var size = CANNON_SIZE[level] || CANNON_SIZE[7];
        var pulse = 0.5 + Math.sin(now / 90) * 0.5;

        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.fillStyle = "rgba(2, 6, 23, .82)";
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.shadowColor = glow;
        ctx.shadowBlur = 18 + pulse * 12;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
        ctx.shadowBlur = 0;

        ctx.fillStyle = "rgba(250, 204, 21, .12)";
        ctx.fillRect(x, y, w, 42);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "bold 22px Arial, Microsoft YaHei, sans-serif";
        ctx.lineWidth = 5;
        ctx.strokeStyle = "rgba(0, 0, 0, .75)";
        ctx.fillStyle = "#fde68a";
        ctx.strokeText(ceremony.title, x + w / 2, y + 22);
        ctx.fillText(ceremony.title, x + w / 2, y + 22);

        var cx = x + 118;
        var cy = y + 116;
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = glow;
        ctx.globalAlpha = clamp(alpha * 0.65, 0, 1);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 48 + pulse * 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = clamp(alpha, 0, 1);

        if (image && size) {
            ctx.save();
            ctx.translate(cx, cy + 6);
            ctx.rotate(Math.sin(now / 220) * 0.12);
            ctx.scale(1.18, 1.18);
            ctx.drawImage(image, 0, 0, size.w, size.h, -size.w / 2, -size.h / 2, size.w, size.h);
            ctx.restore();
        } else {
            ctx.fillStyle = accent;
            ctx.beginPath();
            ctx.arc(cx, cy, 31, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = glow;
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(cx, cy - 8);
            ctx.lineTo(cx, cy - 58);
            ctx.stroke();
        }

        for (var i = 0; i < 16; i += 1) {
            var angle = now / 520 + i * Math.PI * 2 / 16;
            var radius = 58 + (i % 3) * 7 + pulse * 4;
            var px = cx + Math.cos(angle) * radius;
            var py = cy + Math.sin(angle) * radius;
            ctx.fillStyle = i % 2 ? "#fde68a" : accent;
            ctx.globalAlpha = clamp(alpha * (0.45 + pulse * 0.4), 0, 1);
            ctx.beginPath();
            ctx.arc(px, py, 2.2 + (i % 4) * 0.5, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.textAlign = "left";
        ctx.font = "bold 22px Arial, Microsoft YaHei, sans-serif";
        ctx.fillStyle = "#f8fafc";
        ctx.fillText(skin.name || "炮台皮肤", x + 202, y + 88);
        ctx.font = "14px Arial, Microsoft YaHei, sans-serif";
        ctx.fillStyle = "#cbd5e1";
        ctx.fillText("已装配到当前炮台", x + 202, y + 116);
        ctx.fillStyle = "#fde68a";
        ctx.fillText("等级 " + level + " 预览", x + 202, y + 142);
        ctx.fillStyle = "rgba(255, 255, 255, .1)";
        ctx.fillRect(x + 202, y + h - 24, 148, 4);
        ctx.fillStyle = accent;
        ctx.fillRect(x + 202, y + h - 24, 148 * clamp(1 - progress, 0, 1), 4);
        ctx.restore();
    };

    RoomClient.prototype.drawBackground = function () {
        var bg = this.images.game_bg;
        if (bg) {
            this.ctx.drawImage(bg, 0, 0, this.canvas.width, this.canvas.height);
        } else {
            this.ctx.fillStyle = "#082f49";
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }
        this.drawAmbientWater();
    };

    RoomClient.prototype.drawAmbientWater = function () {
        var ctx = this.ctx;
        var now = this.currentFrameWallNow || Date.now();
        var w = this.canvas.width;
        var h = this.canvas.height;
        var topGlow = ctx.createLinearGradient(0, 0, 0, h * 0.4);
        topGlow.addColorStop(0, "rgba(12, 74, 110, 0.32)");
        topGlow.addColorStop(1, "rgba(8, 47, 73, 0)");
        ctx.fillStyle = topGlow;
        ctx.fillRect(0, 0, w, h * 0.42);

        var floorGlow = ctx.createLinearGradient(0, h * 0.6, 0, h);
        floorGlow.addColorStop(0, "rgba(8, 47, 73, 0)");
        floorGlow.addColorStop(1, "rgba(2, 6, 23, 0.42)");
        ctx.fillStyle = floorGlow;
        ctx.fillRect(0, h * 0.58, w, h * 0.42);

        if (this.causticRays && this.causticRays.length) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            for (var r = 0; r < this.causticRays.length; r += 1) {
                var ray = this.causticRays[r];
                var rayX = (ray.x * w + Math.sin(now * 0.0008 * ray.speed + r) * 35) % (w + 120) - 60;
                var rayAlpha = ray.alpha * (0.7 + 0.3 * Math.sin(now * 0.0012 * ray.speed + r));
                ctx.save();
                ctx.translate(rayX, 0);
                ctx.rotate(ray.tilt);
                var rayGrad = ctx.createLinearGradient(0, 0, ray.width * 0.8, h * 0.9);
                rayGrad.addColorStop(0, "rgba(186, 230, 253, " + (rayAlpha * 1.5).toFixed(3) + ")");
                rayGrad.addColorStop(0.35, "rgba(56, 189, 248, " + rayAlpha.toFixed(3) + ")");
                rayGrad.addColorStop(1, "rgba(14, 165, 233, 0)");
                ctx.fillStyle = rayGrad;
                ctx.beginPath();
                ctx.moveTo(-ray.width * 0.25, 0);
                ctx.lineTo(ray.width * 0.8, 0);
                ctx.lineTo(ray.width * 2.2, h);
                ctx.lineTo(-ray.width * 0.8, h);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
            ctx.restore();
        }

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (var i = 0; i < this.currentBands.length; i += 1) {
            var band = this.currentBands[i];
            var phaseX = (band.x * w + (now * band.speed * 0.04)) % (w + 180) - 90;
            var phaseY = (band.y * h + Math.sin(now / 1600 + i) * 18) % (h + 60);
            ctx.save();
            ctx.translate(phaseX, phaseY);
            ctx.rotate(band.tilt);
            var bandGradient = ctx.createLinearGradient(-w * band.width, 0, w * band.width, 0);
            bandGradient.addColorStop(0, "rgba(" + band.hue + ",0)");
            bandGradient.addColorStop(0.5, "rgba(" + band.hue + "," + band.alpha.toFixed(3) + ")");
            bandGradient.addColorStop(1, "rgba(" + band.hue + ",0)");
            ctx.fillStyle = bandGradient;
            ctx.fillRect(-w * band.width, -h * band.height * 0.5, w * band.width * 2, h * band.height);
            ctx.restore();
        }
        ctx.restore();

        ctx.save();
        for (var b = 0; b < this.waterBubbles.length; b += 1) {
            var bubble = this.waterBubbles[b];
            var px = (bubble.x * w + Math.sin(now / bubble.wobble + bubble.offset) * 12 + now * bubble.drift * 0.002) % (w + 24);
            var py = (h + bubble.y * h - now * bubble.speed * 0.03) % (h + 40);
            if (px < -16) {
                px += w + 24;
            }
            if (py < -20) {
                py += h + 40;
            }
            ctx.globalAlpha = bubble.alpha;
            ctx.strokeStyle = "rgba(226, 232, 240, 0.9)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(px, py, bubble.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = bubble.alpha * 0.38;
            ctx.fillStyle = "#e0f2fe";
            ctx.beginPath();
            ctx.arc(px + bubble.radius * 0.28, py - bubble.radius * 0.32, Math.max(0.7, bubble.radius * 0.24), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        if (this.planktons && this.planktons.length) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            for (var pIdx = 0; pIdx < this.planktons.length; pIdx += 1) {
                var pObj = this.planktons[pIdx];
                var plX = (pObj.x * w + Math.sin(now * pObj.driftSpeed + pObj.offset) * 20) % w;
                var plY = (pObj.y * h + Math.cos(now * pObj.driftSpeed * 0.7 + pObj.offset) * 15) % h;
                if (plX < 0) plX += w;
                if (plY < 0) plY += h;
                var plAlpha = 0.25 + 0.35 * Math.sin(now * pObj.pulseSpeed + pObj.offset);
                ctx.fillStyle = pObj.color + plAlpha.toFixed(3) + ")";
                ctx.beginPath();
                ctx.arc(plX, plY, pObj.radius, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
        this.drawWaterRipples(now);
    };

    RoomClient.prototype.drawFish = function () {
        var ctx = this.ctx;
        var fish = this.state.fish || [];
        var wallNow = this.currentFrameWallNow || Date.now();
        var serverNow = this.currentServerNow || (this.state.serverTime || wallNow);
        var frameTick = Math.floor(wallNow / 120);
        var elitePulse = 0.5 + Math.sin(wallNow / 120) * 0.5;
        var elapsed = this.lastStateReceivedAt ? (performance.now() - this.lastStateReceivedAt) : 0;
        var ratio = Math.min(2.0, Math.max(0, elapsed / 40));
        for (var i = 0; i < fish.length; i += 1) {
            var item = fish[i];
            var size = FISH_SIZE[item.type];
            var image = this.images["fish" + item.type];
            if (!size || !image) {
                continue;
            }
            var frame = frameTick % (size.frames || 4);
            var drawW = size.drawW || size.w;
            var drawH = size.drawH || size.h;
            if (
                item.x + drawW / 2 < -36 ||
                item.x - drawW / 2 > this.canvas.width + 36 ||
                item.y + drawH / 2 < -36 ||
                item.y - drawH / 2 > this.canvas.height + 36
            ) {
                continue;
            }
            var rogueTarget = item.rarity === "rogue_elite" || item.rarity === "rogue_chest";
            var rarity = item.rarity || "normal";
            var trailAlpha = rarity === "boss" ? 0.22 : (rogueTarget ? 0.18 : 0.1);
            var trailLength = drawW * (rarity === "boss" ? 0.9 : (rogueTarget ? 0.7 : 0.52));
            var accentColor = rarity === "boss" ? "251,146,60" : (rogueTarget ? "250,204,21" : "125,211,252");
            var swimPhase = wallNow * 0.0055 * (item.speed || 1) + (item.id ? (item.id.charCodeAt(item.id.length - 1) || 0) : 0);
            var swimWiggle = Math.sin(swimPhase) * (rarity === "boss" ? 2.2 : 4.2);
            var isHitFlashing = item.damageFlashUntil && item.damageFlashUntil > serverNow;
            var drawX = item.x + Math.cos(item.rotate * Math.PI / 180) * item.speed * ratio;
            var drawY = item.y + Math.sin(item.rotate * Math.PI / 180) * item.speed * ratio;
            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate((item.rotate + swimWiggle) * Math.PI / 180);
            if (isHitFlashing) {
                ctx.scale(1.08, 0.92);
            }
            ctx.globalAlpha = 0.22;
            ctx.fillStyle = "rgba(2, 6, 23, 0.62)";
            ctx.beginPath();
            ctx.ellipse(drawW * 0.08, drawH * 0.18, drawW * 0.42, drawH * 0.2, 0, 0, Math.PI * 2);
            ctx.fill();
            var wake = ctx.createLinearGradient(-trailLength, 0, drawW * 0.12, 0);
            wake.addColorStop(0, "rgba(" + accentColor + ",0)");
            wake.addColorStop(0.55, "rgba(" + accentColor + "," + trailAlpha.toFixed(3) + ")");
            wake.addColorStop(1, "rgba(255,255,255,0)");
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = trailAlpha;
            ctx.fillStyle = wake;
            ctx.beginPath();
            ctx.ellipse(-drawW * 0.12, 0, trailLength, drawH * 0.18, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1;
            if (rogueTarget) {
                ctx.globalCompositeOperation = "lighter";
                ctx.globalAlpha = 0.34 + elitePulse * 0.22;
                ctx.strokeStyle = "#facc15";
                ctx.fillStyle = "rgba(167, 139, 250, .18)";
                ctx.shadowColor = "#facc15";
                ctx.shadowBlur = 22;
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.ellipse(0, 0, drawW * (0.72 + elitePulse * 0.08), drawH * (0.58 + elitePulse * 0.1), 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.globalAlpha = 0.26 + elitePulse * 0.22;
                ctx.strokeStyle = "#a78bfa";
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(0, 0, drawW * (0.92 + elitePulse * 0.12), drawH * (0.76 + elitePulse * 0.12), 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.shadowBlur = 0;
                ctx.globalAlpha = 1;
                ctx.globalCompositeOperation = "source-over";
            }
            if (rarity !== "boss") {
                ctx.globalAlpha = 0.18;
                ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
                ctx.fillRect(-drawW * 0.42, -drawH * 0.1, drawW * 0.28, drawH * 0.08);
                ctx.globalAlpha = 1;
            }
            ctx.drawImage(image, 0, frame * size.h, size.w, size.h, -drawW / 2, -drawH / 2, drawW, drawH);
            if (isHitFlashing) {
                ctx.save();
                ctx.globalCompositeOperation = "source-atop";
                ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
                ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
                ctx.restore();
            }
            if (item.rarity === "boss" && Number(item.phase) >= 2) {
                var phase = Number(item.phase) || 1;
                var pulse = 0.55 + Math.sin(wallNow / (phase >= 3 ? 110 : 160)) * 0.22;
                ctx.globalAlpha = phase >= 3 ? 0.62 : 0.42;
                ctx.strokeStyle = phase >= 3 ? "#fb7185" : "#fde68a";
                ctx.lineWidth = phase >= 3 ? 6 : 4;
                ctx.shadowColor = phase >= 3 ? "#ef4444" : "#f59e0b";
                ctx.shadowBlur = phase >= 3 ? 24 : 16;
                ctx.beginPath();
                ctx.ellipse(0, 0, drawW * (0.58 + pulse * 0.12), drawH * (0.44 + pulse * 0.08), 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.shadowBlur = 0;
                ctx.globalAlpha = 1;
            }
            if (item.rarity === "boss" && item.surgeUntil > serverNow) {
                ctx.globalAlpha = 0.72;
                ctx.strokeStyle = "#67e8f9";
                ctx.lineWidth = 5;
                ctx.shadowColor = "#22d3ee";
                ctx.shadowBlur = 18;
                ctx.beginPath();
                ctx.ellipse(0, 0, drawW * 0.62, drawH * 0.48, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.shadowBlur = 0;
            }
            if (item.rarity === "boss" && item.damageFlashUntil > serverNow) {
                ctx.globalAlpha = 0.34;
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
            }
            if (rogueTarget && item.damageFlashUntil > serverNow) {
                ctx.globalAlpha = 0.42;
                ctx.fillStyle = "#fff7ad";
                ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
            }
            ctx.restore();
            if (item.rarity === "boss") {
                this.drawBossBar(item, size);
            }
            if (rogueTarget) {
                this.drawRogueEliteBar(item, size);
            }
        }
    };

    RoomClient.prototype.drawBossBar = function (item, size) {
        var ctx = this.ctx;
        var drawW = size.drawW || size.w;
        var drawH = size.drawH || size.h;
        if (
            item.x + drawW / 2 < 0 ||
            item.x - drawW / 2 > this.canvas.width ||
            item.y + drawH / 2 < 0 ||
            item.y - drawH / 2 > this.canvas.height
        ) {
            return;
        }
        var maxHp = Math.max(1, Number(item.maxHp) || 1);
        var hp = clamp(Number(item.hp) || 0, 0, maxHp);
        var percent = hp / maxHp;
        var barW = Math.max(96, Math.min(178, drawW * 0.92));
        var x = clamp(item.x - barW / 2, 8, this.canvas.width - barW - 8);
        var y = clamp(item.y - drawH / 2 - 24, 8, this.canvas.height - 34);
        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, .78)";
        ctx.fillRect(x, y, barW, 18);
        ctx.fillStyle = "#7f1d1d";
        ctx.fillRect(x + 2, y + 2, barW - 4, 14);
        ctx.fillStyle = Number(item.phase) >= 3 ? "#fb7185" : (Number(item.phase) >= 2 ? "#f97316" : (percent > 0.45 ? "#facc15" : "#ef4444"));
        ctx.fillRect(x + 2, y + 2, (barW - 4) * percent, 14);
        ctx.strokeStyle = "rgba(255, 255, 255, .75)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, barW, 18);
        ctx.font = "bold 12px Arial, Microsoft YaHei, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff7ad";
        ctx.fillText((item.bossName || "Boss") + " P" + (Number(item.phase) || 1) + " " + hp + "/" + maxHp, x + barW / 2, y + 9);
        ctx.restore();
    };

    RoomClient.prototype.drawRogueEliteBar = function (item, size) {
        var ctx = this.ctx;
        var drawW = size.drawW || size.w;
        var drawH = size.drawH || size.h;
        if (
            item.x + drawW / 2 < 0 ||
            item.x - drawW / 2 > this.canvas.width ||
            item.y + drawH / 2 < 0 ||
            item.y - drawH / 2 > this.canvas.height
        ) {
            return;
        }
        var maxHp = Math.max(1, Number(item.maxHp) || 1);
        var hp = clamp(Number(item.hp) || 0, 0, maxHp);
        var percent = hp / maxHp;
        var barW = Math.max(86, Math.min(146, drawW * 0.94));
        var x = clamp(item.x - barW / 2, 8, this.canvas.width - barW - 8);
        var y = clamp(item.y - drawH / 2 - 28, 8, this.canvas.height - 38);
        var label = item.eventName || "\u5f3a\u5316\u5b9d\u7bb1";
        ctx.save();
        ctx.fillStyle = "rgba(24, 24, 27, .76)";
        ctx.fillRect(x, y, barW, 24);
        ctx.strokeStyle = "rgba(250, 204, 21, .9)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, barW, 24);
        ctx.fillStyle = "rgba(88, 28, 135, .86)";
        ctx.fillRect(x + 3, y + 15, barW - 6, 5);
        ctx.fillStyle = "#facc15";
        ctx.fillRect(x + 3, y + 15, (barW - 6) * percent, 5);
        ctx.font = "bold 12px Arial, Microsoft YaHei, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fef3c7";
        ctx.fillText(label + " " + hp + "/" + maxHp, x + barW / 2, y + 8);
        ctx.restore();
    };

    RoomClient.prototype.drawBossDamageBoard = function () {
        if (!this.state || !this.state.fish) {
            return;
        }
        var boss = null;
        for (var i = 0; i < this.state.fish.length; i += 1) {
            if (this.state.fish[i].rarity === "boss") {
                boss = this.state.fish[i];
                break;
            }
        }
        if (!boss) {
            return;
        }
        var ranking = boss.damageRanking || [];
        var ctx = this.ctx;
        var x = 292;
        var y = 118;
        var w = 216;
        var h = 42 + Math.max(1, Math.min(3, ranking.length)) * 20;
        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, .68)";
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = "rgba(125, 211, 252, .72)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, w, h);
        ctx.font = "bold 13px Arial, Microsoft YaHei, sans-serif";
        ctx.textAlign = "left";
        ctx.fillStyle = "#e0f2fe";
        ctx.fillText("Boss 伤害榜", x + 10, y + 18);
        ctx.textAlign = "right";
        ctx.fillStyle = "#fde68a";
        ctx.fillText((boss.hp || 0) + "/" + (boss.maxHp || 0), x + w - 10, y + 18);
        ctx.textAlign = "left";
        ctx.font = "12px Arial, Microsoft YaHei, sans-serif";
        if (!ranking.length) {
            ctx.fillStyle = "#cbd5e1";
            ctx.fillText("等待输出", x + 10, y + 42);
        } else {
            for (var r = 0; r < Math.min(3, ranking.length); r += 1) {
                var entry = ranking[r];
                var rowY = y + 42 + r * 20;
                ctx.fillStyle = r === 0 ? "#fef3c7" : "#cbd5e1";
                ctx.fillText("#" + (r + 1) + " " + (entry.playerName || "玩家"), x + 10, rowY);
                ctx.textAlign = "right";
                ctx.fillText(entry.damage + "伤害", x + w - 10, rowY);
                ctx.textAlign = "left";
            }
        }
        ctx.restore();
    };

    RoomClient.prototype.getLockedTargetFish = function () {
        if (!this.lockedTargetFishId || !this.state || !this.state.fish) {
            return null;
        }
        for (var i = 0; i < this.state.fish.length; i += 1) {
            var f = this.state.fish[i];
            if (f.id === this.lockedTargetFishId) {
                return f;
            }
        }
        this.lockedTargetFishId = null;
        return null;
    };

    RoomClient.prototype.drawLockOnTarget = function (now) {
        var target = this.getLockedTargetFish();
        if (!target) {
            return;
        }
        var me = this.getMe();
        if (!me) {
            return;
        }
        var ctx = this.ctx;
        var startX = me.x;
        var startY = me.y;
        var endX = target.x;
        var endY = target.y;

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "rgba(244, 63, 94, 0.78)";
        ctx.lineWidth = 2;
        ctx.shadowColor = "#f43f5e";
        ctx.shadowBlur = 10;
        var dashOffset = (now * 0.04) % 24;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -dashOffset;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.setLineDash([]);

        var size = FISH_SIZE[target.type] || { w: 80, h: 80 };
        var reticleRadius = Math.max(32, Math.max(size.w || 60, size.h || 60) * 0.6);
        var rotAngle = now * 0.003;

        ctx.translate(endX, endY);
        ctx.rotate(rotAngle);
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 2.5;
        ctx.shadowColor = "#f43f5e";
        ctx.shadowBlur = 16;
        for (var k = 0; k < 4; k += 1) {
            ctx.save();
            ctx.rotate(k * Math.PI * 0.5);
            ctx.beginPath();
            ctx.arc(0, 0, reticleRadius, -0.3, 0.3);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(reticleRadius - 6, 0);
            ctx.lineTo(reticleRadius + 8, 0);
            ctx.stroke();
            ctx.restore();
        }
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    };

    RoomClient.prototype.drawBullets = function () {
        var ctx = this.ctx;
        var image = this.images.bullet;
        if (!image) {
            return;
        }
        var bullets = this.state.bullets || [];
        var elapsed = this.lastStateReceivedAt ? (performance.now() - this.lastStateReceivedAt) : 0;
        var ratio = Math.min(2.0, Math.max(0, elapsed / 40));
        for (var i = 0; i < bullets.length; i += 1) {
            var bullet = bullets[i];
            var size = BULLET_SIZE[bullet.type];
            if (!size) {
                continue;
            }
            if (
                bullet.x + size.w < -48 ||
                bullet.x - size.w > this.canvas.width + 48 ||
                bullet.y + size.h < -48 ||
                bullet.y - size.h > this.canvas.height + 48
            ) {
                continue;
            }
            var owner = this.findPlayer(bullet.ownerId);
            var isFever = this.feverActiveUntil && performance.now() < this.feverActiveUntil && (bullet.ownerId === this.playerId);
            var color = isFever ? "#facc15" : (bullet.ownerColor || (owner ? owner.color : "#f8fafc"));
            var drawX = bullet.x + Math.sin(bullet.rotate * Math.PI / 180) * bullet.speed * ratio;
            var drawY = bullet.y - Math.cos(bullet.rotate * Math.PI / 180) * bullet.speed * ratio;
            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(bullet.rotate * Math.PI / 180);
            ctx.globalCompositeOperation = "lighter";
            var tailLength = size.h + 28 + (bullet.type || 1) * 3 + (isFever ? 18 : 0);
            var cometGrad = ctx.createLinearGradient(0, size.h / 2 + tailLength, 0, size.h / 2 - 4);
            cometGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
            cometGrad.addColorStop(0.4, colorWithAlpha(color, isFever ? 0.75 : 0.45));
            cometGrad.addColorStop(0.9, colorWithAlpha(color, 0.95));
            cometGrad.addColorStop(1, "#ffffff");
            ctx.fillStyle = cometGrad;
            ctx.beginPath();
            ctx.moveTo(0, size.h / 2 + tailLength);
            ctx.lineTo(-size.w * (isFever ? 0.7 : 0.45), size.h / 2);
            ctx.lineTo(size.w * (isFever ? 0.7 : 0.45), size.h / 2);
            ctx.closePath();
            ctx.fill();

            if (isFever) {
                ctx.strokeStyle = "rgba(253, 224, 71, 0.8)";
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(-size.w * 0.35, size.h / 2 + 10);
                ctx.lineTo(-size.w * 0.35, -size.h * 0.5);
                ctx.moveTo(size.w * 0.35, size.h / 2 + 10);
                ctx.lineTo(size.w * 0.35, -size.h * 0.5);
                ctx.stroke();
            }

            ctx.fillStyle = "#ffffff";
            ctx.shadowColor = color;
            ctx.shadowBlur = isFever ? 28 : 18;
            ctx.beginPath();
            ctx.arc(0, size.h / 2 - 2, isFever ? 6 : 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.globalCompositeOperation = "source-over";

            ctx.drawImage(image, size.x, size.y, size.w, size.h, -size.w / 2, -size.h / 2, size.w, size.h);
            ctx.restore();
        }
    };

    RoomClient.prototype.drawHitEvents = function () {
        var ctx = this.ctx;
        var events = this.state.recentEvents || [];
        var now = this.currentServerNow || (this.state.serverTime || Date.now());
        var start = Math.max(0, events.length - 28);
        for (var i = start; i < events.length; i += 1) {
            var event = events[i];
            var age = now - event.at;
            if (event.type === "hit" && event.playerId !== this.playerId && getEventValue(event) < 180) {
                continue;
            }
            if (event.type === "rogue_elite_hit" && event.playerId !== this.playerId) {
                continue;
            }
            if ((event.type === "rogue_choice" || event.type === "rogue_buff" || event.type === "rogue_chest") && event.playerId !== this.playerId) {
                continue;
            }
            var headline = event.type === "boss_spawn" || event.type === "boss_fish_tide" || event.type === "boss_skill" || event.type === "boss_phase" || event.type === "boss_warning" || event.type === "timed_tide_warning" || event.type === "timed_fish_tide" || event.type === "rogue_event_warning" || event.type === "rogue_elite_spawn";
            var triggerAt = Number(event.triggerAt) || 0;
            var headlineTtl = triggerAt > Number(event.at) ? Math.max(2400, triggerAt - Number(event.at) + 1200) : 2400;
            var rogueEvent = event.type === "rogue_choice" || event.type === "rogue_buff" || event.type === "rogue_chest" || event.type === "rogue_elite_hit" || event.type === "rogue_elite_kill";
            var ttl = headline ? headlineTtl : (event.type === "boss_mvp" || event.type === "boss_drop" || rogueEvent ? 2400 : 1500);
            if (age < 0 || age > ttl) {
                continue;
            }
            var alpha = Math.max(0, 1 - age / ttl);
            var effectColor = getEventSkinColor(event, "#facc15");
            if (headline) {
                this.drawBossTelegraph(event, age, alpha);
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.font = "bold 24px Arial, Microsoft YaHei, sans-serif";
                ctx.textAlign = "center";
                ctx.strokeStyle = "rgba(0,0,0,.7)";
                ctx.lineWidth = 5;
                ctx.strokeText(event.message || "Boss 技能", this.canvas.width / 2, 88);
                ctx.fillStyle = (event.type === "boss_fish_tide" || event.type === "timed_fish_tide") ? "#a7f3d0" : ((event.type === "boss_warning" || event.type === "timed_tide_warning") ? "#fed7aa" : (event.type === "boss_phase" ? "#fecaca" : (event.type === "boss_skill" ? "#bae6fd" : ((event.type === "rogue_event_warning" || event.type === "rogue_elite_spawn") ? "#fef3c7" : "#fde68a"))));
                ctx.fillText(event.message || "Boss 技能", this.canvas.width / 2, 88);
                ctx.restore();
                continue;
            }
            var radius = 24 + age / 35;
            var size = FISH_SIZE[event.fishType];
            var deadImage = this.images["fishDead" + event.fishType];
            ctx.save();
            if ((event.type === "hit" || event.type === "boss_kill" || event.type === "rogue_elite_kill") && size && deadImage && size.deadFrames) {
                var deadFrame = Math.min(size.deadFrames - 1, Math.floor((age / 1500) * size.deadFrames));
                var deadDrawW = size.deadDrawW || size.deadW;
                var deadDrawH = size.deadDrawH || size.deadH;
                ctx.translate(event.x, event.y);
                ctx.rotate((event.rotate || 0) * Math.PI / 180);
                ctx.globalAlpha = Math.max(0, 0.95 - age / 1900);
                ctx.drawImage(
                    deadImage,
                    0,
                    deadFrame * size.deadH,
                    size.deadW,
                    size.deadH,
                    -deadDrawW / 2,
                    -deadDrawH / 2,
                    deadDrawW,
                    deadDrawH
                );
                ctx.restore();
                ctx.save();
            }
            ctx.globalAlpha = alpha;
            this.drawCoinBurst(event, age, alpha);
            this.drawSkinKillSpecial(event, age, alpha, effectColor);
            if (event.type === "boss_kill" || event.type === "rogue_elite_kill") {
                ctx.save();
                ctx.globalAlpha = alpha * 0.9;
                ctx.strokeStyle = event.type === "rogue_elite_kill" ? "#facc15" : effectColor;
                ctx.lineWidth = 5;
                ctx.shadowColor = event.type === "rogue_elite_kill" ? "#facc15" : effectColor;
                ctx.shadowBlur = 24;
                ctx.beginPath();
                ctx.arc(event.x, event.y, 44 + age / 12, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
            ctx.strokeStyle = event.type === "boss_hit"
                ? "#f97316"
                : (event.type === "boss_mvp" ? "#c084fc" : (event.type === "boss_drop" ? "#34d399" : effectColor));
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(event.x, event.y, radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.font = "bold 18px Arial, Microsoft YaHei, sans-serif";
            ctx.textAlign = "center";
            ctx.fillStyle = event.type === "boss_hit"
                ? "#fed7aa"
                : (event.type === "boss_mvp" ? "#f3e8ff" : (event.type === "boss_drop" ? "#dcfce7" : effectColor));
            var text = "";
            if (event.type === "boss_hit") {
                text = (event.playerName || "玩家") + " -" + event.damage;
            } else if (event.type === "boss_mvp") {
                text = "MVP " + (event.playerName || "玩家") + " +" + event.reward;
            } else if (event.type === "boss_drop") {
                text = (event.dropName || "稀有掉落") + " +" + event.reward;
            } else if (event.type === "rogue_elite_hit") {
                text = "\u5b9d\u7bb1 -" + (event.damage || 0);
            } else if (event.type === "rogue_elite_kill") {
                text = "\u5f3a\u5316\u5b9d\u7bb1 +" + (event.reward || 0);
            } else {
                text = (event.playerName || "玩家") + " +" + event.reward;
            }
            if (event.type === "rogue_choice") {
                text = "\u4e09\u9009\u4e00\u5f3a\u5316";
            } else if (event.type === "rogue_buff") {
                text = (event.buffName || "\u5f3a\u5316") + (event.stack > 1 ? (" x" + event.stack) : "");
            } else if (event.type === "rogue_chest") {
                text = "\u5f3a\u5316\u5b9d\u7bb1";
            }
            ctx.fillText(text, event.x, event.y - 24 - age / 45);
            ctx.restore();
        }
    };

    RoomClient.prototype.drawSkinKillSpecial = function (event, age, alpha, effectColor) {
        if (!event || (event.type !== "hit" && event.type !== "boss_kill" && event.type !== "rogue_elite_kill")) {
            return;
        }
        var style = String(event.feedStyle || "clean").toLowerCase();
        var boss = event.type === "boss_kill";
        var elite = event.type === "rogue_elite_kill";
        var progress = clamp(age / (boss ? 2100 : 1500), 0, 1);
        var wave = Math.sin(progress * Math.PI);
        var ctx = this.ctx;
        var x = Number(event.x) || this.canvas.width / 2;
        var y = Number(event.y) || this.canvas.height / 2;
        var power = boss ? 1.65 : (elite ? 1.35 : 1);
        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = effectColor;
        ctx.fillStyle = effectColor;
        ctx.shadowColor = effectColor;
        ctx.shadowBlur = boss ? 24 : 14;

        if (style === "neon") {
            ctx.lineWidth = boss ? 4 : 2.5;
            for (var n = 0; n < 3; n += 1) {
                var radius = (28 + n * 18 + progress * 92) * power;
                ctx.globalAlpha = alpha * (0.42 - n * 0.08 + wave * 0.24);
                ctx.beginPath();
                for (var a = 0; a <= 18; a += 1) {
                    var angle = a * Math.PI * 2 / 18;
                    var jitter = Math.sin(age / 32 + a * 1.7 + n) * 7;
                    var px = x + Math.cos(angle) * (radius + jitter);
                    var py = y + Math.sin(angle) * (radius + jitter);
                    if (a === 0) {
                        ctx.moveTo(px, py);
                    } else {
                        ctx.lineTo(px, py);
                    }
                }
                ctx.stroke();
            }
        } else if (style === "gold" || style === "royal") {
            ctx.lineWidth = boss ? 4 : 2;
            for (var g = 0; g < 18; g += 1) {
                var goldAngle = g * Math.PI * 2 / 18 + progress * Math.PI * (style === "royal" ? 1.5 : 1);
                var inner = (18 + progress * 22) * power;
                var outer = (54 + progress * 86 + (g % 3) * 9) * power;
                ctx.globalAlpha = alpha * (0.22 + wave * 0.48);
                ctx.beginPath();
                ctx.moveTo(x + Math.cos(goldAngle) * inner, y + Math.sin(goldAngle) * inner);
                ctx.lineTo(x + Math.cos(goldAngle) * outer, y + Math.sin(goldAngle) * outer);
                ctx.stroke();
                if (style === "royal" && g % 3 === 0) {
                    ctx.beginPath();
                    ctx.arc(x + Math.cos(goldAngle) * outer, y + Math.sin(goldAngle) * outer, 4 + wave * 2, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        } else if (style === "coral") {
            for (var c = 0; c < 10; c += 1) {
                var petal = c * Math.PI * 2 / 10 + age / 620;
                var px2 = x + Math.cos(petal) * (36 + progress * 76) * power;
                var py2 = y + Math.sin(petal) * (24 + progress * 52) * power;
                ctx.globalAlpha = alpha * (0.28 + wave * 0.42);
                ctx.save();
                ctx.translate(px2, py2);
                ctx.rotate(petal);
                ctx.beginPath();
                ctx.ellipse(0, 0, (boss ? 18 : 12) * (1 - progress * 0.28), 5 + wave * 3, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        } else if (style === "violet") {
            ctx.lineWidth = boss ? 3.5 : 2;
            for (var s = 0; s < 12; s += 1) {
                var starAngle = s * Math.PI * 2 / 12 + progress * 0.8;
                var shortR = (22 + progress * 38) * power;
                var longR = (64 + progress * 92 + (s % 2) * 18) * power;
                ctx.globalAlpha = alpha * (0.3 + wave * 0.44);
                ctx.beginPath();
                ctx.moveTo(x + Math.cos(starAngle) * shortR, y + Math.sin(starAngle) * shortR);
                ctx.lineTo(x + Math.cos(starAngle) * longR, y + Math.sin(starAngle) * longR);
                ctx.stroke();
            }
            ctx.globalAlpha = alpha * (0.18 + wave * 0.22);
            ctx.beginPath();
            ctx.arc(x, y, (44 + progress * 72) * power, 0, Math.PI * 2);
            ctx.stroke();
        } else {
            ctx.lineWidth = boss ? 4 : 2;
            ctx.globalAlpha = alpha * (0.22 + wave * 0.3);
            ctx.beginPath();
            ctx.arc(x, y, (34 + progress * 78) * power, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
    };

    RoomClient.prototype.drawBossTelegraph = function (event, age, alpha) {
        if (!event || (event.type !== "boss_warning" && event.type !== "boss_phase" && event.type !== "boss_fish_tide" && event.type !== "timed_tide_warning" && event.type !== "timed_fish_tide" && event.type !== "rogue_event_warning" && event.type !== "rogue_elite_spawn")) {
            return;
        }
        var ctx = this.ctx;
        var x = Number(event.x) || this.canvas.width / 2;
        var y = Number(event.y) || this.canvas.height / 2;
        var rotate = Number(event.rotate) || 0;
        var phase = Number(event.phase) || 1;
        var progress = clamp(age / 1200, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        var rogueTelegraph = event.type === "rogue_event_warning" || event.type === "rogue_elite_spawn";
        var isBossAlert = event.type === "boss_warning" || event.type === "boss_phase";
        if (isBossAlert) {
            var barH = 14;
            var w = this.canvas.width;
            var h = this.canvas.height;
            var stripeOffset = (age * 0.08) % 24;
            ctx.save();
            ctx.fillStyle = "rgba(239, 68, 68, " + (0.28 * alpha).toFixed(3) + ")";
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = "#ef4444";
            ctx.fillRect(0, 0, w, barH);
            ctx.fillRect(0, h - barH, w, barH);
            ctx.fillStyle = "#0f172a";
            for (var bx = -24 + stripeOffset; bx < w + 24; bx += 28) {
                ctx.beginPath();
                ctx.moveTo(bx, 0);
                ctx.lineTo(bx + 12, 0);
                ctx.lineTo(bx + 4, barH);
                ctx.lineTo(bx - 8, barH);
                ctx.closePath();
                ctx.fill();

                ctx.beginPath();
                ctx.moveTo(bx, h - barH);
                ctx.lineTo(bx + 12, h - barH);
                ctx.lineTo(bx + 4, h);
                ctx.lineTo(bx - 8, h);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
        }
        ctx.lineWidth = event.type === "boss_phase" ? 5 : (rogueTelegraph ? 4 : 3);
        ctx.strokeStyle = rogueTelegraph ? "#facc15" : (phase >= 3 ? "#fb7185" : "#f97316");
        ctx.fillStyle = rogueTelegraph ? "rgba(167, 139, 250, .16)" : (phase >= 3 ? "rgba(251, 113, 133, .14)" : "rgba(251, 191, 36, .12)");
        ctx.shadowColor = rogueTelegraph ? "#facc15" : (phase >= 3 ? "#ef4444" : "#f97316");
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(x, y, 34 + progress * 72, 0, Math.PI * 2);
        ctx.stroke();
        if (event.skill === "fish_tide" || event.type === "boss_fish_tide" || event.type === "timed_tide_warning" || event.type === "timed_fish_tide") {
            var direction = event.tideDirection || event.sourceEdge || event.direction || "";
            var fromRight = direction ? direction === "right" : x > this.canvas.width / 2;
            var edgeX = fromRight ? this.canvas.width - 12 : 12;
            var arrowDir = fromRight ? -1 : 1;
            ctx.setLineDash([14, 9]);
            for (var i = 0; i < 5; i += 1) {
                var laneY = clamp(y - 120 + i * 60, 42, this.canvas.height - 42);
                var laneEndX = x + (i - 2) * 18;
                var laneEndY = y + (i - 2) * 12;
                ctx.strokeStyle = "rgba(125, 211, 252, " + (0.25 + alpha * 0.45) + ")";
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(edgeX, laneY);
                ctx.quadraticCurveTo((edgeX + laneEndX) / 2, laneY + Math.sin(age / 120 + i) * 22, laneEndX, laneEndY);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.fillStyle = "rgba(167, 243, 208, " + (0.45 + alpha * 0.35) + ")";
                ctx.beginPath();
                ctx.moveTo(edgeX + arrowDir * (18 + progress * 18), laneY);
                ctx.lineTo(edgeX + arrowDir * 4, laneY - 11);
                ctx.lineTo(edgeX + arrowDir * 4, laneY + 11);
                ctx.closePath();
                ctx.fill();
                ctx.setLineDash([14, 9]);
            }
            ctx.setLineDash([]);
        }
        if (event.skill === "surge" || event.type === "boss_phase") {
            var rad = rotate * Math.PI / 180;
            var endX = x + Math.cos(rad) * 260;
            var endY = y + Math.sin(rad) * 260;
            ctx.setLineDash([18, 10]);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(endX, endY);
            ctx.lineTo(endX - Math.cos(rad - 0.45) * 28, endY - Math.sin(rad - 0.45) * 28);
            ctx.lineTo(endX - Math.cos(rad + 0.45) * 28, endY - Math.sin(rad + 0.45) * 28);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    };

    RoomClient.prototype.drawCoinBurst = function (event, age, alpha) {
        if (!event || (event.type !== "hit" && event.type !== "boss_kill" && event.type !== "boss_mvp" && event.type !== "boss_drop" && event.type !== "rogue_elite_kill")) {
            return;
        }
        var value = getEventValue(event);
        if (value <= 0) {
            return;
        }
        var count = event.type === "boss_kill" ? 22 : clamp(Math.floor(value / 45) + 5, 5, 14);
        var progress = clamp(age / (event.type === "boss_kill" ? 2100 : 1400), 0, 1);
        var spread = event.type === "boss_kill" ? 132 : 72;
        var ctx = this.ctx;
        var base = 0;
        var id = String(event.id || "");
        var effectColor = getEventSkinColor(event, "#facc15");
        for (var s = 0; s < id.length; s += 1) {
            base += id.charCodeAt(s);
        }
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (var i = 0; i < count; i += 1) {
            var angle = (Math.PI * 2 * i / count) + (base % 17) * 0.07;
            var wave = Math.sin(progress * Math.PI);
            var distance = 12 + spread * progress * (0.55 + (i % 4) * 0.12);
            var x = event.x + Math.cos(angle) * distance;
            var y = event.y + Math.sin(angle) * distance - wave * 34;
            var r = (event.type === "boss_kill" ? 5.5 : 3.5) * (1 - progress * 0.45);
            ctx.globalAlpha = alpha * (0.45 + wave * 0.55);
            ctx.fillStyle = i % 3 === 0 ? "#fff7ad" : effectColor;
            ctx.shadowColor = effectColor;
            ctx.shadowBlur = event.type === "boss_kill" ? 16 : 8;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(120, 53, 15, .7)";
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        ctx.restore();
    };

    RoomClient.prototype.addWebBurst = function (x, y, level, color) {
        level = clamp(Number(level) || 1, 1, 7);
        var size = WEB_SIZE[level] || WEB_SIZE[1];
        this.activeWebs.push({
            x: Number(x) || 0,
            y: Number(y) || 0,
            level: level,
            size: size,
            color: color || "#38bdf8",
            startedAt: performance.now(),
            duration: 460
        });
        if (this.activeWebs.length > 40) {
            this.activeWebs.shift();
        }
    };

    RoomClient.prototype.drawActiveWebs = function (now) {
        var ctx = this.ctx;
        var image = this.images.web;
        if (!this.activeWebs || !this.activeWebs.length) {
            return;
        }
        for (var i = this.activeWebs.length - 1; i >= 0; i -= 1) {
            var web = this.activeWebs[i];
            var age = now - web.startedAt;
            if (age >= web.duration) {
                this.activeWebs.splice(i, 1);
                continue;
            }
            var p = age / web.duration;
            var scale = p < 0.25 ? (Math.sin(p / 0.25 * Math.PI * 0.5) * 1.15) : (1.15 - (p - 0.25) / 0.75 * 0.15);
            var alpha = p < 0.6 ? 1 : Math.max(0, (1 - p) / 0.4);
            ctx.save();
            ctx.translate(web.x, web.y);
            ctx.scale(scale, scale);
            ctx.globalAlpha = alpha * 0.95;
            if (image && web.size) {
                ctx.drawImage(
                    image,
                    web.size.x,
                    web.size.y,
                    web.size.w,
                    web.size.h,
                    -web.size.w / 2,
                    -web.size.h / 2,
                    web.size.w,
                    web.size.h
                );
            }
            ctx.globalCompositeOperation = "lighter";
            ctx.strokeStyle = web.color;
            ctx.lineWidth = Math.max(1, 4 * (1 - p));
            ctx.shadowColor = web.color;
            ctx.shadowBlur = 16 * (1 - p);
            ctx.beginPath();
            ctx.arc(0, 0, (web.size.w / 2) * (0.8 + p * 0.45), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    };

    RoomClient.prototype.addCoinFlightBurst = function (event) {
        if (!event) {
            return;
        }
        var value = getEventValue(event);
        if (value <= 0) {
            return;
        }
        var own = event.playerId === this.playerId;
        var player = this.findPlayer(event.playerId);
        var targetX = player ? player.x : (this.canvas.width / 2);
        var targetY = player ? player.y : (this.canvas.height - 25);
        var startX = Number(event.x) || (this.canvas.width / 2);
        var startY = Number(event.y) || (this.canvas.height / 2);
        var isBoss = event.type === "boss_kill";
        var isElite = event.type === "rogue_elite_kill";
        var coinImageKey = (value >= 50 || isBoss || isElite) ? "coinAni2" : "coinAni1";
        var count = isBoss ? 26 : (isElite ? 16 : clamp(Math.floor(value / 35) + 3, 4, 12));
        var now = performance.now();

        for (var i = 0; i < count; i += 1) {
            var angle = Math.random() * Math.PI * 2;
            var dist = (isBoss ? 40 : 20) + Math.random() * (isBoss ? 110 : 60);
            var burstX = startX + Math.cos(angle) * dist;
            var burstY = startY + Math.sin(angle) * dist - 8;
            var midX = (burstX + targetX) / 2 + (Math.random() - 0.5) * 160;
            var midY = Math.min(burstY, targetY) - 40 - Math.random() * 90;

            this.activeCoins.push({
                startX: startX,
                startY: startY,
                burstX: burstX,
                burstY: burstY,
                ctrlX: midX,
                ctrlY: midY,
                targetX: targetX,
                targetY: targetY,
                coinImageKey: coinImageKey,
                startedAt: now + i * 20,
                duration: 720 + Math.random() * 160,
                frameOffset: Math.floor(Math.random() * 10),
                isOwn: own
            });
        }
        if (this.activeCoins.length > 150) {
            this.activeCoins.splice(0, this.activeCoins.length - 150);
        }
    };

    RoomClient.prototype.drawActiveCoins = function (now) {
        var ctx = this.ctx;
        if (!this.activeCoins || !this.activeCoins.length) {
            return;
        }
        for (var i = this.activeCoins.length - 1; i >= 0; i -= 1) {
            var coin = this.activeCoins[i];
            if (now < coin.startedAt) {
                continue;
            }
            var age = now - coin.startedAt;
            if (age >= coin.duration) {
                this.activeCoins.splice(i, 1);
                continue;
            }
            var p = age / coin.duration;
            var curX = 0;
            var curY = 0;
            var scale = 0.9;
            var alpha = 1;

            if (p < 0.26) {
                var burstP = p / 0.26;
                var ease = Math.sin(burstP * Math.PI * 0.5);
                curX = coin.startX + (coin.burstX - coin.startX) * ease;
                curY = coin.startY + (coin.burstY - coin.startY) * ease;
                scale = 0.5 + 0.55 * ease;
            } else {
                var flyP = (p - 0.26) / 0.74;
                var t = flyP * flyP;
                var oneMinusT = 1 - t;
                curX = oneMinusT * oneMinusT * coin.burstX + 2 * oneMinusT * t * coin.ctrlX + t * t * coin.targetX;
                curY = oneMinusT * oneMinusT * coin.burstY + 2 * oneMinusT * t * coin.ctrlY + t * t * coin.targetY;
                scale = 1.05 - 0.35 * flyP;
                if (flyP > 0.85) {
                    alpha = Math.max(0, (1 - flyP) / 0.15);
                }
            }

            var image = this.images[coin.coinImageKey];
            ctx.save();
            ctx.translate(curX, curY);
            ctx.scale(scale, scale);
            ctx.globalAlpha = alpha;
            if (image) {
                var frame = Math.floor((now / 65 + coin.frameOffset) % 10);
                var frameH = 60;
                var frameW = 60;
                ctx.drawImage(
                    image,
                    0,
                    frame * frameH,
                    frameW,
                    frameH,
                    -frameW / 2,
                    -frameH / 2,
                    frameW,
                    frameH
                );
            } else {
                ctx.fillStyle = "#facc15";
                ctx.beginPath();
                ctx.arc(0, 0, 12, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    };

    RoomClient.prototype.addSpringPopup = function (event) {
        if (!event) {
            return;
        }
        var text = "";
        var isCrit = false;
        var color = "#fde68a";
        var own = event.playerId === this.playerId;
        if (event.type === "boss_hit") {
            text = (event.playerName || "玩家") + " -" + event.damage;
            color = "#fed7aa";
        } else if (event.type === "boss_mvp") {
            text = "MVP +" + event.reward;
            color = "#f3e8ff";
            isCrit = true;
        } else if (event.type === "boss_drop") {
            text = (event.dropName || "稀有掉落") + " +" + event.reward;
            color = "#dcfce7";
            isCrit = true;
        } else if (event.type === "boss_kill") {
            text = "BOSS击杀 +" + (event.reward || 0);
            color = "#facc15";
            isCrit = true;
        } else if (event.type === "rogue_elite_kill") {
            text = "强化宝箱 +" + (event.reward || 0);
            color = "#facc15";
            isCrit = true;
        } else if (event.type === "rogue_elite_hit") {
            text = "宝箱 -" + (event.damage || 0);
            color = "#bae6fd";
        } else {
            var val = getEventValue(event);
            if (val > 0) {
                text = (own ? "+" : (event.playerName || "玩家") + " +") + val;
                if (val >= 100) {
                    isCrit = true;
                }
            }
        }
        if (!text) {
            return;
        }
        this.activePopups.push({
            x: Number(event.x) || (this.canvas.width / 2),
            y: Number(event.y) || (this.canvas.height / 2),
            text: text,
            color: color,
            isCrit: isCrit,
            startedAt: performance.now(),
            duration: isCrit ? 1200 : 900
        });
        if (this.activePopups.length > 30) {
            this.activePopups.shift();
        }
    };

    RoomClient.prototype.drawActivePopups = function (now) {
        var ctx = this.ctx;
        if (!this.activePopups || !this.activePopups.length) {
            return;
        }
        for (var i = this.activePopups.length - 1; i >= 0; i -= 1) {
            var popup = this.activePopups[i];
            var age = now - popup.startedAt;
            if (age >= popup.duration) {
                this.activePopups.splice(i, 1);
                continue;
            }
            var p = age / popup.duration;
            var scale = 1.0;
            if (p < 0.22) {
                var enterP = p / 0.22;
                scale = 0.3 + Math.sin(enterP * Math.PI * 0.5) * (popup.isCrit ? 1.05 : 0.85);
            } else if (p < 0.42) {
                var bounceP = (p - 0.22) / 0.2;
                scale = (popup.isCrit ? 1.35 : 1.15) - bounceP * (popup.isCrit ? 0.25 : 0.15);
            } else {
                scale = popup.isCrit ? 1.1 : 1.0;
            }
            var alpha = p < 0.7 ? 1.0 : Math.max(0, (1 - p) / 0.3);
            var offsetY = 28 + p * 38;

            ctx.save();
            ctx.translate(popup.x, popup.y - offsetY);
            ctx.scale(scale, scale);
            ctx.globalAlpha = alpha;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.font = popup.isCrit ? "900 24px Arial, 'Microsoft YaHei', sans-serif" : "bold 19px Arial, 'Microsoft YaHei', sans-serif";
            ctx.strokeStyle = "rgba(2, 6, 23, 0.85)";
            ctx.lineWidth = popup.isCrit ? 5 : 4;
            ctx.strokeText(popup.text, 0, 0);
            if (popup.isCrit) {
                ctx.shadowColor = popup.color;
                ctx.shadowBlur = 18;
            }
            ctx.fillStyle = popup.color;
            ctx.fillText(popup.text, 0, 0);
            ctx.restore();
        }
    };

    RoomClient.prototype.addWaterRipple = function (x, y) {
        this.waterRipples.push({
            x: Number(x) || (this.canvas.width / 2),
            y: Number(y) || (this.canvas.height / 2),
            startedAt: performance.now(),
            duration: 620
        });
        if (this.waterRipples.length > 20) {
            this.waterRipples.shift();
        }
    };

    RoomClient.prototype.drawWaterRipples = function (now) {
        var ctx = this.ctx;
        if (!this.waterRipples || !this.waterRipples.length) {
            return;
        }
        for (var i = this.waterRipples.length - 1; i >= 0; i -= 1) {
            var rip = this.waterRipples[i];
            var age = now - rip.startedAt;
            if (age >= rip.duration) {
                this.waterRipples.splice(i, 1);
                continue;
            }
            var p = age / rip.duration;
            var radius = 8 + p * 68;
            var alpha = Math.max(0, (1 - p) * 0.45);
            ctx.save();
            ctx.strokeStyle = "rgba(186, 230, 253, " + alpha.toFixed(3) + ")";
            ctx.lineWidth = Math.max(1, 2.5 * (1 - p));
            ctx.beginPath();
            ctx.arc(rip.x, rip.y, radius, 0, Math.PI * 2);
            ctx.stroke();
            if (p > 0.15) {
                var innerP = (p - 0.15) / 0.85;
                ctx.strokeStyle = "rgba(125, 211, 252, " + ((1 - innerP) * 0.28).toFixed(3) + ")";
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.arc(rip.x, rip.y, radius * 0.62, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
        }
    };

    RoomClient.prototype.triggerFeverMode = function () {
        var now = performance.now();
        this.feverActiveUntil = now + 9000;
        this.feverEnergy = 0;
        this.addTrauma(0.55);
        this.triggerFlash("250,204,21", 0.25, 400);
        this.showBanner("🔥 狂暴时刻 FEVER TIME 🔥", "combo", 2200);
        if (this.sound) {
            this.sound.tone({ frequency: 620, endFrequency: 980, duration: 0.28, volume: 0.22, type: "sawtooth" });
        }
    };

    RoomClient.prototype.drawFeverVignette = function (now) {
        if (!this.feverActiveUntil || now >= this.feverActiveUntil) {
            return;
        }
        var remain = this.feverActiveUntil - now;
        var fade = remain < 1200 ? remain / 1200 : 1;
        var pulse = (Math.sin(now * 0.008) + 1) / 2;
        var ctx = this.ctx;
        var w = this.canvas.width;
        var h = this.canvas.height;

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        var grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.min(w, h) * 0.72);
        grad.addColorStop(0, "rgba(250, 204, 21, 0)");
        grad.addColorStop(0.7, "rgba(245, 158, 11, " + (0.15 * fade + 0.08 * pulse).toFixed(3) + ")");
        grad.addColorStop(1, "rgba(239, 68, 68, " + (0.35 * fade + 0.15 * pulse).toFixed(3) + ")");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = "rgba(250, 204, 21, " + (0.6 * fade).toFixed(3) + ")";
        ctx.lineWidth = 4 + pulse * 3;
        ctx.shadowColor = "#facc15";
        ctx.shadowBlur = 20;
        ctx.strokeRect(6, 6, w - 12, h - 12);

        ctx.font = "900 18px Arial, 'Microsoft YaHei', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "#facc15";
        ctx.shadowBlur = 14;
        ctx.fillText("⚡ 黄金狂暴时刻 " + Math.ceil(remain / 1000) + "s ⚡", w / 2, 42);

        ctx.restore();
    };

    RoomClient.prototype.drawSkinAura = function (player, skin, accentColor, glowColor, now) {
        if (player.online === false) {
            return;
        }
        var ctx = this.ctx;
        var effect = skin.entranceEffect || "halo";
        var x = player.x;
        var y = player.y;
        var pulse = (Math.sin(now / 420 + player.seatIndex) + 1) / 2;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.translate(x, y);
        ctx.strokeStyle = colorWithAlpha(accentColor, player.isYou ? 0.75 : 0.48);
        ctx.fillStyle = colorWithAlpha(glowColor, player.isYou ? 0.18 : 0.11);
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = player.isYou ? 24 : 14;

        if (!player.isYou) {
            ctx.globalAlpha = 0.42;
            ctx.lineWidth = 2;
            ctx.shadowBlur = 6;
            ctx.beginPath();
            ctx.ellipse(0, 0, 38 + pulse * 3, 28 + pulse * 2, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            return;
        }

        if (effect === "pulse") {
            for (var p = 0; p < 3; p += 1) {
                var radius = 30 + ((now / 16 + p * 24) % 72);
                ctx.globalAlpha = Math.max(0, 0.6 - radius / 126);
                ctx.lineWidth = 2 + p;
                ctx.beginPath();
                ctx.arc(0, 0, radius, 0, Math.PI * 2);
                ctx.stroke();
            }
        } else if (effect === "bloom") {
            for (var b = 0; b < 8; b += 1) {
                var angle = b * Math.PI / 4 + now / 1800;
                var px = Math.cos(angle) * (42 + pulse * 5);
                var py = Math.sin(angle) * (28 + pulse * 4);
                ctx.beginPath();
                ctx.ellipse(px, py, 12, 5, angle, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 0.7;
            ctx.beginPath();
            ctx.arc(0, 0, 42 + pulse * 6, 0, Math.PI * 2);
            ctx.stroke();
        } else if (effect === "coins") {
            for (var c = 0; c < 10; c += 1) {
                var coinAngle = c * Math.PI * 2 / 10 + now / 850;
                var coinX = Math.cos(coinAngle) * 46;
                var coinY = Math.sin(coinAngle) * 34;
                ctx.globalAlpha = 0.42 + (c % 3) * 0.13;
                ctx.beginPath();
                ctx.arc(coinX, coinY, 3.5 + pulse, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (effect === "star") {
            ctx.rotate(now / 1800);
            for (var s = 0; s < 12; s += 1) {
                ctx.rotate(Math.PI / 6);
                ctx.globalAlpha = 0.28 + pulse * 0.22;
                ctx.lineWidth = s % 3 === 0 ? 3 : 1.5;
                ctx.beginPath();
                ctx.moveTo(28, 0);
                ctx.lineTo(58 + pulse * 8, 0);
                ctx.stroke();
            }
        } else if (effect === "royal") {
            ctx.globalAlpha = 0.72;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, 44 + pulse * 5, Math.PI * 0.1, Math.PI * 0.9);
            ctx.stroke();
            ctx.globalAlpha = 0.5;
            for (var r = -2; r <= 2; r += 1) {
                ctx.beginPath();
                ctx.moveTo(r * 13, -48);
                ctx.lineTo(r * 20, -64 - pulse * 10);
                ctx.stroke();
            }
        } else {
            ctx.globalAlpha = 0.58;
            ctx.lineWidth = player.isYou ? 5 : 3;
            ctx.beginPath();
            ctx.arc(0, 0, 38 + pulse * 5, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
    };

    RoomClient.prototype.drawPlayers = function () {
        var ctx = this.ctx;
        var players = this.state.players || [];
        var frameNow = this.currentFrameNow || performance.now();
        var wallNow = this.currentFrameWallNow || Date.now();
        var serverNow = this.currentServerNow || (this.state.serverTime || wallNow);
        for (var i = 0; i < players.length; i += 1) {
            var player = players[i];
            if (player.isSpectator) {
                continue;
            }
            var level = clamp(player.cannonLevel || 1, 1, 7);
            var size = CANNON_SIZE[level];
            var skin = player.skin || {};
            var skinImage = skin.assetPrefix ? this.images[skin.assetPrefix + level] : null;
            var image = skinImage || this.images["cannon" + level];
            var frameCount = skinImage ? clamp(Math.round(Number(skin.assetFrames) || 5), 1, 10) : 5;
            var frame = player.recoilUntil > serverNow ? Math.floor(wallNow / 45) % frameCount : 0;
            var accentColor = skin.accentColor || player.color || "#38bdf8";
            var glowColor = skin.glowColor || accentColor;
            this.drawSkinAura(player, skin, accentColor, glowColor, frameNow);
            ctx.save();
            ctx.fillStyle = player.color;
            ctx.globalAlpha = player.online === false ? 0.28 : (player.isYou ? 0.92 : 0.72);
            ctx.beginPath();
            ctx.arc(player.x, player.y, player.isYou ? 35 : 30, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = player.online === false ? 0.34 : (player.isYou ? 0.82 : 0.58);
            ctx.strokeStyle = accentColor;
            ctx.lineWidth = player.isYou ? 5 : 4;
            ctx.shadowColor = glowColor;
            ctx.shadowBlur = player.isYou ? 18 : 12;
            ctx.beginPath();
            ctx.arc(player.x, player.y, player.isYou ? 39 : 34, 0, Math.PI * 2);
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.globalAlpha = 1;
            if (image && size) {
                var isRecoil = player.recoilUntil > serverNow;
                var recoilProgress = isRecoil ? clamp((player.recoilUntil - serverNow) / 140, 0, 1) : 0;
                var recoilDist = Math.sin(recoilProgress * Math.PI) * (8 + level * 1.5);
                ctx.translate(player.x, player.y);
                ctx.rotate(player.rotate * Math.PI / 180);
                ctx.drawImage(image, 0, frame * size.h, size.w, size.h, -size.w / 2, -size.h / 2 + recoilDist, size.w, size.h);
                if (isRecoil && recoilProgress > 0.55) {
                    ctx.save();
                    ctx.globalCompositeOperation = "lighter";
                    ctx.fillStyle = "#ffffff";
                    ctx.shadowColor = accentColor;
                    ctx.shadowBlur = 24;
                    ctx.beginPath();
                    ctx.arc(0, -size.h / 2 + recoilDist - 4, 10 + level * 1.5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = accentColor;
                    ctx.beginPath();
                    ctx.moveTo(0, -size.h / 2 + recoilDist - 24 - level * 2);
                    ctx.lineTo(-7, -size.h / 2 + recoilDist - 4);
                    ctx.lineTo(7, -size.h / 2 + recoilDist - 4);
                    ctx.closePath();
                    ctx.fill();
                    ctx.restore();
                }
                if (!skinImage && skin.id && skin.id !== "classic") {
                    ctx.globalAlpha = 0.82;
                    ctx.strokeStyle = accentColor;
                    ctx.lineWidth = 4;
                    ctx.shadowColor = glowColor;
                    ctx.shadowBlur = 10;
                    ctx.beginPath();
                    ctx.moveTo(0, -size.h / 2 + 6);
                    ctx.lineTo(0, -6);
                    ctx.stroke();
                    ctx.fillStyle = accentColor;
                    ctx.beginPath();
                    ctx.arc(0, -size.h / 2 + 10, 5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.restore();

            ctx.save();
            ctx.globalAlpha = player.online === false ? 0.72 : 1;
            ctx.font = "bold 14px Arial, Microsoft YaHei, sans-serif";
            ctx.textAlign = "center";
            ctx.strokeStyle = "rgba(0,0,0,.75)";
            ctx.lineWidth = 4;
            var nameText = player.name + (player.isBot ? "（AI）" : "") + (player.isYou ? "（我）" : "") + (player.online === false ? "（离线）" : "");
            ctx.strokeText(nameText, player.labelX, player.labelY);
            ctx.fillStyle = accentColor;
            ctx.fillText(nameText, player.labelX, player.labelY);
            ctx.font = "12px Arial, Microsoft YaHei, sans-serif";
            var statText = player.online === false
                ? ("座位保留 " + formatTime(player.reconnectRemainingMs))
                : (player.score + "分 / " + player.coins + "币");
            ctx.strokeText(statText, player.labelX, player.labelY + 17);
            ctx.fillStyle = "#f8fafc";
            ctx.fillText(statText, player.labelX, player.labelY + 17);
            ctx.restore();
        }
    };

    RoomClient.prototype.drawStatusOverlay = function () {
        var ctx = this.ctx;
        ctx.save();
        ctx.fillStyle = "rgba(0, 0, 0, .55)";
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.fillStyle = "#f8fafc";
        ctx.font = "bold 26px Arial, Microsoft YaHei, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(this.statusText, this.canvas.width / 2, this.canvas.height / 2);
        ctx.restore();
    };

    RoomClient.prototype.toTextState = function () {
        var me = this.getMe();
        return {
            coordinate: "origin top-left, x right, y down",
            mode: "shared-room",
            roomId: this.roomId,
            connected: this.connected,
            transport: this.transport,
            accountDrawerOpen: this.accountDrawerOpen,
            playerId: this.playerId,
            account: this.account,
            tasks: this.tasks,
            taskHint: this.taskHint,
            player: me,
            rogue: me && me.rogue ? me.rogue : null,
            rogueChoice: me && me.rogue ? me.rogue.pendingChoice : null,
            players: this.state ? this.state.players : [],
            bots: this.state ? this.state.players.filter(function (player) {
                return !!player.isBot;
            }).map(function (player) {
                return {
                    id: player.id,
                    name: player.name,
                    seatIndex: player.seatIndex,
                    cannonLevel: player.cannonLevel,
                    shots: player.shots,
                    spent: player.spent
                };
            }) : [],
            room: this.state ? this.state.room : null,
            rogueEvent: this.state ? this.state.rogueEvent : null,
            bossEvent: this.state ? this.state.bossEvent : null,
            eventPacing: this.getEventPacingState(),
            timedTide: this.state ? this.state.timedTide : null,
            tideEvents: this.state ? (this.state.recentEvents || []).filter(function (event) {
                return event.type === "timed_tide_warning" || event.type === "timed_fish_tide" || event.type === "boss_fish_tide";
            }).slice(-4).map(function (event) {
                return {
                    type: event.type,
                    sourceEdge: event.sourceEdge || event.tideDirection || null,
                    count: event.count || 0,
                    message: event.message || ""
                };
            }) : [],
            leaderboard: this.leaderboard,
            matches: this.matches,
            skins: this.skins,
            maxPlayers: this.state ? this.state.maxPlayers : 0,
            maxSpectators: this.state ? this.state.maxSpectators : 0,
            occupancy: this.state ? this.state.occupancy : null,
            seatLayout: this.state ? this.state.seatLayout : [],
            combo: {
                count: this.combo.count,
                active: this.combo.count >= 3 && performance.now() <= this.combo.pulseUntil
            },
            bossKillSummary: this.bossKillSummary ? {
                bossName: this.bossKillSummary.bossName,
                killerName: this.bossKillSummary.killerName,
                reward: this.bossKillSummary.reward,
                mvp: this.bossKillSummary.mvp,
                drop: this.bossKillSummary.drop
            } : null,
            dropFlights: this.dropFlights.map(function (flight) {
                return {
                    playerId: flight.playerId,
                    dropName: flight.dropName,
                    reward: flight.reward
                };
            }),
            skinCeremony: this.skinCeremony ? {
                title: this.skinCeremony.title,
                skinId: this.skinCeremony.skin.id,
                skinName: this.skinCeremony.skin.name
            } : null,
            rewardFeed: this.rewardFeed.map(function (item) {
                return { text: item.text, kind: item.kind, feedStyle: item.feedStyle };
            }),
            audio: {
                bgmTrack: this.music ? this.music.getTrack() : null,
                bgmVolume: this.music ? this.music.getVolume() : null,
                sfxVolume: this.sound ? this.sound.getVolume() : null
            },
            perf: {
                targetFps: Math.round(1000 / this.renderFrameMs),
                fps: this.perfMetrics ? this.perfMetrics.fps : 0,
                averageRenderMs: this.perfMetrics ? this.perfMetrics.averageRenderMs : 0,
                p95RenderMs: this.perfMetrics ? this.perfMetrics.p95RenderMs : 0,
                maxRenderMs: this.perfMetrics ? this.perfMetrics.maxRenderMs : 0,
                samples: this.perfMetrics ? this.perfMetrics.sampleCount : 0
            },
            fishCount: this.state ? this.state.fish.length : 0,
            fishTypes: this.state ? this.state.fish.map(function (fish) { return fish.type; }).slice(0, 24) : [],
            bosses: this.state ? this.state.fish.filter(function (fish) {
                return fish.rarity === "boss";
            }).map(function (fish) {
                return {
                    id: fish.id,
                    type: fish.type,
                    bossName: fish.bossName,
                    hp: fish.hp,
                    maxHp: fish.maxHp,
                    phase: fish.phase,
                    phaseEffectUntil: fish.phaseEffectUntil,
                    x: fish.x,
                    y: fish.y,
                    activeSkill: fish.activeSkill,
                    surgeUntil: fish.surgeUntil,
                    nextSkillAt: fish.nextSkillAt,
                    damageRanking: fish.damageRanking || []
                };
            }) : [],
            eliteTargets: this.state ? this.state.fish.filter(function (fish) {
                return fish.rarity === "rogue_elite" || fish.rarity === "rogue_chest";
            }).map(function (fish) {
                return {
                    id: fish.id,
                    type: fish.type,
                    rarity: fish.rarity,
                    eventName: fish.eventName || null,
                    eliteName: fish.eliteName || null,
                    hp: fish.hp,
                    maxHp: fish.maxHp,
                    x: fish.x,
                    y: fish.y,
                    eventExpiresAt: fish.eventExpiresAt || 0
                };
            }) : [],
            bulletCount: this.state ? this.state.bullets.length : 0,
            bullets: this.state ? this.state.bullets.map(function (bullet) {
                return {
                    id: bullet.id,
                    ownerId: bullet.ownerId,
                    ownerName: bullet.ownerName,
                    ownerColor: bullet.ownerColor,
                    ownerSkinId: bullet.ownerSkinId,
                    killEffectColor: bullet.killEffectColor,
                    feedStyle: bullet.feedStyle,
                    type: bullet.type,
                    x: bullet.x,
                    y: bullet.y
                };
            }) : [],
            recentEvents: this.state && this.state.recentEvents ? this.state.recentEvents.slice(-40) : [],
            status: this.statusText
        };
    };

    window.RoomClient = RoomClient;
})();
