(function () {
    var STORAGE_KEY = "fishjoy_players_v1";
    var CURRENT_KEY = "fishjoy_current_player_v1";

    function now() {
        return new Date().toISOString();
    }

    function readJson(key, fallback) {
        try {
            var text = localStorage.getItem(key);
            return text ? JSON.parse(text) : fallback;
        } catch (error) {
            return fallback;
        }
    }

    function writeJson(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function createPlayer(id, name, coins) {
        return {
            id: id,
            name: name,
            coins: coins,
            bestScore: 0,
            totalScore: 0,
            totalShots: 0,
            totalHits: 0,
            totalSpent: 0,
            totalEarned: 0,
            matches: [],
            transactions: [],
            ownedSkins: ["default"],
            equippedSkin: "default",
            createdAt: now(),
            updatedAt: now()
        };
    }

    function normalizePlayer(player, config) {
        var fallbackCoins = Math.max(0, Math.round(config && typeof config.initialCoins === "number" ? config.initialCoins : 1000));
        if (typeof player.coins === "undefined" || !isFinite(Number(player.coins))) {
            player.coins = fallbackCoins;
        } else {
            player.coins = Math.max(0, Math.round(Number(player.coins) || 0));
        }
        player.bestScore = Math.max(0, Math.round(Number(player.bestScore) || 0));
        player.totalScore = Math.max(0, Math.round(Number(player.totalScore) || 0));
        player.totalShots = Math.max(0, Math.round(Number(player.totalShots) || 0));
        player.totalHits = Math.max(0, Math.round(Number(player.totalHits) || 0));
        player.totalSpent = Math.max(0, Math.round(Number(player.totalSpent) || 0));
        player.totalEarned = Math.max(0, Math.round(Number(player.totalEarned) || 0));
        player.matches = Array.isArray(player.matches) ? player.matches : [];
        player.transactions = Array.isArray(player.transactions) ? player.transactions : [];
        player.ownedSkins = Array.isArray(player.ownedSkins) ? player.ownedSkins : ["default"];
        player.equippedSkin = player.equippedSkin || "default";
        player.createdAt = player.createdAt || now();
        player.updatedAt = player.updatedAt || player.createdAt;
        if (!player.name) {
            player.name = player.id === "guest" ? "游客" : player.id;
        }
        return player;
    }

    var PlayerStore = window.PlayerStore = function (config) {
        this.config = config || {};
        this.players = readJson(STORAGE_KEY, {});
        this.currentId = localStorage.getItem(CURRENT_KEY) || "guest";
        this.round = null;
        this.lastRound = null;
        this.ensureCurrent();
    };

    PlayerStore.prototype.initialCoins = function () {
        return Math.max(0, Math.round(this.config && typeof this.config.initialCoins === "number" ? this.config.initialCoins : 1000));
    };

    PlayerStore.prototype.ensureCurrent = function () {
        if (!this.players[this.currentId]) {
            var name = this.currentId === "guest" ? "游客" : this.currentId;
            this.players[this.currentId] = createPlayer(this.currentId, name, this.initialCoins());
            this.save();
        } else {
            normalizePlayer(this.players[this.currentId], this.config);
        }
        localStorage.setItem(CURRENT_KEY, this.currentId);
        return this.players[this.currentId];
    };

    PlayerStore.prototype.save = function () {
        writeJson(STORAGE_KEY, this.players);
    };

    PlayerStore.prototype.current = function () {
        return this.ensureCurrent();
    };

    PlayerStore.prototype.setName = function (name) {
        var player = this.current();
        player.name = String(name || "游客").slice(0, 18);
        player.updatedAt = now();
        this.save();
        return player;
    };

    PlayerStore.prototype.startRound = function () {
        this.round = {
            startedAt: now(),
            score: 0,
            shots: 0,
            hits: 0,
            spent: 0,
            earned: 0,
            net: 0
        };
        return this.round;
    };

    PlayerStore.prototype.getRound = function () {
        if (!this.round) {
            return this.startRound();
        }
        return this.round;
    };

    PlayerStore.prototype.currentRound = function () {
        return this.round;
    };

    PlayerStore.prototype.lastFinishedRound = function () {
        return this.lastRound;
    };

    PlayerStore.prototype.spend = function (amount, reason, meta) {
        amount = Math.max(0, Math.round(Number(amount) || 0));
        var player = this.current();
        if (amount <= 0) {
            return { ok: true, player: player };
        }
        if (player.coins < amount) {
            return { ok: false, player: player, message: "金币不足" };
        }
        player.coins -= amount;
        player.totalSpent += amount;
        player.totalShots += reason === "shot" ? 1 : 0;
        player.updatedAt = now();
        player.transactions.unshift({
            at: now(),
            type: "spend",
            reason: reason,
            amount: amount,
            balance: player.coins,
            meta: meta || {}
        });
        player.transactions = player.transactions.slice(0, 80);
        var round = this.getRound();
        round.spent += amount;
        round.net = round.earned - round.spent;
        if (reason === "shot") {
            round.shots += 1;
        }
        this.save();
        return { ok: true, player: player };
    };

    PlayerStore.prototype.earn = function (amount, reason, meta) {
        amount = Math.max(0, Math.round(Number(amount) || 0));
        var player = this.current();
        if (amount <= 0) {
            return { ok: true, player: player };
        }
        player.coins += amount;
        player.totalEarned += amount;
        player.totalHits += reason === "fish" ? 1 : 0;
        player.updatedAt = now();
        player.transactions.unshift({
            at: now(),
            type: "earn",
            reason: reason,
            amount: amount,
            balance: player.coins,
            meta: meta || {}
        });
        player.transactions = player.transactions.slice(0, 80);
        var round = this.getRound();
        round.earned += amount;
        round.net = round.earned - round.spent;
        if (reason === "fish") {
            round.hits += 1;
        }
        this.save();
        return { ok: true, player: player };
    };

    PlayerStore.prototype.finishRound = function (score, duration) {
        if (!this.round) {
            return this.lastRound;
        }
        var round = this.round;
        var player = this.current();
        round.score = Math.max(0, Math.round(Number(score) || 0));
        round.duration = Math.max(0, Number(duration) || 0);
        round.finishedAt = now();
        round.net = round.earned - round.spent;
        player.bestScore = Math.max(player.bestScore, round.score);
        player.totalScore += round.score;
        player.matches.unshift(round);
        player.matches = player.matches.slice(0, 30);
        player.updatedAt = now();
        this.lastRound = round;
        this.round = null;
        this.save();
        return round;
    };

    PlayerStore.prototype.getRankings = function () {
        var players = [];
        for (var id in this.players) {
            if (this.players.hasOwnProperty(id)) {
                players.push(normalizePlayer(this.players[id], this.config));
            }
        }
        players.sort(function (a, b) {
            if (b.coins !== a.coins) {
                return b.coins - a.coins;
            }
            return b.bestScore - a.bestScore;
        });
        return players;
    };

    PlayerStore.prototype.resetCurrentWallet = function () {
        var player = this.current();
        player.coins = this.initialCoins();
        player.transactions.unshift({
            at: now(),
            type: "reset",
            reason: "admin",
            amount: player.coins,
            balance: player.coins,
            meta: {}
        });
        player.updatedAt = now();
        this.save();
        return player;
    };
})();
