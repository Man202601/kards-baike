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
  function cylBGv(base){
    var stops=[];
    for(var i=0;i<=14;i++){
      var a=-90+i*(180/14);
      var pos=((Math.sin(a*Math.PI/180)+1)/2*100).toFixed(2);
      stops.push(shadeColor(base,stripV(a,18))+' '+pos+'%');
    }
    return 'linear-gradient(180deg,'+stops.join(',')+')';
  }
  function hilite(off){
    var c=off===undefined?18:off;          // 高光带位置：正值偏右、负值偏左
    var p=(Math.sin(c*Math.PI/180)+1)/2*100;
    return 'linear-gradient(90deg,rgba(255,255,255,0) '+(p-13).toFixed(1)+'%,rgba(255,255,255,.12) '+(p-4).toFixed(1)+'%,rgba(255,255,255,.19) '+p.toFixed(1)+'%,rgba(255,255,255,.11) '+(p+4).toFixed(1)+'%,rgba(255,255,255,0) '+(p+13).toFixed(1)+'%)';
  }
  var RUST_L='url(\'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27480%27 height=%27480%27%3E%3Cfilter id=%27r%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.018 0.04%27 numOctaves=%275%27 seed=%275%27 stitchTiles=%27stitch%27/%3E%3CfeColorMatrix type=%27matrix%27 values=%270 0 0 0 0.30 0 0 0 0 0.16 0 0 0 0 0.07 0 0 0 0.22 0%27/%3E%3C/filter%3E%3Crect width=%27480%27 height=%27480%27 filter=%27url(%23r)%27 opacity=%2760%27/%3E%3C/svg%3E\')';
  var RUST='url(\'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27480%27 height=%27480%27%3E%3Cfilter id=%27r%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.018 0.04%27 numOctaves=%275%27 seed=%275%27 stitchTiles=%27stitch%27/%3E%3CfeColorMatrix type=%27matrix%27 values=%270.10 0 0 0 0.17 0.09 0 0 0 0.16 0.07 0 0 0 0.14 0 0 0 0 0.10%27/%3E%3C/filter%3E%3Crect width=%27480%27 height=%27480%27 filter=%27url(%23r)%27/%3E%3C/svg%3E\')';
  var GRAIN='url(\'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2764%27 height=%2764%27%3E%3Cfilter id=%27g%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%279%27 numOctaves=%272%27 stitchTiles=%27stitch%27/%3E%3CfeColorMatrix type=%27saturate%27 values=%270%27/%3E%3C/filter%3E%3Crect width=%2764%27 height=%2764%27 filter=%27url(%23g)%27 opacity=%270.32%27/%3E%3C/svg%3E\')';

  // 轴沿 Y 的圆柱（竖管 / 横管经 rotateZ / 法兰短粗环）。cap=false 不画端盖（贯穿管两端伸出屏幕）
  function cylY(r,len,n,base,cap,off,tex,dy,flat){
    off=off===undefined?18:off;
    dy=dy||0;
    var w=2*Math.PI*r/n+2.6, dA=360/n, s='';
    for(var i=0;i<n;i++){
      var a=i*dA;
      var bg=flat?shadeColor(base,stripV(a+dA/2,off)):stripGrad(base,a,dA,off);
      var bm='normal';
      if(tex){ bg=RUST+','+bg; bm='multiply,normal'; }
      s+='<i class="seg" style="width:'+w+'px;height:'+len+'px;margin-left:'+(-w/2)+'px;margin-top:'+(-len/2+dy)+'px;transform:rotateY('+a+'deg) translateZ('+r+'px);background:'+bg+';background-blend-mode:'+bm+'"></i>';
    }
    if(cap){
      // 端盖：扁椭圆封口（颜色随底色），把管子与法兰之间的空隙封死 → 扁平圆柱实心垫片
      var rc=r*0.94, ch=rc*0.30;
      var capHi='linear-gradient(180deg,'+shadeColor(base,1.12)+','+shadeColor(base,0.72)+')';
      var capLo='linear-gradient(180deg,'+shadeColor(base,0.78)+','+shadeColor(base,0.46)+')';
      s+='<i class="seg" style="width:'+(2*rc)+'px;height:'+ch+'px;margin-left:'+(-rc)+'px;margin-top:'+(-ch/2+dy+len/2)+'px;transform:rotateX(90deg) translateZ('+(len/2)+'px);border-radius:50%;background:'+capHi+';border:1px solid #141615"></i>';
      if(cap==='both'){
        s+='<i class="seg" style="width:'+(2*rc)+'px;height:'+ch+'px;margin-left:'+(-rc)+'px;margin-top:'+(-ch/2+dy-len/2)+'px;transform:rotateX(90deg) translateZ(-'+(len/2)+'px);border-radius:50%;background:'+capLo+';border:1px solid #141615"></i>';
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
    return '<span class="stem">'+cylY(4.5,56,18,116,false)+'</span>'+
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
    var MARGIN=104;                                  // 管道离屏幕边缘的余量（保证外拐 64px 不出屏）
    var LX=Math.round(SB+MARGIN), RX=Math.round(W-MARGIN);
    var corridor=RX-LX;
    var contentW=Math.min(1120,corridor-130);
    var root=document.documentElement;
    if(window.innerWidth>=1340) root.style.setProperty('--fleet-corridor',contentW+'px');
    else root.style.removeProperty('--fleet-corridor');
    var GBodyX=RX-100;
    var GBx=GBodyX+64;          // 旁通竖管轴线：走在球盘右侧外缘（不被球体遮挡）                         // 右表球鼓腔体中心 x（串联在旁通竖管上，左移避免与主管穿模）
        var valveY=Math.round(H*0.31);
    var gaugeY=Math.round(H*0.50);
    var beaconY=Math.round(H*0.62);
    var flanges=[0.10,0.46,0.80].map(function(f){ return Math.round(H*f); });

    // 平滑管体：整根一根 div，连续圆柱渐变 + 中央高光 + 环向焊缝 + 锈蚀/颗粒做旧 + 环境投影
    var WELD='repeating-linear-gradient(0deg,transparent 0 238px,rgba(0,0,0,.30) 238px 240px,rgba(255,255,255,.14) 240px 241.5px,transparent 241.5px 262px)';
    // 锈蚀斑（低频棕褐污渍）+ 细颗粒（高频噪点），multiply 叠加 → 金属做旧不塑料
    function texPos(left,top){
      var rx=-(((left%480)+480)%480), ry=-(((top%480)+480)%480);
      var gx=-(((left%180)+180)%180), gy=-(((top%180)+180)%180);
      return '0 0,'+rx+'px '+ry+'px,'+gx+'px '+gy+'px';
    }
    /* 全站统一管件材质：圆柱渐变(cylBG) + 固定强度做旧(RUST/GRAIN)，
       主管/弯管/法兰/接头全部调用它 → 颜色与做旧完全一致，无接缝色差 */
    var PIPE_BASE=124;
    function pipeMat(left,top,base,off){
      var b=base===undefined?PIPE_BASE:base;
      var o=off===undefined?18:off;
      /* 立体管壁着色：轮廓光(亮边) + 窄高光带 + 暗侧 + 圆柱渐变 + 做旧 → 读起来是圆管不是贴片 */
      var rim=(o>0)
        ? 'linear-gradient(270deg,rgba(255,244,220,.16) 0%,rgba(255,244,220,0) 9%),linear-gradient(90deg,rgba(0,0,0,.42) 0%,rgba(0,0,0,0) 16%)'
        : 'linear-gradient(90deg,rgba(255,244,220,.16) 0%,rgba(255,244,220,0) 9%),linear-gradient(270deg,rgba(0,0,0,.42) 0%,rgba(0,0,0,0) 16%)';
      var spec='linear-gradient(90deg,rgba(255,255,255,0) 30%,rgba(255,255,255,.10) 42%,rgba(255,255,255,.26) '+
        (o>0?'66%':'34%')+',rgba(255,255,255,.08) '+(o>0?'76%':'44%')+',rgba(255,255,255,0) 88%)';
      return 'background:'+rim+','+spec+','+RUST+','+GRAIN+','+cylBG(b,o)+';'+
             'background-blend-mode:normal,normal,multiply,multiply,normal;'+
             'background-position:0 0,0 0,'+texPos(left,top)+','+texPos(left,top)+',0 0;';
    }
    function pipeDiv(x,y,len,r,base,horiz,weld,off){
      var left=x, top=y;   /* 用基准轴 + margin 居中（不可再减半，否则整根管会偏移半个身长） */
      var bg='background:'+hilite(off)+','+RUST+','+GRAIN+','+cylBG(base,off===undefined?18:off)+';'+
        'background-blend-mode:normal,multiply,multiply,normal;'+
        'background-position:0 0,'+texPos(x-r,top)+','+texPos(x-r,top)+',0 0;';
      if(weld) bg='background:'+hilite(off)+','+RUST+','+GRAIN+','+WELD+','+cylBG(base,off===undefined?18:off)+';'+
        'background-blend-mode:normal,multiply,multiply,normal,normal;'+
        'background-position:0 0,'+texPos(left,top)+','+texPos(left,top)+',0 0,0 0;';
      return '<div class="pipe3'+(horiz?' h':'')+'" style="left:'+left+'px;top:'+top+'px;width:'+(2*r)+'px;height:'+len+'px;'+
        'margin-left:'+(-r)+'px;margin-top:'+(-len/2)+'px;'+bg+
        'box-shadow:0 0 20px rgba(0,0,0,.38)"></div>';
    }
    // 贯穿竖管：单根整长 div（平面渐变无 3D 面片，超长不丢画），带环向焊缝
    function VFull(x,r,base){ return pipeDiv(x,H/2,H+60,r,base,false,true); }
    function Hp(x,y,len,r,base){ return pipeDiv(x,y,len,r,base,true); }
    // 法兰：真 3D 短粗套环（cylY 与主管同轴，非正对玩家的平面贴片）+ 6 颗沿圆周朝外的螺栓 + 上下端盖
    function flangeHTML(x,y,off){
      /* 扁圆柱卡箍：与主管共用 pipeMat → 颜色/做旧完全一致；
         螺栓为从侧壁凸出的立柱铆钉（轴向与管道一致） */
      var R=28, H=19;
      var left=x-R, top=y-H/2;
      var collar='<div class="pipe3" style="left:'+left+'px;top:'+top+'px;width:'+(2*R)+'px;height:'+H+'px;'+
        pipeMat(left,top,PIPE_BASE,off)+
        'border-radius:3px;box-shadow:inset 0 1px 1px rgba(255,255,255,.14),inset 0 -2px 3px rgba(0,0,0,.38),'+
        '0 4px 9px rgba(0,0,0,.5)"></div>';
      /* 螺钉：正面 5 颗六角头，围绕管道成环排列，轴向与管道一致（朝观众凸出） */
      var rx=19, ry=5.6, heads=[], shadows=[];
      [18,90,162,234,306].forEach(function(a){
        var ang=a*Math.PI/180;
        var bx=x+rx*Math.cos(ang), by=y+ry*Math.sin(ang);
        var px=((bx-(x-R))/(2*R)*100).toFixed(1)+'%';
        var py=((by-(y-H/2))/H*100).toFixed(1)+'%';
        heads.push('radial-gradient(circle 2.9px at '+px+' '+py+',#d2d7cf 0 28%,#93988f 50%,#4d514a 74%,#262923 82%,transparent 86%)');
        shadows.push('radial-gradient(circle 4.4px at '+px+' '+py+',rgba(0,0,0,.55) 0 42%,rgba(0,0,0,0) 68%)');
      });
      var bolts='<div class="pipe3" style="left:'+(x-R)+'px;top:'+(y-H/2)+'px;width:'+(2*R)+'px;height:'+H+'px;'+
        'background-image:'+shadows.join(',')+';background-size:'+(2*R)+'px '+H+'px"></div>'+
        '<div class="pipe3" style="left:'+(x-R)+'px;top:'+(y-H/2)+'px;width:'+(2*R)+'px;height:'+H+'px;'+
        'background-image:'+heads.join(',')+';background-size:'+(2*R)+'px '+H+'px"></div>';
      return collar+bolts;
    }
    // 弯管：四分之一圆环 div（与直管共用同一套渐变/锈蚀/颗粒背景 + 径向 mask 掏空），
    // 颜色质感与直管完全一致，真正"一根管子弯过去"，无球头、无色差、无实心楔块
    function bend(cx,cy,r,R,base,corner,side){
      /* 弯管：环形本体，横截面明暗与主管 cylBG 完全同基准（中线最亮、两侧渐暗），
         不加任何额外压暗 → 与直管交接处无黑边、无色差 */
      var D=R+r, mx,my,left,top;
      if(corner==='TR'){ mx='100%'; my='0'; left=cx-D; top=cy; }
      else if(corner==='TL'){ mx='0'; my='0'; left=cx; top=cy; }
      else if(corner==='BL'){ mx='0'; my='100%'; left=cx; top=cy-D; }
      else { mx='100%'; my='100%'; left=cx-D; top=cy-D; }
      var cross='radial-gradient(circle '+D+'px at '+mx+' '+my+','+
        'rgba(0,0,0,0) '+(R-r-1)+'px,'+
        shadeColor(base,0.74)+' '+(R-r)+'px,'+
        shadeColor(base,1.00)+' '+(R-r+3)+'px,'+
        shadeColor(base,1.12)+' '+(R+1)+'px,'+
        shadeColor(base,0.90)+' '+(R+5)+'px,'+
        shadeColor(base,0.72)+' '+(R+r)+'px,'+
        'rgba(0,0,0,0) '+(R+r+1)+'px)';
      var m1='radial-gradient(circle '+D+'px at '+mx+' '+my+',transparent 0 '+(R-r)+'px,#000 '+(R-r+1)+'px)';
      var m2='radial-gradient(circle '+D+'px at '+mx+' '+my+',#000 0 '+(R+r)+'px,transparent '+(R+r+1)+'px)';
      var mask=m1+','+m2;
      return '<div class="pipe3" style="left:'+left+'px;top:'+top+'px;width:'+D+'px;height:'+D+'px;'+
        'background:'+cross+','+RUST+','+GRAIN+';background-blend-mode:normal,multiply,multiply;'+
        'background-position:0 0,'+texPos(left,top)+','+texPos(left,top)+';'+
        '-webkit-mask-image:'+mask+';-webkit-mask-composite:source-in;'+
        'mask-image:'+mask+';mask-composite:intersect"></div>';
    }
    function jog(x0,x1,y,r,base,R,off,side){
      R=R||26;
      var s=(x1>x0)?1:-1;
      return bend(x0+s*R,y-R,r,R,base,s>0?'TR':'TL',side)+
             Hp((x0+s*R+x1-s*R)/2,y,Math.abs(x1-x0)-2*R+4,r,base,false,off)+
             bend(x1-s*R,y+R,r,R,base,s>0?'BL':'BR',side);
    }
    // 向上折版本：末端竖管从弯头向上走（压力表下侧接入表背）
    function jogUp(x0,x1,y,r,base,R,off,side){
      R=R||26;
      var s=(x1>x0)?1:-1;
      return bend(x0+s*R,y-R,r,R,base,s>0?'TR':'TL',side)+
             Hp((x0+s*R+x1-s*R)/2,y,Math.abs(x1-x0)-2*R+4,r,base,false,off)+
             bend(x1-s*R,y-R,r,R,base,s>0?'TL':'TR',side);
    }
    // 折弯管路：长竖直段 + 圆弧弯管（Z 形，只向屏幕外侧弯，内容走廊不被侵入）
    function vRun(x,y0,y1,r,base,weld,off){ return pipeDiv(x,(y0+y1)/2,(y1-y0),r,base,false,weld===undefined?true:weld,off); }
    function branch(x,x2,y,r,base,R,dir){
      /* 从主管拐出的短支管：一个圆弧弯头 + 水平短管 + 端盖 */
      var sgn=(x2>x)?1:-1;
      var arc=bend(x+sgn*R,y-R,r,R,base,sgn>0?'TR':'TL',dir);
      var len=Math.abs(x2-x)-R;
      var mid=x+sgn*(R+len/2);
      var cap=pipeDiv(x2,y,3,r+2,base,false,false,sgn>0?18:-18);
      return arc+Hp(mid,y,len,r,base,false,sgn>0?18:-18)+cap;
    }
    /* 透视补偿：抬离墙面(translateZ)会被透视放大并向外扩，按比例拉回指定基准线 */
    function perspPos(x,y,z){
      var OX=window.innerWidth*0.5, OY=window.innerHeight*0.46, k=1100/(1100-z);
      return [Math.round(OX+(x-OX)/k), Math.round(OY+(y-OY)/k)];
    }
    /* 立柱装配：整体倾斜（参考图非垂直）、沿法线离墙（高于桌面感）、法兰规律等距分布 */
    function pipeColumn(x,dir,tilt,withBend){
      var r=20, R=25, out='';
      /* 法兰：沿柱高等距（规律分布） */
      var n=Math.max(4,Math.round((H-120)/150)), y0=Math.round(H*0.06), y1=Math.round(H*0.94);
      var step=(y1-y0)/(n-1), off=dir<0?18:-18;
      for(var i=0;i<n;i++){ out+=flangeHTML(0,Math.round(y0+step*i),off); }
      if(withBend){
        /* 左柱：明确折弯一段（先直后外拐再直），像参考图那样有明显弯折 */
        var yB=Math.round(H*0.44), jogOut=38*dir;
        out+='<div class="pipe3" style="left:'+(-r)+'px;top:-40px;width:'+(2*r)+'px;height:'+(yB+40)+'px;margin-left:'+(-r)+'px;margin-top:'+(-(yB+40)/2)+'px;'+
             pipeMat(-r,-(yB+40)/2,PIPE_BASE,off)+'box-shadow:0 0 26px rgba(0,0,0,.5)"></div>';
        out+=jog(0,jogOut,yB,r,PIPE_BASE,30,off,dir);
        out+='<div class="pipe3" style="left:'+(jogOut-r)+'px;top:'+(yB-14)+'px;width:'+(2*r)+'px;height:'+(H+40-yB)+'px;margin-left:'+(-r)+'px;margin-top:'+(-(H+40-yB)/2)+'px;'+
             pipeMat(jogOut-r,(yB-14)-(H+40-yB)/2,PIPE_BASE,off)+'box-shadow:0 0 26px rgba(0,0,0,.5)"></div>';
      }else{
        out+='<div class="pipe3" style="left:'+(-r)+'px;top:-40px;width:'+(2*r)+'px;height:'+(H+80)+'px;margin-left:'+(-r)+'px;margin-top:'+(-(H+80)/2)+'px;'+
             pipeMat(-r,-(H+80)/2,PIPE_BASE,off)+'box-shadow:0 0 26px rgba(0,0,0,.5)"></div>';
      }
      /* 装配组：倾斜 + 抬离墙面（translateZ）→ 明显高于桌面 */
      var pc=perspPos(x,0,28);
      return '<div class="pipecol" style="left:'+pc[0]+'px;top:'+pc[1]+'px;width:0;height:'+H+'px;transform:translateZ(28px) rotateZ('+tilt+'deg);transform-origin:50% 0">'+
             out+'</div>';
    }

    /* ===== 参考图道具组：全部带 3D 透视与投影，紧贴两侧立柱 ===== */
    function propsHTML(){
      /* 道具跟随倾斜后的立柱轴线（左边下端向左、右边下端向右） */
      var TL=4, TR=-3.5, Z=28;
      var pcL=perspPos(LX,0,Z), pcR=perspPos(RX,0,Z);
      function axisL(y){ return pcL[0]+Math.tan(TL*Math.PI/180)*y; }
      function axisR(y){ return pcR[0]+Math.tan(TR*Math.PI/180)*y; }
      var o='';
      function at(cls,x,y,extra){ return '<div class="prop '+cls+'" style="left:'+Math.round(x)+'px;top:'+Math.round(y)+'px;'+(extra||'')+'"></div>'; }
      /* ---- 左列：随左柱轴线 ---- */
      o+=at('pcardback',axisL(6)-18,6);
      o+='<div class="prop pcounter" style="left:'+Math.round(axisL(118)-6)+'px;top:118px;transform:translateZ(10px)"><b>0</b><i>K</i><s>0</s></div>';
      o+='<div class="prop psphere" style="left:'+Math.round(axisL(H*0.285)-4)+'px;top:'+Math.round(H*0.285)+'px"><span class="ring"></span><span class="bolt"></span></div>';
      o+='<div class="prop ppistol" style="left:'+Math.round(axisL(H*0.545)-10)+'px;top:'+Math.round(H*0.545)+'px">'+
         '<span class="slide"></span><span class="grip"></span><span class="barrel"></span><span class="trigger"></span></div>';
      o+='<div class="prop prifle" style="left:'+Math.round(axisL(H*0.79)-12)+'px;top:'+Math.round(H*0.79)+'px">'+
         '<span class="barrel"></span><span class="muzzle"></span><span class="stock"></span><span class="grip"></span><span class="trigger"></span></div>';
      o+='<div class="prop pbullet" style="left:'+Math.round(axisL(H*0.775)+98)+'px;top:'+Math.round(H*0.775)+'px"><span class="case"></span><span class="tip"></span></div>';
      o+='<div class="prop pcounter" style="left:'+Math.round(axisL(H*0.885)-6)+'px;top:'+Math.round(H*0.885)+'px;transform:translateZ(10px)"><b>0</b><i>K</i><s>0</s></div>';
      /* ---- 右列：随右柱轴线 ---- */
      o+='<div class="prop pcluster" style="left:'+Math.round(axisR(0)+RX-150)+'px;top:2px">'+
         '<i style="left:26px;top:8px;width:16px;height:118px;transform:rotate(-24deg)"></i>'+
         '<i style="left:56px;top:0;width:14px;height:104px;transform:rotate(-16deg)"></i>'+
         '<i style="left:80px;top:14px;width:13px;height:92px;transform:rotate(-9deg)"></i></div>';
      o+='<div class="prop pbook" style="left:'+Math.round(axisR(0)-88)+'px;top:2px;transform:rotateZ(-7deg) rotateY(26deg) translateZ(6px)"><span class="pages"></span></div>';
      o+='<div class="prop pbook" style="left:'+Math.round(axisR(H*0.785)-96)+'px;top:'+Math.round(H*0.785)+'px;transform:rotateZ(9deg) rotateY(-24deg) translateZ(8px)"><span class="pages"></span></div>';
      o+='<div class="prop pbook grey" style="left:'+Math.round(axisR(H*0.885)-124)+'px;top:'+Math.round(H*0.885)+'px;transform:rotateZ(-14deg) rotateY(-18deg) translateZ(4px)"><span class="pages"></span></div>';
      return o;
    }
    /* 中心总部牌：按需求不做 */
    function centerHTML(){ return ''; }
    scene=document.createElement('div'); scene.className='fleet-scene';
    // 警示灯与红晕：置于 3D 场景之前的 2D 层（负 z 会被透视缩小偏移，故不放在 rig 内），
    // 精确压在主管轴线上 → 被管体完全遮住，只透出红晕
    var beaconLayer='<div class="beacon" id="fBeacon" style="left:'+(RX-8)+'px;top:'+(beaconY-8)+'px"><span class="bulb"></span></div>'+
      '<div class="beacon-glow" id="fBeaconGlow" style="left:'+(RX-52)+'px;top:'+(beaconY-52)+'px"></div>';
    var html='<div class="rig" id="fRig"><div class="fleet-glow"></div>';

    /* ===== 左侧：倾斜立柱（带折弯）+ 规律法兰 + 手轮 ===== */
    html+=pipeColumn(LX,-1,4,true);
    html+=Hp(LX+38,valveY,44,8,116);                          // 固定套管：插进主管，伸缩杆尾端始终插在其中
    html+='<div class="fleet-device" style="left:'+(LX-14)+'px;top:'+(valveY-52)+'px">'+
            '<button class="valve" id="fValve" title="上下拖动拧动阀门" aria-label="拧动阀门">'+wheelHTML()+'</button></div>';

    /* ===== 右侧：倾斜立柱 + 规律法兰 + 旁通管 + 球鼓压力表 + 警示灯 ===== */
    html+=pipeColumn(RX,1,-3.5,false);
    // 旁通管：主管→圆弧弯→上竖管→表背→下竖管→圆弧弯→主管（全程弯管无球头）
    html+=jog(RX,GBx,gaugeY-108,12,116,14,-18,1);
    html+=pipeDiv(GBx,(gaugeY-94+gaugeY-42)/2,(gaugeY-42)-(gaugeY-94),12,116,false,false,-18);
    html+=jogUp(RX,GBx,gaugeY+98,12,116,14,-18,1);
    html+=pipeDiv(GBx,(gaugeY+32+gaugeY+84)/2,(gaugeY+84)-(gaugeY+32),12,116,false,false,-18);
    // 上下接头（union）：压在表体之前，管路接入表体的位置一眼可见，不再像断在表盘后面
    html+='<div class="pipe3" style="left:'+(GBx-18)+'px;top:'+(gaugeY-48)+'px;width:36px;height:13px;'+
             pipeMat(GBx-18,gaugeY-48,PIPE_BASE,-18)+'border-radius:2px;box-shadow:0 2px 5px rgba(0,0,0,.5)"></div>';
    html+='<div class="pipe3" style="left:'+(GBx-18)+'px;top:'+(gaugeY+33)+'px;width:36px;height:13px;'+
             pipeMat(GBx-18,gaugeY+33,PIPE_BASE,-18)+'border-radius:2px;box-shadow:0 2px 5px rgba(0,0,0,.5)"></div>';
    // 球鼓压力表：腔体向右后方鼓起，表盘组 head 整体 rotateY 侧立；
    // 整体 translateZ(46px) 置于所有管体前方，连接竖管从表背接入 → 球鼓与主管不再同深度穿模
    html+='<div class="fleet-device" style="left:'+(GBodyX-70)+'px;top:'+(gaugeY-56)+'px;transform:translateZ(46px)">'+
            '<button class="gauge" id="fGauge" title="点击喷出蒸汽" aria-label="压力表，点击喷出蒸汽">'+
              '<span class="body"></span>'+
              '<span class="head"><span class="dial"></span><span class="needle" style="transform:rotate(-30deg)"></span><span class="pin"></span></span>'+
            '</button></div>';
    // 警示灯：贴在主管轴线上并压到主管之后（被管体完全遮住，不可点），只有红晕从管后透出

    html+=propsHTML()+centerHTML();
    html+='</div>';
    scene.innerHTML=beaconLayer+html;
    document.body.insertBefore(scene,document.body.firstChild);

    var btn=document.createElement('button');
    btn.className='sound-toggle'; btn.id='fSound'; btn.title='开启/关闭音效'; btn.textContent='♪';
    document.body.appendChild(btn);
    // 场景淡入：重建时也有柔和的 3D 过渡
    scene.style.opacity='0';
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ scene.style.opacity='1'; }); });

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

    // —— 警示灯：间歇双闪（纯装饰，藏于管后不可点击）——
    var beacon=document.getElementById('fBeacon');
    function blinkCycle(){
      beacon.classList.add('lit');
      setTimeout(function(){ beacon.classList.remove('lit'); },150);
      setTimeout(function(){ beacon.classList.add('lit'); },290);
      setTimeout(function(){ beacon.classList.remove('lit'); },440);
    }
    blinkTimer=setInterval(blinkCycle,4200); blinkCycle();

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
