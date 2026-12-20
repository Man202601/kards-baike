/* 舰队(FLOTILLA)总部 — 真 3D 舰船引擎室（按真实截图）：
   左右各一根贯穿整屏的竖管（不断裂），法兰为套管短粗环；
   手轮/压力表为正圆盘绕竖轴 rotateY 真3D侧立（非2D压扁），有真实厚度；
   压力表为球鼓腔体（向右后方鼓起）+ 黄铜圈米黄盘黑针，串联在旁通管上；
   装置紧贴内容区两侧（不贴屏边、不挡卡牌）；Web Audio 音效 */
(function(){
  'use strict';
  var scene, soundOn = true, audioCtx = null;
  var blinkTimer=null, parallaxBound=false, resizeTimer=null;

  /* —— 场景重建支持（窗口缩放/侧边栏收放后按当前布局重摆管道）—— */
  function cleanup(){
    if(blinkTimer){ clearInterval(blinkTimer); blinkTimer=null; }
    var old=document.querySelector('.fleet-scene'); if(old) old.remove();
    var st=document.getElementById('fSound'); if(st) st.remove();
    var hint=document.querySelector('.fleet-hint'); if(hint) hint.remove();
    scene=null;
  }
  /* 内容区左侧偏移：读取侧边栏实际渲染宽度（流式 clamp，随窗口连续变化；fixed 元素 offsetParent 恒 null，用 rect 判断可见性） */
  function sideOffset(){
    if(window.innerWidth<=960) return 0;
    if(document.body.classList.contains('side-collapsed')) return 0;
    var sb=document.querySelector('.sidebar');
    if(!sb) return 0;
    var r=sb.getBoundingClientRect();
    return (r.width>0&&r.right>0)?Math.round(r.width):0;
  }

  function AC(){
    if(!audioCtx){ var C=window.AudioContext||window.webkitAudioContext; if(!C) return null; audioCtx=new C(); }
    if(audioCtx.state==='suspended') audioCtx.resume();
    return audioCtx;
  }
  function tone(freq,dur,type,vol,sweepTo,delay){
    if(!soundOn) return; var ac=AC(); if(!ac) return;
    var t0=ac.currentTime+(delay||0), o=ac.createOscillator(), g=ac.createGain();
    o.type=type||'sine'; o.frequency.setValueAtTime(freq,t0);
    if(sweepTo) o.frequency.exponentialRampToValueAtTime(Math.max(1,sweepTo),t0+dur);
    g.gain.setValueAtTime(0.0001,t0); g.gain.exponentialRampToValueAtTime(vol||0.12,t0+0.012);
    g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0+dur+0.02);
  }
  function noise(dur,vol,hp,delay){
    if(!soundOn) return; var ac=AC(); if(!ac) return;
    var t0=ac.currentTime+(delay||0), len=Math.floor(ac.sampleRate*dur);
    var buf=ac.createBuffer(1,len,ac.sampleRate), d=buf.getChannelData(0);
    for(var i=0;i<len;i++) d[i]=(Math.random()*2-1)*(1-i/len);
    var src=ac.createBufferSource(); src.buffer=buf;
    var f=ac.createBiquadFilter(); f.type='bandpass'; f.frequency.value=hp||1200; f.Q.value=0.8;
    var g=ac.createGain(); g.gain.value=vol||0.08;
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t0);
  }
  var SFX={
    valve:function(){ noise(0.28,0.07,900); tone(180,0.22,'sawtooth',0.05,120); tone(520,0.05,'square',0.04,300,0.2); },
    ratchet:function(up){ tone(up?720:560,0.045,'square',0.035,up?520:400); noise(0.05,0.03,1800); },
    steam:function(){
      if(!soundOn) return; var ac=AC(); if(!ac) return;
      var t0=ac.currentTime, len=Math.floor(ac.sampleRate*0.85), buf=ac.createBuffer(1,len,ac.sampleRate), d=buf.getChannelData(0);
      for(var i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,1.5);
      var src=ac.createBufferSource(); src.buffer=buf; var f=ac.createBiquadFilter(); f.type='highpass'; f.frequency.value=1400;
      var g=ac.createGain(); g.gain.value=0.13; src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t0);
    },
    gauge:function(){ tone(880,0.09,'sine',0.09,620); tone(1240,0.05,'sine',0.04,900,0.08); },
    blink:function(){ tone(1100,0.03,'square',0.05,900); },
    click:function(){ tone(600,0.04,'square',0.05,400); }
  };

  // —— 3D 几何：面片拼圆柱 ——
  function shadeColor(base,v){ var m=Math.round(base*v); return 'rgb('+Math.round(m*1.04)+','+m+','+Math.round(m*0.97)+')'; }
  // 面片亮度函数（-off 为受光偏角）
  function stripV(a,off){ return 0.45+0.55*Math.abs(Math.cos((a-off)*Math.PI/180)); }
  // 面片用横向渐变（从本片左边界亮度渐变到右边界亮度）：相邻面片交界两侧颜色连续，
  // 抗锯齿混色不再产生可见细缝（渐变方向 = 面片局部 +X = 角度增方向，两种圆柱生成器均成立）
  function stripGrad(base,a,dA,off){
    return 'linear-gradient(90deg,'+shadeColor(base,stripV(a-dA/2,off))+','+shadeColor(base,stripV(a+dA/2,off))+')';
  }
  // 平滑圆柱着色：整根管子用一条横向渐变模拟圆周明暗（光带按 sin 定位在屏幕横向），
  // 不再拼面片 → 从根本上消除面片交界的抗锯齿细缝
  function cylBG(base,off){
    var stops=[];
    for(var i=0;i<=14;i++){
      var a=-90+i*(180/14);
      var pos=((Math.sin(a*Math.PI/180)+1)/2*100).toFixed(2);
      stops.push(shadeColor(base,stripV(a,off))+' '+pos+'%');
    }
    return 'linear-gradient(90deg,'+stops.join(',')+')';
  }
  var HILITE='linear-gradient(90deg,rgba(255,255,255,0) 38%,rgba(255,255,255,.13) 47%,rgba(255,255,255,.20) 50%,rgba(255,255,255,.13) 53%,rgba(255,255,255,0) 62%)';
  // 轴沿 Y 的圆柱（竖管 / 横管经 rotateZ / 法兰短粗环）。cap=false 不画端盖（贯穿管两端伸出屏幕）
  function cylY(r,len,n,base,cap){
    var w=2*Math.PI*r/n+2.6, dA=360/n, s='';
    for(var i=0;i<n;i++){
      var a=i*dA;
      s+='<i class="seg" style="width:'+w+'px;height:'+len+'px;margin-left:'+(-w/2)+'px;margin-top:'+(-len/2)+'px;transform:rotateY('+a+'deg) translateZ('+r+'px);background:'+stripGrad(base,a,dA,18)+'"></i>';
    }
    if(cap){
      var capBg='linear-gradient(180deg,#8a8e8a,#2a2d2b)';
      // 端盖：半径收 0.88、椭圆做薄（纵深 ±0.12r），透视下投影不超出环的轮廓
      var rc=r*0.88, ch=rc*0.24;
      s+='<i class="seg" style="width:'+(2*rc)+'px;height:'+ch+'px;margin-left:'+(-rc)+'px;margin-top:'+(-ch/2)+'px;transform:rotateX(90deg) translateZ('+(len/2)+'px);border-radius:50%;background:'+capBg+';border:1px solid #141615"></i>';
      if(cap==='both'){
        s+='<i class="seg" style="width:'+(2*rc)+'px;height:'+ch+'px;margin-left:'+(-rc)+'px;margin-top:'+(-ch/2)+'px;transform:rotateX(90deg) translateZ(-'+(len/2)+'px);border-radius:50%;background:linear-gradient(180deg,#6a6e6a,#1e201f);border:1px solid #141615"></i>';
      }
    }
    return s;
  }
  function cylZ(r,depth,n,base){ // 轴沿 Z 的圆柱侧壁（轮体/阀座，圆面正对观众、有厚度）
    var w=2*Math.PI*r/n+2.6, dA=360/n, s='';
    for(var i=0;i<n;i++){
      var a=i*dA;
      s+='<i class="seg" style="width:'+w+'px;height:'+depth+'px;margin-left:'+(-w/2)+'px;margin-top:'+(-depth/2)+'px;transform:rotateZ('+a+'deg) translateY('+(-r)+'px) rotateX(90deg);background:'+stripGrad(base,a,dA,24)+'"></i>';
    }
    return s;
  }

  // 手轮：黑色螺栓阀座（接主管）+ 正圆轮盘（rotateY 真3D侧立，含轮体侧壁 + 4辐条 + 毂）
  // stem = 伸缩杆：随轮盘一起沿轴移动（--vx），末端始终顶在轮毂中心，尾部始终插在主管的固定套管里
  function wheelHTML(){
    return '<span class="stem">'+cylY(4.5,56,18,120,false)+'</span>'+
      '<span class="seat">'+cylZ(24,10,20,38)+'</span>'+
      '<span class="wheel">'+
        '<span class="rim front"></span>'+
        '<span class="spoke" style="transform:translateZ(9px) rotate(0deg)"></span>'+
        '<span class="spoke" style="transform:translateZ(9px) rotate(45deg)"></span>'+
        '<span class="spoke" style="transform:translateZ(9px) rotate(90deg)"></span>'+
        '<span class="spoke" style="transform:translateZ(9px) rotate(135deg)"></span>'+
        '<span class="hub"></span>'+
      '</span>';
  }

  function build(){
    cleanup();
    var W=window.innerWidth, H=window.innerHeight;
    var SB=sideOffset();
    /* 两根竖管 = 内容边界：所有页面内容必须收在两管之间（corridor），不越过管道 */
    var LX=Math.round(SB+40), RX=Math.round(W-40);
    var corridor=RX-LX;
    var contentW=Math.min(1120,corridor-130);
    var root=document.documentElement;
    if(window.innerWidth>=1340) root.style.setProperty('--fleet-corridor',contentW+'px');
    else root.style.removeProperty('--fleet-corridor');
    var GBodyX=RX-28;                         // 右表球鼓腔体中心 x（串联在旁通竖管上）
        var valveY=Math.round(H*0.40);
    var gaugeY=Math.round(H*0.42);
    var beaconY=Math.round(H*0.66);
    var flanges=[0.14,0.52,0.86].map(function(f){ return Math.round(H*f); });

    // 平滑管体：整根一根 div，连续圆柱渐变 + 中央高光 + 环境投影，无分段无细缝
    function pipeDiv(x,y,len,r,base,horiz){
      return '<div class="pipe3'+(horiz?' h':'')+'" style="left:'+x+'px;top:'+y+'px;width:'+(2*r)+'px;height:'+len+'px;'+
        'margin-left:'+(-r)+'px;margin-top:'+(-len/2)+'px;'+
        'background:'+HILITE+','+cylBG(base,18)+';'+
        'box-shadow:inset 0 0 0 1px rgba(0,0,0,.25),0 0 20px rgba(0,0,0,.38)"></div>';
    }
    // 贯穿竖管：单根整长 div（平面渐变无 3D 面片，超长不丢画）
    function VFull(x,r,base){ return pipeDiv(x,H/2,H+60,r,base,false); }
    function Hp(x,y,len,r,base){ return pipeDiv(x,y,len,r,base,true); }
    // 法兰：短粗环 + 6 颗螺栓 + 上下受光/背光沿 + 投影
    function flangeHTML(x,y){
      var r=21;
      var boltPos=[[22,26],[22,74],[50,14],[50,86],[78,26],[78,74]];
      var bolts=boltPos.map(function(p){return 'radial-gradient(circle 2.4px at '+p[0]+'% '+p[1]+'%,#b8bcb6 0 45%,#3a3d3b 60%,transparent 66%)';}).join(',');
      return '<div class="pipe3" style="left:'+x+'px;top:'+y+'px;width:'+(2*r+6)+'px;height:20px;margin-left:'+(-(r+3))+'px;margin-top:-10px;'+
        'background:'+bolts+','+cylBG(140,18)+';border-radius:4px;'+
        'box-shadow:inset 0 2px 2px rgba(255,255,255,.30),inset 0 -2px 3px rgba(0,0,0,.55),inset 2px 0 3px rgba(0,0,0,.35),inset -2px 0 3px rgba(0,0,0,.35),0 3px 9px rgba(0,0,0,.5)"></div>';
    }
    function El(x,y,d){ return '<div class="elbow" style="left:'+(x-d/2)+'px;top:'+(y-d/2)+'px;width:'+d+'px;height:'+d+'px"></div>'; }

    scene=document.createElement('div'); scene.className='fleet-scene';
    var html='<div class="rig" id="fRig"><div class="fleet-glow"></div>';

    /* ===== 左侧：贯穿竖管 + 顶部球弯头 + 法兰 + 手轮 + K/0 仪表 ===== */
    html+=VFull(LX,17,150);
    html+=El(LX,Math.round(H*0.07),54);
    flanges.forEach(function(y){ html+=flangeHTML(LX,y); });
    html+=Hp(LX+28,valveY,36,6,120);                          // 固定套管：插进主管，伸缩杆尾端始终插在其中
    html+='<div class="fleet-device" style="left:'+(LX-14)+'px;top:'+(valveY-52)+'px">'+
            '<button class="valve" id="fValve" title="上下拖动拧动阀门" aria-label="拧动阀门">'+wheelHTML()+'</button></div>';
    html+='<div class="gaugebox" style="left:'+(LX-26)+'px;top:'+Math.round(H*0.72)+'px;width:46px;height:44px;font-size:20px">K<span style="font-size:12px;opacity:.8">/0</span></div>';

    /* ===== 右侧：贯穿竖管 + 法兰 + 旁通管 + 球鼓压力表 + 警示灯 ===== */
    html+=VFull(RX,17,150);
    flanges.forEach(function(y){ html+=flangeHTML(RX,y); });
    // 旁通管：主管→上横管→弯头→上竖管→表体→下竖管→弯头→下横管→主管
    html+=pipeDiv(GBodyX,gaugeY-78,60,12,140,false);
    html+=El(GBodyX,gaugeY-108,40);
    html+=Hp((GBodyX+RX)/2,gaugeY-108,Math.abs(RX-GBodyX)+24,12,140);
    html+=pipeDiv(GBodyX,gaugeY+72,52,12,140,false);
    html+=El(GBodyX,gaugeY+98,40);
    html+=Hp((GBodyX+RX)/2,gaugeY+98,Math.abs(RX-GBodyX)+24,12,140);
    // 球鼓压力表：腔体向右后方鼓起，表盘组 head 整体 rotateY 侧立
    html+='<div class="fleet-device" style="left:'+(GBodyX-70)+'px;top:'+(gaugeY-56)+'px">'+
            '<button class="gauge" id="fGauge" title="点击喷出蒸汽" aria-label="压力表，点击喷出蒸汽">'+
              '<span class="body"></span>'+
              '<span class="head"><span class="dial"></span><span class="needle" style="transform:rotate(-30deg)"></span><span class="pin"></span></span>'+
            '</button></div>';
    html+='<div class="beacon" id="fBeacon" style="left:'+(RX-6)+'px;top:'+beaconY+'px" title="警示灯"><span class="bulb"></span></div>';

    html+='</div>';
    scene.innerHTML=html;
    document.body.insertBefore(scene,document.body.firstChild);

    var btn=document.createElement('button');
    btn.className='sound-toggle'; btn.id='fSound'; btn.title='开启/关闭音效'; btn.textContent='♪';
    document.body.appendChild(btn);
    var hint=document.createElement('div');
    hint.className='fleet-hint'; hint.textContent='舰队总部 · 拖动红色手轮 · 点压力表喷蒸汽 · 点警示灯';
    document.body.appendChild(hint);

    // —— 阀门互动：拖动/点拧旋转（绕盘面法线），并沿轴向缩回/伸出（转一下缩回，再转一下伸出）——
    var valve=document.getElementById('fValve');
    var rot=0, dragging=false, startY=0, startRot=0, lastTick=0;
    function applyValve(){
      // 旋转与轴向位移联动：每 90° 一个行程，0°=伸出 → 90°=缩回 → 180°=伸出 ……
      var t=((rot/90)%2+2)%2;
      var vx=(t<1?(1-t):(t-1))*26; // 26px 行程，缩回时轮盘贴近主管
      valve.style.setProperty('--vr',rot+'deg');
      valve.style.setProperty('--vx',vx.toFixed(1)+'px');
    }
    applyValve();
    valve.addEventListener('pointerdown',function(e){
      dragging=true; startY=e.clientY; startRot=rot;
      valve.setPointerCapture(e.pointerId); valve.classList.add('dragging');
    });
    valve.addEventListener('pointermove',function(e){
      if(!dragging) return;
      var dy=startY-e.clientY;
      rot=startRot+dy*1.5; applyValve();
      var now=Date.now(); if(now-lastTick>70){ SFX.ratchet(dy>0); lastTick=now; }
    });
    function endDrag(e){
      if(!dragging) return; dragging=false; valve.classList.remove('dragging');
      if(Math.abs(e.clientY-startY)<6){
        rot+=90; applyValve();          // wheel 自带 .35s 过渡：边转边沿轴缩回/伸出
        SFX.valve(); swingGauge();
      }
    }
    valve.addEventListener('pointerup',endDrag); valve.addEventListener('pointercancel',endDrag);

    // —— 压力表互动：指针摆动 + 喷蒸汽 ——
    var gauge=document.getElementById('fGauge'), needle=gauge.querySelector('.needle');
    function swingGauge(){
      needle.style.transform='rotate('+(-52+Math.random()*100)+'deg)'; SFX.gauge();
      setTimeout(function(){ needle.style.transform='rotate('+(-52+Math.random()*40)+'deg)'; },550);
    }
    gauge.addEventListener('click',function(){
      needle.style.transform='rotate(78deg)'; SFX.gauge(); SFX.steam();
      var steam=document.createElement('div'); steam.className='steam';
      for(var i=0;i<18;i++){
        var p=document.createElement('i'), ang=(-95+Math.random()*70)*Math.PI/180, dist=50+Math.random()*90;
        var sz=(24+Math.random()*26)+'px';
        p.style.width=sz; p.style.height=sz;
        p.style.setProperty('--dx',(Math.cos(ang)*dist)+'px');
        p.style.setProperty('--dy',(Math.sin(ang)*dist-20)+'px');
        p.style.setProperty('--sc',(1.8+Math.random()*2.2));
        p.style.setProperty('--dur',(0.7+Math.random()*0.6)+'s');
        steam.appendChild(p);
      }
      gauge.appendChild(steam);
      setTimeout(function(){ steam.remove(); },1500);
      setTimeout(function(){ needle.style.transform='rotate('+(-52+Math.random()*30)+'deg)'; },700);
    });

    // —— 警示灯：间歇双闪，点击切换开关 ——
    var beacon=document.getElementById('fBeacon'), alarmOn=true;
    function blinkCycle(){
      if(!alarmOn) return;
      beacon.classList.add('lit'); SFX.blink();
      setTimeout(function(){ beacon.classList.remove('lit'); },150);
      setTimeout(function(){ beacon.classList.add('lit'); SFX.blink(); },290);
      setTimeout(function(){ beacon.classList.remove('lit'); },440);
    }
    blinkTimer=setInterval(blinkCycle,4200); blinkCycle();
    beacon.addEventListener('click',function(){
      alarmOn=!alarmOn;
      if(!alarmOn) beacon.classList.remove('lit'); else blinkCycle();
      SFX.click();
    });

    btn.addEventListener('click',function(){
      soundOn=!soundOn; btn.textContent=soundOn?'♪':'×'; btn.style.opacity=soundOn?'1':'.6';
      if(soundOn) SFX.click();
    });
  }

  // 视差：轻微左右摆动展示立体厚度；圆面始终竖直，不俯仰（document 监听只绑一次，重建后自动作用于新 rig）
  function parallax(){
    if(window.matchMedia('(max-width:1340px)').matches) return;
    if(parallaxBound) return; parallaxBound=true;
    document.addEventListener('mousemove',function(e){
      var rig=document.getElementById('fRig'); if(!rig) return;
      var dx=(e.clientX/window.innerWidth-0.5);
      rig.style.transform='rotateY('+(dx*5)+'deg)';
    });
  }

  window.FleetScene={init:function(){
    if(!document.body.hasAttribute('data-fleet'))return;
    build(); parallax();
    /* 窗口缩放：140ms 节流重建，拖拽窗口时场景实时跟随（非宽/窄两档） */
    var last=0,pending=null;
    window.addEventListener('resize',function(){
      var now=Date.now();
      if(now-last>=140){ last=now; build(); }
      else if(!pending){ pending=setTimeout(function(){ pending=null; last=Date.now(); build(); },140-(now-last)); }
    });
  },sfx:SFX};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',window.FleetScene.init);
  else window.FleetScene.init();
})();
