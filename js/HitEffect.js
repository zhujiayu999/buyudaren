(function () {
    var HitEffect = window.HitEffect = Actor.extend({
        init: function (x, y, score, type) {
            this.x = x;
            this.y = y;
            this.score = score;
            this.type = type;
            this.age = 0;
            this.life = 24;
            this.particles = [];
            var amount = Math.min(18, 7 + type * 2);
            for (var i = 0; i < amount; i++) {
                var angle = Math.PI * 2 * (i / amount) + Math.random() * 0.35;
                var speed = 1.8 + Math.random() * (2.2 + type * 0.35);
                this.particles.push({
                    x: 0,
                    y: 0,
                    dx: Math.cos(angle) * speed,
                    dy: Math.sin(angle) * speed,
                    r: 2 + Math.random() * 3,
                    hue: 38 + Math.random() * 38
                });
            }
            this._super();
        },
        render: function () {
            var progress = this.age / this.life;
            var alpha = Math.max(0, 1 - progress);
            g.ctx.save();
            g.ctx.translate(this.x, this.y);
            g.ctx.globalAlpha = alpha;
            g.ctx.lineWidth = 3;
            g.ctx.strokeStyle = "rgba(255,244,130," + alpha + ")";
            g.ctx.beginPath();
            g.ctx.arc(0, 0, 18 + progress * 70, 0, Math.PI * 2);
            g.ctx.stroke();

            g.ctx.globalCompositeOperation = "lighter";
            for (var i = 0; i < this.particles.length; i++) {
                var p = this.particles[i];
                g.ctx.fillStyle = "hsla(" + p.hue + ", 100%, 62%, " + alpha + ")";
                g.ctx.beginPath();
                g.ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                g.ctx.fill();
            }
            g.ctx.globalCompositeOperation = "source-over";
            g.ctx.font = "bold 22px Arial";
            g.ctx.textAlign = "center";
            g.ctx.lineWidth = 4;
            g.ctx.strokeStyle = "rgba(78,35,0," + alpha + ")";
            g.ctx.strokeText("+" + this.score, 0, -26 - progress * 28);
            g.ctx.fillStyle = "rgba(255,242,102," + alpha + ")";
            g.ctx.fillText("+" + this.score, 0, -26 - progress * 28);
            g.ctx.restore();
        },
        update: function () {
            this.age++;
            for (var i = 0; i < this.particles.length; i++) {
                var p = this.particles[i];
                p.x += p.dx;
                p.y += p.dy;
                p.dy += 0.04;
                p.r *= 0.96;
            }
            if (this.age > this.life) {
                g.actors = _.without(g.actors, this);
            }
        }
    });
})();
