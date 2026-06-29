(function(){
	var Game=window.Game=Class.extend({
		init:function(id,resourseUrl){
			this.resourseUrl=resourseUrl;
			this.config=window.GameConfig ? window.GameConfig.get() : {};
			//获得画布ctx对象
			this.canvas=document.getElementById(id);
			this.ctx=this.canvas.getContext("2d");
			//图片路径对象
			this.RobjectTxt=null;
			//图片对象json
			this.Robject={};
			//帧编号
			this.f=0;
			this.actors=[];
			//游戏帧编号
			this.gt = 0;
			//鱼数组
			this.fishArr=[];
			this.senceNumber=0;
			//子弹数组
			this.arrBullet=[];
			//炮弹余量
			this.bulletCount=this.config.initialAmmo || 10;
			//炮弹信号量
			this.a = 0;
			//总分数
			this.score=0;
			//背景音乐
			this.music=new MusicManager(this);
			this.sound=new SoundManager();
			this.playerStore=new PlayerStore(this.config);
			this.economyMessage="";
			this.roundEndMessage="";
			this.shakeFrames=0;
			this.shakePower=0;
			//加载资源
			this.loadResource();
		},
		loadResource:function(){
			var self=this;
			//加载图片累加器
			var count=0;
			//设置页面初始图片加载文字
			self.ctx.font="28px 微软雅黑";
			self.ctx.textAlign="center";
			self.ctx.fillText("图片正在加载中.....",300,self.canvas.height*(1-0.618));
			//原生js Ajax请求
			var xhr = new XMLHttpRequest();
			xhr.onreadystatechange = function(){
			if(xhr.readyState == 4){
				if(xhr.status >= 200 && xhr.status < 300 || xhr.status == 304){
					//获得图片资源路径txt文件
					self.RobjectTxt=JSON.parse(xhr.responseText);
					//图片总数
					var imageAmount=_.size(self.RobjectTxt);
					//遍历图片资源路径txt文件，将图片对象设置完src属性并放入图片对象json中
					for(var k in self.RobjectTxt){
						self.Robject[k]=new Image();
						self.Robject[k].src=self.RobjectTxt[k];
						//监听图片加载事件
						self.Robject[k].onload=function(){
							count++;
							//在画布上显示图片加载进度
							self.ctx.clearRect(0, 0, 800, 600);
							self.ctx.font="24px 微软雅黑";
							self.ctx.textAlign="center";
							self.ctx.fillStyle="white";
							self.ctx.fillText("图片已经加载到"+count+"/"+imageAmount,300,self.canvas.height*(1-0.618));
							//判断是否加载完毕
							if(count==imageAmount){
								//开始游戏
								self.start();

							}
						}
					}
				}
			}
		}
		xhr.open("get",this.resourseUrl,true);
		xhr.send(null);
		},
		start:function(){
			var self=this;
			//new出场景实例 场景管理所有实例上
			this.sence=new Sence();
			this.sence.changeSense(self.senceNumber);
			window.render_game_to_text=function(){
				var player=g.playerStore ? g.playerStore.current() : null;
				var round=g.playerStore ? g.playerStore.currentRound() : null;
				return JSON.stringify({
					coordinate:"origin top-left, x right, y down",
					scene:g.senceNumber,
					frame:g.f,
					time:g.gt,
					score:g.score,
					ammo:g.bulletCount,
					coins:player ? player.coins : 0,
					round:round,
					roundNet:round ? round.net : 0,
					shotCost:g.cannon ? g.getShotCost(g.cannon.type) : g.getShotCost((g.config && g.config.initialCannonLevel) || 1),
					economyMessage:g.economyMessage,
					shake:g.shakeFrames,
					cannon:g.cannon ? {x:g.cannon.x,y:g.cannon.y,type:g.cannon.type,rotate:g.cannon.rotate} : null,
					fish:g.fishArr.map(function(fish){
						return {x:Math.round(fish.x),y:Math.round(fish.y),type:fish.type,score:fish.score};
					}),
					bullets:g.arrBullet.map(function(bullet){
						return {x:Math.round(bullet.x),y:Math.round(bullet.y),type:bullet.type};
					}),
					config:g.config,
					music:g.music ? g.music.currentTrack : null
				});
			};
			this.timer=setInterval(function(){
				self.f++;
				 self.ctx.clearRect(0, 0, 800, 600);
				self.ctx.save();
				if(self.shakeFrames>0){
					var shakeRatio=self.shakeFrames/12;
					var shakeX=(Math.random()-0.5)*self.shakePower*shakeRatio;
					var shakeY=(Math.random()-0.5)*self.shakePower*shakeRatio;
					self.ctx.translate(shakeX,shakeY);
					self.shakeFrames--;
				}
				//场景管理所有实例update和render方法
				self.sence.show();
				self.ctx.restore();
				self.ctx.font="26px 微软雅黑";
				self.ctx.textAlign="left";
				self.ctx.fillText("帧编号: "+self.f, 20, 20);
                if(g.senceNumber==1){
                    g.gt += 0.04;
                }
                var h = parseInt(g.gt / 360);
                var m = parseInt((g.gt - parseInt(g.gt / 360) *360) / 60);
                var mm = parseInt(g.gt - h * 360 - m * 60);
                h = h < 10 ? "0" + h : h ;
                m = m < 10 ? "0" + m : m ;
                mm = mm < 10 ? "0" + mm : mm ;
                g.ctx.fillText("游戏时间: "+ h + " : " + m + " : " + mm, 250, 70);
				self.updateEconomyHud();
			}, 40);
            var self = this;

		},
		startRound:function(){
			this.score=0;
			this.a=0;
			this.bulletCount=this.config.initialAmmo || 10;
			this.roundEndMessage="";
			this.playerStore.startRound();
			this.setEconomyMessage("新一局开始");
		},
		finishRound:function(){
			var round=this.playerStore.finishRound(this.score,this.gt);
			if(!round){
				return null;
			}
			var netText=(round.net >= 0 ? "+" : "") + round.net;
			var message=this.roundEndMessage ? (this.roundEndMessage + "，本局 " + netText) : ("本局" + (round.net >= 0 ? "盈利 +" : "亏损 ") + round.net);
			this.roundEndMessage="";
			this.setEconomyMessage(message);
			return round;
		},
		getShotCost:function(level){
			var multiplier=(this.config && typeof this.config.shotCostMultiplier === "number") ? this.config.shotCostMultiplier : 1;
			return Math.max(0,Math.round(level * multiplier));
		},
		getFishReward:function(score){
			var multiplier=(this.config && typeof this.config.coinRewardMultiplier === "number") ? this.config.coinRewardMultiplier : 1;
			return Math.max(0,Math.round(score * multiplier));
		},
		spendForShot:function(level){
			var cost=this.getShotCost(level);
			var result=this.playerStore.spend(cost,"shot",{cannonLevel:level});
			if(!result.ok){
				this.setEconomyMessage("金币不足，无法开炮");
				return false;
			}
			this.setEconomyMessage("开炮 -" + cost);
			this.updateEconomyHud();
			return true;
		},
		rewardFish:function(score,type){
			var reward=this.getFishReward(score);
			this.playerStore.earn(reward,"fish",{fishType:type,score:score});
			this.setEconomyMessage("捕获 +" + reward);
			this.updateEconomyHud();
			return reward;
		},
		setEconomyMessage:function(message){
			this.economyMessage=message || "";
			this.updateEconomyHud();
		},
		updateEconomyHud:function(){
			var panel=document.getElementById("playerPanel");
			if(!panel || !this.playerStore){
				return;
			}
			var player=this.playerStore.current();
			var round=this.playerStore.currentRound() || this.playerStore.lastFinishedRound();
			var net=round ? ((round.earned || 0)-(round.spent || 0)) : 0;
			var shotCost=this.getShotCost(this.cannon ? this.cannon.type : ((this.config && this.config.initialCannonLevel) || 1));
			var playerName=document.getElementById("playerName");
			var playerCoins=document.getElementById("playerCoins");
			var roundNet=document.getElementById("roundNet");
			var shotCostNode=document.getElementById("shotCost");
			var economyHint=document.getElementById("economyHint");
			if(playerName){ playerName.textContent=player.name; }
			if(playerCoins){ playerCoins.textContent=player.coins; }
			if(roundNet){ roundNet.textContent=(net>=0?"+":"")+net; }
			if(shotCostNode){ shotCostNode.textContent=shotCost; }
			if(economyHint){ economyHint.textContent=this.economyMessage || ""; }
		},
		addHitFeedback:function(x,y,type,score){
			this.shakeFrames=10;
			this.shakePower=Math.min(16,5+type*2);
			new HitEffect(x,y,score,type);
			if(this.sound){
				this.sound.play("hit",0.9);
			}
		}

	})







})()
//计算随机数
function rnd(m,n){
	return parseInt(Math.random()*(n-m)+m);
}
