/* 舰队(FLOTILLA)总部 — 真 3D 舰船引擎室：管道/阀门/压力表由面片拼成圆柱，可互动 + Web Audio 音效 */
(function(){
  'use strict';
  var scene, soundOn = true, audioCtx = null;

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

  // —— 3D 几何生成：用多个面片拼成真圆柱 ——
  function shade(base){ return function(v){ var m=Math.round(base*v); return 'rgb('+Math.round(m*1.04)+','+m+','+Math.round(m*0.97)+')'; }; }
  function cylY(r,len,n,colorFn){ // 轴沿 Y（竖管/横管本体）
    var w=2*Math.PI*r/n+1.6, s='';
    for(var i=0;i<n;i++){
      var a=i*360/n, v=0.4+0.6*Math.abs(Math.cos((a-18)*Math.PI/180));
      s+='<i class="seg" style="width:'+w+'px;height:'+len+'px;margin-left:'+(-w/2)+'px;margin-top:'+(-len/2)+'px;transform:rotateY('+a+'deg) translateZ('+r+'px);background:'+colorFn(v)+'"></i>';
    }
    s+='<i class="seg" style="width:'+(2*r)+'px;height:'+(2*r*0.34)+'px;margin-left:'+(-r)+'px;margin-top:'+(-r*0.17)+'px;transform:rotateX(90deg) translateZ('+(len/2)+'px);border-radius:50%;background:linear-gradient(180deg,#8a8e8a,#2a2d2b);border:1px solid #141615"></i>';
    return s;
  }
  function cylZ(r,depth,n,colorFn){ // 轴沿 Z（表壳侧壁 / 阀体侧壁，正对观众）
    var w=2*Math.PI*r/n+1.6, s='';
    for(var i=0;i<n;i++){
      var a=i*360/n, v=0.38+0.62*Math.abs(Math.cos((a-24)*Math.PI/180));
      s+='<i class="seg" style="width:'+w+'px;height:'+depth+'px;margin-left:'+(-w/2)+'px;margin-top:'+(-depth/2)+'px;transform:rotateZ('+a+'deg) translateY('+(-r)+'px) rotateX(90deg);background:'+colorFn(v)+'"></i>';
    }
    return s;
  }
  function flange(size){ // 法兰接头（短圆柱轮）
    var r=size/2, n=12, w=2*Math.PI*r/n+1.6, s='';
    for(var i=0;i<n;i++){
      var a=i*360/n, v=0.5+0.5*Math.abs(Math.cos((a-20)*Math.PI/180));
      s+='<i class="seg" style="width:'+w+'px;height:12px;margin-left:'+(-w/2)+'px;margin-top:-6px;transform:rotateZ('+a+'deg) translateY('+(-r)+'px) rotateX(90deg);background:'+shade(120)(v)+'"></i>';
    }
    return s;
  }
  function rivets(n){ var s=''; for(var i=0;i<n;i++) s+='<span class="rivet"></span>'; return s; }

  function build(){
    var W=window.innerWidth, H=window.innerHeight;
    var vLen=H-160; // 竖管长度
    var valveY=Math.round(H*0.46);   // 左中：阀门高度
    var gaugeY=Math.round(H*0.20);   // 右上：压力表高度
    var beaconY=Math.round(H*0.68);  // 警示灯：右侧管道下方
    var pipeX=52;                     // 竖管距边距离

    scene=document.createElement('div'); scene.className='fleet-scene';
    scene.innerHTML=
      '<div class="rig" id="fRig">'+
        '<div class="steel-beam top"><div class="rivet-row" style="margin:5px 26px">'+rivets(20)+'</div></div>'+
        '<div class="steel-beam bottom"><div class="rivet-row" style="margin:5px 26px">'+rivets(20)+'</div></div>'+
        // 左右竖管（真圆柱）
        '<div class="pipe3" style="left:'+pipeX+'px;top:80px">'+cylY(17,vLen,16,shade(150))+'</div>'+
        '<div class="pipe3" style="right:'+pipeX+'px;top:80px">'+cylY(17,vLen,16,shade(150))+'</div>'+

        // 左中：从竖管横向伸出支管 → 阀门（真圆柱，旋转90度成水平）
        '<div class="pipe3 h" style="left:'+(pipeX+62)+'px;top:'+valveY+'px">'+cylY(14,124,14,shade(140))+'</div>'+
        '<div class="pipe3" style="left:'+(pipeX+124)+'px;top:'+valveY+'px">'+flange(40)+'</div>'+
        // 阀门装置：阀杆(沿Z) + 立体阀体 + 手轮圆环 + 辐条 + 毂
        '<div class="fleet-device" style="left:'+(pipeX+124)+'px;top:'+valveY+'px">'+
          '<button class="valve" id="fValve" title="上下拖动拧动阀门" aria-label="拧动阀门">'+
            '<span class="vstem"></span>'+
            '<span class="wheel">'+
              '<span style="position:absolute;left:-44px;top:-44px;width:88px;height:88px;transform-style:preserve-3d">'+cylZ(44,20,20,shade(120))+'</span>'+
              '<span class="ringfront"></span>'+
              '<span class="spoke3"></span><span class="spoke3" style="transform:translateZ(10px) rotate(60deg)"></span><span class="spoke3" style="transform:translateZ(10px) rotate(120deg)"></span>'+
              '<span class="hub3"></span>'+
            '</span>'+
          '</button>'+
        '</div>'+

        // 右上：从右侧竖管横向伸出支管 → 压力表
        '<div class="pipe3 h" style="right:'+(pipeX+62)+'px;top:'+gaugeY+'px">'+cylY(13,124,14,shade(140))+'</div>'+
        '<div class="pipe3" style="right:'+(pipeX+124)+'px;top:'+gaugeY+'px">'+flange(36)+'</div>'+
        '<div class="fleet-device" style="right:'+(pipeX+124)+'px;top:'+gaugeY+'px">'+
          '<button class="gauge" id="fGauge" title="点击喷出蒸汽" aria-label="压力表，点击喷出蒸汽">'+
            '<span class="case">'+cylZ(52,26,22,shade(135))+'</span>'+
            '<span class="dial"></span><span class="glass"></span>'+
            '<span class="needle"></span><span class="pin"></span><span class="glabel">PRESS.</span>'+
          '</button>'+
        '</div>'+

        // 警示灯：挂在右侧竖管下方的裸灯泡（无本体），间歇双闪
        '<div class="beacon" id="fBeacon" style="right:'+(pipeX-2)+'px;top:'+beaconY+'px" title="警示灯">'+
          '<span class="hanger"></span><span class="bulb"></span>'+
        '</div>'+
      '</div>';
    document.body.insertBefore(scene,document.body.firstChild);

    var btn=document.createElement('button');
    btn.className='sound-toggle'; btn.id='fSound'; btn.title='开启/关闭音效'; btn.textContent='♪';
    document.body.appendChild(btn);
    var hint=document.createElement('div');
    hint.className='fleet-hint'; hint.textContent='舰队总部 · 上下拖动拧阀门(凸出/缩回) · 点压力表喷蒸汽 · 点警示灯';
    document.body.appendChild(hint);

    // —— 阀门互动 ——
    var valve=document.getElementById('fValve'), rot=0, lift=0.5, dragging=false, startY=0, startRot=0, startLift=0.5, lastTick=0;
    function applyValve(){
      valve.style.setProperty('--vr',rot+'deg');
      valve.style.setProperty('--tz',(30+lift*50)+'px');
      valve.style.setProperty('--stem',(30+lift*50)+'px');
    }
    applyValve();
    valve.addEventListener('pointerdown',function(e){
      dragging=true; startY=e.clientY; startRot=rot; startLift=lift;
      valve.setPointerCapture(e.pointerId); valve.classList.add('dragging');
    });
    valve.addEventListener('pointermove',function(e){
      if(!dragging) return;
      var dy=startY-e.clientY;
      rot=startRot+dy*1.5;
      lift=Math.max(0,Math.min(1,startLift+dy/160)); applyValve();
      var now=Date.now(); if(now-lastTick>70){ SFX.ratchet(dy>0); lastTick=now; }
    });
    function endDrag(e){
      if(!dragging) return; dragging=false; valve.classList.remove('dragging');
      if(Math.abs(e.clientY-startY)<6){
        rot+=90; lift=lift>0.5?0.18:0.86;
        valve.style.transition='transform .35s cubic-bezier(.3,.8,.3,1)'; applyValve();
        SFX.valve(); swingGauge();
        setTimeout(function(){ valve.style.transition=''; },380);
      }
    }
    valve.addEventListener('pointerup',endDrag); valve.addEventListener('pointercancel',endDrag);

    // —— 压力表互动：喷蒸汽 ——
    var gauge=document.getElementById('fGauge'), needle=gauge.querySelector('.needle');
    function swingGauge(){
      needle.style.transform='translateZ(19px) rotate('+(-52+Math.random()*100)+'deg)'; SFX.gauge();
      setTimeout(function(){ needle.style.transform='translateZ(19px) rotate('+(-52+Math.random()*40)+'deg)'; },550);
    }
    gauge.addEventListener('click',function(){
      needle.style.transform='translateZ(19px) rotate(78deg)'; SFX.gauge(); SFX.steam();
      var steam=document.createElement('div'); steam.className='steam';
      for(var i=0;i<18;i++){
        var p=document.createElement('i'), ang=(-95+Math.random()*70)*Math.PI/180, dist=50+Math.random()*90;
        p.style.setProperty('--dx',(Math.cos(ang)*dist)+'px');
        p.style.setProperty('--dy',(Math.sin(ang)*dist-20)+'px');
        p.style.setProperty('--s',(24+Math.random()*26)+'px');
        p.style.setProperty('--sc',(1.8+Math.random()*2.2));
        p.style.setProperty('--dur',(0.7+Math.random()*0.6)+'s');
        steam.appendChild(p);
      }
      gauge.appendChild(steam);
      setTimeout(function(){ steam.remove(); },1500);
      setTimeout(function(){ needle.style.transform='translateZ(19px) rotate('+(-52+Math.random()*30)+'deg)'; },700);
    });

    // —— 警示灯：间歇双闪（闪两下后熄灭一段时间），点击可切换开关 ——
    var beacon=document.getElementById('fBeacon'), alarmOn=true;
    function blinkCycle(){
      if(!alarmOn) return;
      beacon.classList.add('lit'); SFX.blink();
      setTimeout(function(){ beacon.classList.remove('lit'); },150);
      setTimeout(function(){ beacon.classList.add('lit'); SFX.blink(); },290);
      setTimeout(function(){ beacon.classList.remove('lit'); },440);
    }
    setInterval(blinkCycle, 4200); blinkCycle();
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

  // 鼠标视差：轻微旋转整个 3D 场景
  function parallax(){
    if(window.matchMedia('(max-width:700px)').matches) return;
    document.addEventListener('mousemove',function(e){
      var rig=document.getElementById('fRig'); if(!rig) return;
      var dx=(e.clientX/window.innerWidth-0.5), dy=(e.clientY/window.innerHeight-0.5);
      rig.style.transform='rotateX('+(5-dy*5)+'deg) rotateY('+(dx*5)+'deg)';
    });
  }

  window.FleetScene={init:function(){ build(); parallax(); },sfx:SFX};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',window.FleetScene.init);
  else window.FleetScene.init();
})();
