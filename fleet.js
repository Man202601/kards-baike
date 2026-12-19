/* 舰队(FLOTILLA)总部 — 真 3D 舰船引擎室：管道/表壳/轮体由面片拼成圆柱，圆面竖直正对玩家，可互动 + Web Audio 音效 */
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

  // —— 3D 几何：用多个面片拼成真圆柱 ——
  function shade(base){ return function(v){ var m=Math.round(base*v); return 'rgb('+Math.round(m*1.04)+','+m+','+Math.round(m*0.97)+')'; }; }
  function cylY(r,len,n,colorFn){ // 轴沿 Y 的圆柱（竖管本体）
    var w=2*Math.PI*r/n+1.6, s='';
    for(var i=0;i<n;i++){
      var a=i*360/n, v=0.4+0.6*Math.abs(Math.cos((a-18)*Math.PI/180));
      s+='<i class="seg" style="width:'+w+'px;height:'+len+'px;margin-left:'+(-w/2)+'px;margin-top:'+(-len/2)+'px;transform:rotateY('+a+'deg) translateZ('+r+'px);background:'+colorFn(v)+'"></i>';
    }
    s+='<i class="seg" style="width:'+(2*r)+'px;height:'+(2*r*0.34)+'px;margin-left:'+(-r)+'px;margin-top:'+(-r*0.17)+'px;transform:rotateX(90deg) translateZ('+(len/2)+'px);border-radius:50%;background:linear-gradient(180deg,#8a8e8a,#2a2d2b);border:1px solid #141615"></i>';
    return s;
  }
  function cylZ(r,depth,n,colorFn){ // 轴沿 Z 的圆柱（表壳侧壁/轮体侧壁，正对观众可见厚度）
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

  // 竖直手轮：轮体侧壁（真 3D 圆柱）+ 正面轮环/辐条/毂（圆面竖直正对玩家）
  function wheelHTML(){
    return '<span class="wheel-body">'+cylZ(36,16,18,shade(115))+'</span>'+
      '<span class="wheel-ring"></span>'+
      '<span class="spoke" style="transform:translateZ(11px) rotate(0deg)"></span>'+
      '<span class="spoke" style="transform:translateZ(11px) rotate(60deg)"></span>'+
      '<span class="spoke" style="transform:translateZ(11px) rotate(120deg)"></span>'+
      '<span class="hub"></span>'+
      '<span class="stem"></span>';
  }
  function springHTML(){
    var s='';
    for(var i=0;i<9;i++) s+='<i style="top:'+(i*12)+'px;width:30px;height:12px"></i>';
    return s;
  }

  function build(){
    var H=window.innerHeight;
    var top=Math.round(H*0.06);
    var vLen=Math.max(360,Math.round(H-150));
    var valveY=Math.round(H*0.42);
    var gaugeY=Math.round(H*0.34);
    var beaconY=Math.round(H*0.66);
    var springY=Math.round(H*0.50);
    var boxY=Math.round(H*0.60);
    var R=17; // 主管半径

    function vp(x,y,len,r,shadeBase){ // 竖管
      return '<div class="pipe3" style="left:'+x+'px;top:'+y+'px">'+cylY(r||R,len,16,shade(shadeBase||150))+'</div>';
    }
    function hp(x,y,len,r,shadeBase){ // 横管（左定位）
      return '<div class="pipe3 h" style="left:'+x+'px;top:'+y+'px">'+cylY(r||R,len,16,shade(shadeBase||150))+'</div>';
    }
    function hr(x,y,len,r,shadeBase){ // 横管（右定位）
      return '<div class="pipe3 h" style="right:'+x+'px;top:'+y+'px">'+cylY(r||R,len,16,shade(shadeBase||150))+'</div>';
    }

    scene=document.createElement('div'); scene.className='fleet-scene';
    scene.innerHTML=
      '<div class="rig" id="fRig">'+
        '<div class="fleet-glow"></div>'+

        /* ===== 左侧：灰白主管 + 顶部横折 + 一组红色手轮 + 弹簧 + 设备箱 ===== */
        hp(24,top+52,230,17,150)+
        '<div class="elbow" style="left:112px;top:'+(top+26)+'px;width:52px;height:52px"></div>'+
        vp(129,top+58,vLen,17,150)+
        '<div class="pipe3" style="left:129px;top:'+(top+210)+'px">'+flange(40)+'</div>'+
        '<div class="pipe3" style="left:129px;top:'+(boxY-24)+'px">'+flange(40)+'</div>'+
        // 支管 + 主手轮（竖直圆面）
        hp(150,valveY,86,13,140)+
        '<div class="fleet-device" style="left:212px;top:'+(valveY-40)+'px">'+
          '<button class="valve" id="fValve" title="上下拖动拧动阀门" aria-label="拧动阀门">'+wheelHTML()+'</button>'+
        '</div>'+
        // 支管 + 次手轮
        hp(150,valveY+112,74,12,140)+
        '<div class="fleet-device" style="left:206px;top:'+(valveY+88)+'px">'+
          '<button class="valve" id="fValve2" title="上下拖动拧动阀门" aria-label="拧动阀门" style="--sc:.76">'+wheelHTML()+'</button>'+
        '</div>'+
        '<div class="spring" style="left:286px;top:'+springY+'px">'+springHTML()+'</div>'+
        '<div class="eqbox" style="left:96px;top:'+boxY+'px;width:56px;height:76px"><i></i><i></i><i></i><i></i></div>'+
        '<div class="elbow" style="left:112px;top:'+(top+58+vLen-10)+'px;width:52px;height:52px"></div>'+
        hp(120,top+58+vLen+16,240,17,150)+

        /* ===== 右侧：主管 + 斜向红锈管 + 竖直压力表 + 警示灯 ===== */
        '<div class="pipe3" style="right:129px;top:'+(top+58)+'px">'+cylY(17,vLen,16,shade(150))+'</div>'+
        '<div class="elbow" style="right:112px;top:'+(top+26)+'px;width:52px;height:52px"></div>'+
        hr(110,top+52,230,17,150)+
        '<div class="pipe3" style="right:129px;top:'+(top+160)+'px">'+flange(40)+'</div>'+
        // 斜向红色锈管（真 3D 圆柱，旋转 22 度）
        '<div class="pipe3" style="right:168px;top:'+(gaugeY-176)+'px;transform:rotateZ(22deg)">'+cylY(15,262,16,shade(122))+'</div>'+
        '<div class="pipe3" style="right:200px;top:'+(gaugeY-174)+'px;transform:rotateZ(22deg)">'+flange(42)+'</div>'+
        // 压力表支管 + 竖直表盘（圆面正对玩家）
        hr(124,gaugeY+52,84,13,140)+
        '<div class="fleet-device" style="right:206px;top:'+gaugeY+'px">'+
          '<button class="gauge" id="fGauge" title="点击喷出蒸汽" aria-label="压力表，点击喷出蒸汽">'+
            '<span class="case">'+cylZ(50,26,22,shade(135))+'</span>'+
            '<span class="dial"></span><span class="glass"></span>'+
            '<span class="needle" style="transform:translateZ(19px) rotate(-35deg)"></span><span class="pin"></span>'+
          '</button>'+
        '</div>'+
        '<div class="beacon" id="fBeacon" style="right:122px;top:'+beaconY+'px" title="警示灯"><span class="bulb"></span></div>'+
        '<div class="elbow" style="right:112px;top:'+(top+58+vLen-10)+'px;width:52px;height:52px"></div>'+
        hr(110,top+58+vLen+16,240,17,150)+
      '</div>';
    document.body.insertBefore(scene,document.body.firstChild);

    var btn=document.createElement('button');
    btn.className='sound-toggle'; btn.id='fSound'; btn.title='开启/关闭音效'; btn.textContent='♪';
    document.body.appendChild(btn);
    var hint=document.createElement('div');
    hint.className='fleet-hint'; hint.textContent='舰队总部 · 拖动红色手轮 · 点压力表喷蒸汽 · 点警示灯';
    document.body.appendChild(hint);

    // —— 阀门互动：上下拖动旋转 + 凸出/缩回，两个手轮联动 ——
    var valves=[document.getElementById('fValve'),document.getElementById('fValve2')];
    var rot=0, lift=0.5, dragging=false, startY=0, startRot=0, startLift=0.5, lastTick=0;
    function applyValve(){
      valves.forEach(function(v){
        if(!v) return;
        v.style.setProperty('--vr',rot+'deg');
        v.style.setProperty('--tz',(30+lift*46)+'px');
      });
    }
    applyValve();
    function bindValve(v){
      if(!v) return;
      v.addEventListener('pointerdown',function(e){
        dragging=true; startY=e.clientY; startRot=rot; startLift=lift;
        v.setPointerCapture(e.pointerId); v.classList.add('dragging');
      });
      v.addEventListener('pointermove',function(e){
        if(!dragging) return;
        var dy=startY-e.clientY;
        rot=startRot+dy*1.5;
        lift=Math.max(0,Math.min(1,startLift+dy/160)); applyValve();
        var now=Date.now(); if(now-lastTick>70){ SFX.ratchet(dy>0); lastTick=now; }
      });
      function endDrag(e){
        if(!dragging) return; dragging=false; v.classList.remove('dragging');
        if(Math.abs(e.clientY-startY)<6){
          rot+=90; lift=lift>0.5?0.18:0.86;
          valves.forEach(function(x){ if(x) x.style.transition='transform .35s cubic-bezier(.3,.8,.3,1)'; });
          applyValve(); SFX.valve(); swingGauge();
          setTimeout(function(){ valves.forEach(function(x){ if(x) x.style.transition=''; }); },380);
        }
      }
      v.addEventListener('pointerup',endDrag); v.addEventListener('pointercancel',endDrag);
    }
    valves.forEach(bindValve);

    // —— 压力表互动：指针摆动 + 喷蒸汽 ——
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
      setTimeout(function(){ needle.style.transform='translateZ(19px) rotate('+(-52+Math.random()*30)+'deg)'; },700);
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
    setInterval(blinkCycle,4200); blinkCycle();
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

  // 视差：轻微左右摆动，展示圆柱侧面厚度；圆面始终竖直，不俯仰
  function parallax(){
    if(window.matchMedia('(max-width:700px)').matches) return;
    document.addEventListener('mousemove',function(e){
      var rig=document.getElementById('fRig'); if(!rig) return;
      var dx=(e.clientX/window.innerWidth-0.5);
      rig.style.transform='rotateY('+(dx*6)+'deg)';
    });
  }

  window.FleetScene={init:function(){ build(); parallax(); },sfx:SFX};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',window.FleetScene.init);
  else window.FleetScene.init();
})();
