(function () {
    var SOURCES = {
        shoot: "music/bullet.ogg",
        hit: "music/coin.ogg",
        coin: "music/coin.ogg",
        cannon: "music/connon.mp3"
    };
    var VOLUME_KEY = "fishjoy_sfx_volume";

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function readVolume() {
        var stored = Number(localStorage.getItem(VOLUME_KEY));
        return Number.isFinite(stored) ? clamp(stored, 0, 1) : 0.82;
    }

    var SoundManager = window.SoundManager = function () {
        this.pool = {};
        this.volume = readVolume();
        this.context = null;
    };

    SoundManager.prototype.setVolume = function (value) {
        this.volume = clamp(Number(value), 0, 1);
        localStorage.setItem(VOLUME_KEY, String(this.volume));
    };

    SoundManager.prototype.getVolume = function () {
        return this.volume;
    };

    SoundManager.prototype.play = function (name, volume, options) {
        var src = SOURCES[name];
        if (!src) {
            return;
        }
        options = options || {};
        if (!this.pool[name]) {
            this.pool[name] = [];
        }
        var pool = this.pool[name];
        var audio = null;
        for (var i = 0; i < pool.length; i++) {
            if (pool[i].paused || pool[i].ended) {
                audio = pool[i];
                break;
            }
        }
        if (!audio) {
            audio = new Audio(src);
            pool.push(audio);
        }
        audio.pause();
        audio.currentTime = 0;
        audio.playbackRate = options.rate || 1;
        audio.volume = clamp((typeof volume === "number" ? volume : 0.8) * this.volume, 0, 1);
        audio.play().catch(function () {});
    };

    SoundManager.prototype.tone = function (options) {
        options = options || {};
        var AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass || this.volume <= 0) {
            return;
        }
        if (!this.context) {
            this.context = new AudioContextClass();
        }
        if (this.context.state === "suspended") {
            this.context.resume().catch(function () {});
        }
        var now = this.context.currentTime;
        var duration = clamp(Number(options.duration) || 0.16, 0.04, 1.2);
        var oscillator = this.context.createOscillator();
        var gain = this.context.createGain();
        oscillator.type = options.type || "triangle";
        oscillator.frequency.setValueAtTime(Number(options.frequency) || 220, now);
        if (options.endFrequency) {
            oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, Number(options.endFrequency)), now + duration);
        }
        gain.gain.setValueAtTime(clamp(Number(options.volume) || 0.18, 0, 1) * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        oscillator.connect(gain);
        gain.connect(this.context.destination);
        oscillator.start(now);
        oscillator.stop(now + duration + 0.02);
    };
})();
