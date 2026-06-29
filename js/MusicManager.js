(function () {
    var TRACKS = {
        classic: { name: "经典原版", src: "music/bg.ogg" },
        reef: { name: "珊瑚慢游", src: "music/reef_loop.wav" },
        arcade: { name: "街机追击", src: "music/arcade_loop.wav" }
    };
    var TRACK_KEY = "fishjoy_bgm_track";
    var VOLUME_KEY = "fishjoy_bgm_volume";

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function getStoredTrack() {
        var key = localStorage.getItem(TRACK_KEY) || "classic";
        return TRACKS[key] ? key : "classic";
    }

    function getStoredVolume() {
        var stored = Number(localStorage.getItem(VOLUME_KEY));
        return Number.isFinite(stored) ? clamp(stored, 0, 1) : 0.45;
    }

    var MusicManager = window.MusicManager = function (game) {
        this.game = game;
        this.audio = new Audio();
        this.audio.loop = true;
        this.baseVolume = getStoredVolume();
        this.duckMultiplier = 1;
        this.audio.volume = this.baseVolume;
        this.currentTrack = null;
        this.duckTimer = null;
    };

    MusicManager.tracks = TRACKS;

    MusicManager.prototype.getTrack = function () {
        var key = (this.game && this.game.config && this.game.config.bgmTrack) || getStoredTrack();
        return TRACKS[key] ? key : "classic";
    };

    MusicManager.prototype.applyVolume = function () {
        this.audio.volume = clamp(this.baseVolume * this.duckMultiplier, 0, 1);
    };

    MusicManager.prototype.play = function () {
        var key = this.getTrack();
        var track = TRACKS[key];
        if (!track) {
            return;
        }
        if (this.currentTrack !== key) {
            this.audio.pause();
            this.audio.src = track.src;
            this.currentTrack = key;
        }
        this.applyVolume();
        this.audio.play().catch(function () {});
    };

    MusicManager.prototype.pause = function () {
        this.audio.pause();
    };

    MusicManager.prototype.switchTo = function (key) {
        if (!TRACKS[key]) {
            return;
        }
        localStorage.setItem(TRACK_KEY, key);
        if (window.GameConfig) {
            var config = window.GameConfig.get();
            config.bgmTrack = key;
            config = window.GameConfig.save(config);
            if (this.game) {
                this.game.config = config;
            }
        } else if (this.game) {
            this.game.config = this.game.config || {};
            this.game.config.bgmTrack = key;
        }
        this.currentTrack = null;
        if (!this.game || this.game.senceNumber === 1) {
            this.play();
        }
    };

    MusicManager.prototype.setVolume = function (value) {
        this.baseVolume = clamp(Number(value), 0, 1);
        localStorage.setItem(VOLUME_KEY, String(this.baseVolume));
        this.applyVolume();
    };

    MusicManager.prototype.getVolume = function () {
        return this.baseVolume;
    };

    MusicManager.prototype.duck = function (multiplier, duration) {
        var self = this;
        this.duckMultiplier = clamp(Number(multiplier) || 1, 0, 1);
        this.applyVolume();
        if (this.duckTimer) {
            clearTimeout(this.duckTimer);
        }
        this.duckTimer = setTimeout(function () {
            self.duckMultiplier = 1;
            self.applyVolume();
            self.duckTimer = null;
        }, Math.max(80, Number(duration) || 800));
    };
})();
