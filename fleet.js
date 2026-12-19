/* 舰队(FLOTILLA)总部场景 — 舰船引擎室的可互动装置 + Web Audio 音效
   纯前端，无外部音频文件。所有音效由 Web Audio 合成。 */
(function(){
  'use strict';
  var scene, soundOn = true, audioCtx = null;

  function AC(){
    if(!audioCtx){
      var C = window.AudioContext || window.webkitAudioContext;
      if(!C) return null;
      audioCtx = new C();
    }
    if(audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  // —— 基础音效合成器 ——
  function tone(freq, dur, type, vol, sweepTo, delay){
    if(!soundOn) return;
    var ac = AC(); if(!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var osc = ac.createOscillator(), g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if(sweepTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1,sweepTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(ac.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, hp, delay){
    if(!soundOn) return;
    var ac = AC(); if(!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var len = Math.floor(ac.sampleRate * dur);
    var buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for(var i=0;i<len;i++) d[i] = (Math.random()*2-1) * (1 - i/len);
    var src = ac.createBufferSource(); src.buffer = buf;
    var filt = ac.createBiquadFilter(); filt.type='bandpass'; filt.frequency.value = hp || 1200; filt.Q.value = 0.8;
    var g = ac.createGain(); g.gain.value = vol || 0.08;
    src.connect(filt); filt.connect(g); g.connect(ac.destination);
    src.start(t0);
  }
  var SFX = {
    valve: function(){ // 手轮阀门：金属摩擦 + 咔哒
      noise(0.28, 0.07, 900);
      tone(180, 0.22, 'sawtooth', 0.05, 120);
      tone(520, 0.05, 'square', 0.04, 300, 0.2);
    },
    ratchet: function(up){ // 拧动棘轮咔哒（连续拧动时每格触发）
      tone(up?720:560, 0.045, 'square', 0.035, up?520:400);
      noise(0.05, 0.03, 1800);
    },
    steam: function(){ // 喷蒸汽：白噪嘶嘶
      if(!soundOn) return;
      var ac = AC(); if(!ac) return;
      var t0 = ac.currentTime, len = Math.floor(ac.sampleRate*0.85);
      var buf = ac.createBuffer(1,len,ac.sampleRate), d = buf.getChannelData(0);
      for(var i=0;i<len;i++){ var env=Math.pow(1-i/len,1.5); d[i]=(Math.random()*2-1)*env; }
      var src=ac.createBufferSource(); src.buffer=buf;
      var f=ac.createBiquadFilter(); f.type='highpass'; f.frequency.value=1400;
      var g=ac.createGain(); g.gain.value=0.13;
      src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t0);
    },
    gauge: function(){ // 压力表指针：滴 + 机械回弹
      tone(880, 0.09, 'sine', 0.09, 620);
      tone(1240, 0.05, 'sine', 0.04, 900, 0.08);
    },
    beacon: function(on){ // 信号灯继电器
      if(on){ tone(320,0.06,'square',0.06,180); tone(660,0.12,'sine',0.05,880,0.05); }
      else { tone(280,0.08,'square',0.05,150); }
    },
    horn: function(){ // 舰笛
      tone(150,0.7,'sawtooth',0.08,140);
      tone(226,0.7,'sawtooth',0.05,210);
      tone(302,0.6,'sine',0.03,290);
    },
    click: function(){ tone(600,0.04,'square',0.05,400); }
  };

  function build(){
    scene = document.createElement('div');
    scene.className = 'fleet-scene';
    scene.innerHTML =
      // 上下钢梁 + 铆钉
      '<div class="struct steel-beam top"><div class="rivet-row" style="margin:5px 26px">' + rivets(20) + '</div></div>' +
      '<div class="struct steel-beam bottom"><div class="rivet-row" style="margin:5px 26px">' + rivets(20) + '</div></div>' +
      // 立体竖管道（椭圆顶盖 + 圆柱侧面 + 法兰）
      pipeHTML('left:30px;top:64px;bottom:96px') +
      pipeHTML('right:30px;top:64px;bottom:96px') +
      // 左上：立体红色手轮阀门
      '<div class="fleet-device" style="left:52px;top:84px">' +
        '<span class="ground"></span>' +
        '<button class="valve" id="fValve" title="上下拖动拧动阀门" aria-label="拧动阀门">' +
          '<span class="pipe-stem"></span><span class="stem-lip"></span>' +
          '<span class="body"></span><span class="wheel"></span>' +
          '<span class="spoke"></span><span class="spoke" style="--r:60deg;transform:translateZ(7px) rotate(60deg)"></span>' +
          '<span class="spoke" style="--r:120deg;transform:translateZ(7px) rotate(120deg)"></span><span class="hub"></span>' +
        '</button>' +
      '</div>' +
      // 右上：立体压力表 + 信号灯
      '<div class="fleet-device" style="right:56px;top:88px;gap:22px">' +
        '<span class="ground" style="width:120px"></span>' +
        '<button class="gauge" id="fGauge" title="点击喷出蒸汽" aria-label="压力表，点击喷出蒸汽">' +
          '<span class="case"></span><span class="face"></span><span class="glass"></span>' +
          '<span class="needle"></span><span class="pin"></span><span class="glabel">PRESS.</span>' +
        '</button>' +
        '<button class="beacon" id="fBeacon" title="切换信号灯" aria-label="切换信号灯">' +
          '<span class="cap"></span><span class="housing"></span><span class="lens"></span>' +
        '</button>' +
      '</div>';
    document.body.insertBefore(scene, document.body.firstChild);

    // 音效开关 + 提示
    var btn = document.createElement('button');
    btn.className = 'sound-toggle'; btn.id='fSound'; btn.title='开启/关闭音效'; btn.textContent='♪';
    document.body.appendChild(btn);
    var hint = document.createElement('div');
    hint.className='fleet-hint'; hint.textContent='舰队总部 · 上下拖拽拧阀门（凸出/缩回） · 点仪表喷蒸汽 · 点信号灯开关';
    document.body.appendChild(hint);

    // —— 互动绑定 ——
    var valve = document.getElementById('fValve');
    var rot = 0, lift = 0.5, dragging = false, startY = 0, startRot = 0, startLift = 0.5, lastTick = 0;
    // 阀门：上下拖拽 = 拧动；向上拧 → 阀体升高凸出，向下拧 → 缩回
    function applyValve(){
      valve.style.setProperty('--vr', rot + 'deg');
      valve.style.setProperty('--tz', (12 + lift*46) + 'px'); // 3D 抬升：越高越凸出
      valve.style.setProperty('--vs', (0.92 + lift*0.14));
      valve.classList.toggle('rise', lift > 0.62);
      valve.classList.toggle('sink', lift < 0.34);
    }
    applyValve();
    valve.addEventListener('pointerdown', function(e){
      dragging = true; startY = e.clientY; startRot = rot; startLift = lift;
      valve.setPointerCapture(e.pointerId); valve.classList.add('dragging');
    });
    valve.addEventListener('pointermove', function(e){
      if(!dragging) return;
      var dy = startY - e.clientY;               // 向上拖 = 正
      rot = startRot + dy * 1.6;                  // 旋转角度随拖动
      var nl = Math.max(0, Math.min(1, startLift + dy/160));
      if(Math.abs(nl - lift) > 0.02 || Math.abs(rot - startRot) > 8){
        lift = nl; applyValve();
      }
      var now = Date.now();
      if(now - lastTick > 70){ SFX.ratchet(dy>0); lastTick = now; }
    });
    function endDrag(e){
      if(!dragging) return;
      dragging = false; valve.classList.remove('dragging');
      // 轻点一下：转一格并切换升降状态
      if(Math.abs(e.clientY - startY) < 6){
        rot += 90; lift = lift > 0.5 ? 0.18 : 0.86;
        valve.style.transition='transform .35s cubic-bezier(.3,.8,.3,1)';
        applyValve(); SFX.valve(); swingGauge();
        setTimeout(function(){ valve.style.transition=''; }, 380);
      }
    }
    valve.addEventListener('pointerup', endDrag);
    valve.addEventListener('pointercancel', endDrag);

    var gauge = document.getElementById('fGauge');
    var needle = gauge.querySelector('.needle');
    function swingGauge(){
      var a = -52 + Math.random()*100;
      needle.style.transform = 'rotate(' + a + 'deg)';
      SFX.gauge();
      setTimeout(function(){ needle.style.transform='rotate(' + (-52 + Math.random()*40) + 'deg)'; }, 550);
    }
    // 压力表点击 → 指针猛摆 + 喷出一阵蒸汽
    gauge.addEventListener('click', function(){
      needle.style.transform='rotate(78deg)';
      SFX.gauge(); SFX.steam();
      var steam = document.createElement('div');
      steam.className='steam';
      for(var i=0;i<18;i++){
        var p=document.createElement('i');
        var ang = (-95 + Math.random()*70) * Math.PI/180;   // 向左上方喷
        var dist = 50 + Math.random()*90;
        p.style.setProperty('--dx', (Math.cos(ang)*dist) + 'px');
        p.style.setProperty('--dy', (Math.sin(ang)*dist - 20) + 'px');
        p.style.setProperty('--s', (24+Math.random()*26) + 'px');
        p.style.setProperty('--sc', (1.8+Math.random()*2.2));
        p.style.setProperty('--dur', (0.7+Math.random()*0.6) + 's');
        steam.appendChild(p);
      }
      gauge.appendChild(steam);
      setTimeout(function(){ steam.remove(); }, 1500);
      setTimeout(function(){ needle.style.transform='rotate(' + (-52+Math.random()*30) + 'deg)'; }, 700);
    });

    var beacon = document.getElementById('fBeacon');
    beacon.addEventListener('click', function(){
      var on = beacon.classList.toggle('on');
      SFX.beacon(on);
    });
    // 默认点亮，营造"会发光的舰队"
    beacon.classList.add('on');
    // 缓慢呼吸式闪烁
    setInterval(function(){
      if(beacon.classList.contains('on')){
        beacon.style.filter='drop-shadow(0 6px 10px rgba(0,0,0,.7)) brightness(' + (0.86+Math.random()*0.14) + ')';
      }
    }, 700);

    btn.addEventListener('click', function(){
      soundOn = !soundOn;
      btn.textContent = soundOn ? '♪' : '×';
      btn.style.opacity = soundOn ? '1' : '.6';
      if(soundOn) SFX.click();
    });

    // 鸣笛：进入主界面时轻鸣一次（需用户手势后才发声，这里静默尝试）
    document.addEventListener('click', function once(){
      document.removeEventListener('click', once);
    });
  }

  function rivets(n){ var s=''; for(var i=0;i<n;i++) s+='<span class="rivet"></span>'; return s; }
  function pipeHTML(pos){
    var bands='';
    for(var i=0;i<5;i++) bands += '<span class="band" style="top:'+(i*16+9)+'%"></span>';
    return '<div class="struct pipe" style="'+pos+'"><span class="side"></span><span class="lip"></span>'+bands+'</div>';
  }

  // 视差：鼠标移动时场景轻微位移，营造立体纵深
  function parallax(){
    if(window.matchMedia('(max-width:700px)').matches) return;
    document.addEventListener('mousemove', function(e){
      if(!scene) return;
      var x = (e.clientX / window.innerWidth - .5) * 8;
      var y = (e.clientY / window.innerHeight - .5) * 6;
      scene.style.transform = 'translate(' + (-x) + 'px,' + (-y) + 'px)';
    });
  }

  window.FleetScene = { init: function(){ build(); parallax(); }, sfx: SFX };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', window.FleetScene.init);
  else window.FleetScene.init();
})();
