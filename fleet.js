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
  function hilite(off){
    var c=off===undefined?18:off;          // 高光带位置：正值偏右、负值偏左
    var p=(Math.sin(c*Math.PI/180)+1)/2*100;
    return 'linear-gradient(90deg,rgba(255,255,255,0) '+(p-13).toFixed(1)+'%,rgba(255,255,255,.12) '+(p-4).toFixed(1)+'%,rgba(255,255,255,.19) '+p.toFixed(1)+'%,rgba(255,255,255,.11) '+(p+4).toFixed(1)+'%,rgba(255,255,255,0) '+(p+13).toFixed(1)+'%)';
  }
  var RUST_L='url(\'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27480%27 height=%27480%27%3E%3Cfilter id=%27r%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.018 0.04%27 numOctaves=%275%27 seed=%275%27 stitchTiles=%27stitch%27/%3E%3CfeColorMatrix type=%27matrix%27 values=%270 0 0 0 0.30 0 0 0 0 0.16 0 0 0 0 0.07 0 0 0 0.22 0%27/%3E%3C/filter%3E%3Crect width=%27480%27 height=%27480%27 filter=%27url(%23r)%27 opacity=%2760%27/%3E%3C/svg%3E\')';
  var RUST='url(\'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27480%27 height=%27480%27%3E%3Cdefs%3E%3Cfilter id=%27r%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%270.018 0.04%27 numOctaves=%275%27 seed=%275%27 stitchTiles=%27stitch%27/%3E%3CfeColorMatrix type=%27matrix%27 values=%270 0 0 0 0.30 0 0 0 0 0.16 0 0 0 0 0.07 0 0 0 0.22 0%27/%3E%3C/filter%3E%3Cfilter id=%27b%27%3E%3CfeGaussianBlur stdDeviation=%2712%27/%3E%3C/filter%3E%3C/defs%3E%3Crect width=%27480%27 height=%27480%27 filter=%27url(%23r)%27 opacity=%2760%27/%3E%3C/svg%3E\')';
  var GRAIN='url(\'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27180%27 height=%27180%27%3E%3Cfilter id=%27g%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%279%27 numOctaves=%272%27 stitchTiles=%27stitch%27/%3E%3CfeColorMatrix type=%27saturate%27 values=%270%27/%3E%3C/filter%3E%3Crect width=%27180%27 height=%27180%27 filter=%27url(%23g)%27 opacity=%270.4%27/%3E%3C/svg%3E\')';

  // 轴沿 Y 的圆柱（竖管 / 横管经 rotateZ / 法兰短粗环）。cap=false 不画端盖（贯穿管两端伸出屏幕）
  function cylY(r,len,n,base,cap,off,tex,dy){
    off=off===undefined?18:off;
    dy=dy||0;
    var w=2*Math.PI*r/n+2.6, dA=360/n, s='';
    for(var i=0;i<n;i++){
      var a=i*dA;
      var bg=stripGrad(base,a,dA,off);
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
    var LX=Math.round(SB+40), RX=Math.round(W-40);
    var corridor=RX-LX;
    var contentW=Math.min(1120,corridor-130);
    var root=document.documentElement;
    if(window.innerWidth>=1340) root.style.setProperty('--fleet-corridor',contentW+'px');
    else root.style.removeProperty('--fleet-corridor');
    var GBodyX=RX-58;                         // 右表球鼓腔体中心 x（串联在旁通竖管上，左移避免与主管穿模）
        var valveY=Math.round(H*0.40);
    var gaugeY=Math.round(H*0.467);
    var beaconY=Math.round(H*0.355);
    var flanges=[0.14,0.52,0.86].map(function(f){ return Math.round(H*f); });

    // 平滑管体：整根一根 div，连续圆柱渐变 + 中央高光 + 环向焊缝 + 锈蚀/颗粒做旧 + 环境投影
    var WELD='repeating-linear-gradient(0deg,transparent 0 238px,rgba(0,0,0,.30) 238px 240px,rgba(255,255,255,.14) 240px 241.5px,transparent 241.5px 262px)';
    // 锈蚀斑（低频棕褐污渍）+ 细颗粒（高频噪点），multiply 叠加 → 金属做旧不塑料
    function texPos(left,top){
      var rx=-(((left%480)+480)%480), ry=-(((top%480)+480)%480);
      var gx=-(((left%180)+180)%180), gy=-(((top%180)+180)%180);
      return '0 0,'+rx+'px '+ry+'px,'+gx+'px '+gy+'px';
    }
    function pipeDiv(x,y,len,r,base,horiz,weld,off){
      return '<div class="pipe3'+(horiz?' h':'')+'" style="left:'+x+'px;top:'+y+'px;width:'+(2*r)+'px;height:'+len+'px;'+
        'margin-left:'+(-r)+'px;margin-top:'+(-len/2)+'px;'+
        'background:'+hilite(off)+','+RUST+','+GRAIN+','+(weld?WELD+',':'')+cylBG(base,off===undefined?18:off)+';'+
        'background-blend-mode:normal,multiply,multiply,'+(weld?'normal,':'')+'normal;'+
        'background-position:'+texPos(x-r,y-len/2)+','+(weld?'0 0,':'')+'0 0;'+
        'box-shadow:inset 0 0 0 1px rgba(0,0,0,.25),0 0 20px rgba(0,0,0,.38)"></div>';
    }
    // 贯穿竖管：单根整长 div（平面渐变无 3D 面片，超长不丢画），带环向焊缝
    function VFull(x,r,base){ return pipeDiv(x,H/2,H+60,r,base,false,true); }
    function Hp(x,y,len,r,base){ return pipeDiv(x,y,len,r,base,true); }
    // 法兰：真 3D 短粗套环（cylY 与主管同轴，非正对玩家的平面贴片）+ 6 颗沿圆周朝外的螺栓 + 上下端盖
    function flangeHTML(x,y,off){
      var s='<div class="pipe3" style="left:'+x+'px;top:'+y+'px">';
      // 扁平圆柱垫片：薄壁圆柱 + 上下端盖封口（中间不悬空），再叠两道薄凸缘
      s+=cylY(22,13,32,104,'both',off,true,0);        // 主体（封口中空）
      s+=cylY(25,5,32,112,false,off,true,9.5);        // 下凸缘
      s+=cylY(25,5,32,112,false,off,true,-9.5);       // 上凸缘
      for(var i=0;i<8;i++){
        var a=11+i*45; // 错开 11°，避免螺栓压在明暗交界
        s+='<i class="seg flange-bolt" style="transform:rotateY('+a+'deg) translateZ(22px)"></i>';
      }
      return s+'</div>';
    }
    // 弯管：四分之一圆环 div（与直管共用同一套渐变/锈蚀/颗粒背景 + 径向 mask 掏空），
    // 颜色质感与直管完全一致，真正"一根管子弯过去"，无球头、无色差、无实心楔块
    function bend(cx,cy,r,R,base,corner,side){
      var D=R+r, left=0, top=0, rad='', mx='', my='';
      if(corner==='TR'){ left=cx-D; top=cy;   rad='border-bottom-left-radius:100%;';  mx='100%'; my='0'; }
      if(corner==='TL'){ left=cx;   top=cy;   rad='border-bottom-right-radius:100%;'; mx='0';    my='0'; }
      if(corner==='BL'){ left=cx;   top=cy-D; rad='border-top-right-radius:100%;';    mx='0';    my='100%'; }
      if(corner==='BR'){ left=cx-D; top=cy-D; rad='border-top-left-radius:100%;';     mx='100%'; my='100%'; }
      var mask='radial-gradient(circle '+D+'px at '+mx+' '+my+',transparent '+(R-r)+'px,#000 '+(R-r+1)+'px)';
      /* 高光沿管轴走：以弯心为圆心的柔和环状亮带（贴在管中线半径 R 上），管体本身为径向明暗，边缘压暗 */
      /* 管体径向明暗：中间亮、内外缘暗，亮度基准与主管 cylBG 一致 */
      var body='radial-gradient(circle '+D+'px at '+mx+' '+my+',#6f736b 0%,#5c605a 48%,#3c3f39 80%,#232620 100%)';
      var spec='radial-gradient(circle '+D+'px at '+mx+' '+my+',transparent '+(R-10)+'px,'+
        'rgba(255,255,255,.10) '+(R-2)+'px,rgba(255,255,255,.035) '+(R+4)+'px,'+
        'rgba(0,0,0,.20) '+(R+8)+'px,transparent '+(R+12)+'px)';
      /* 内外侧不对称压暗：side=-1 左管（外侧在左），side=1 右管（外侧在右）→ 左右镜像对称 */
      var wrap=(side<0)?'linear-gradient(90deg,rgba(0,0,0,.34),rgba(0,0,0,0) 62%)'
                       :'linear-gradient(270deg,rgba(0,0,0,.34),rgba(0,0,0,0) 62%)';
      return '<div class="pipe3" style="left:'+left+'px;top:'+top+'px;width:'+D+'px;height:'+D+'px;'+rad+
        'background:'+wrap+','+body+','+spec+','+RUST+','+GRAIN+';background-blend-mode:normal,normal,normal,multiply,multiply;'+
        'background-position:0 0,0 0,0 0,'+texPos(left,top)+','+texPos(left,top)+';'+
        '-webkit-mask:'+mask+';mask:'+mask+'"></div>';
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
    function sidePipe(x,dir){
      var out=64*dir, R=26, s='';
      var off=(dir<0)?18:-18;   /* 左管亮带偏右(靠内容)，右管亮带偏左(靠内容) → 左右镜像 */
      var yA=Math.round(H*0.18), yB=Math.round(H*0.30), yC=Math.round(H*0.62), yD=Math.round(H*0.78);
      s+=vRun(x,-30,yA-R+2,17,116,false,off);
      s+=jog(x,x+out,yA,17,116,R,off,dir);
      s+=vRun(x+out,yA+R-2,yB-R+2,17,116,false,off);
      s+=jog(x+out,x,yB,17,116,R,off,dir);
      s+=vRun(x,yB+R-2,yC-R+2,17,116,false,off);
      s+=jog(x,x+out,yC,17,116,R,off,dir);
      s+=vRun(x+out,yC+R-2,yD-R+2,17,116,false,off);
      s+=jog(x+out,x,yD,17,116,R,off,dir);
      s+=vRun(x,yD+R-2,H+30,17,116,false,off);
      return s;
    }

    scene=document.createElement('div'); scene.className='fleet-scene';
    var html='<div class="rig" id="fRig"><div class="fleet-glow"></div>';

    /* ===== 左侧：折弯竖管 + 法兰 + 手轮 ===== */
    html+=sidePipe(LX,-1);
    flanges.forEach(function(y){ html+=flangeHTML(LX,y,18); }); // 三处法兰均在未折弯的基线竖段上
    html+=Hp(LX+28,valveY,36,6,116);                          // 固定套管：插进主管，伸缩杆尾端始终插在其中
    html+='<div class="fleet-device" style="left:'+(LX-14)+'px;top:'+(valveY-52)+'px">'+
            '<button class="valve" id="fValve" title="上下拖动拧动阀门" aria-label="拧动阀门">'+wheelHTML()+'</button></div>';

    /* ===== 右侧：折弯竖管 + 法兰 + 旁通管 + 球鼓压力表 + 警示灯 ===== */
    html+=sidePipe(RX,1);
    flanges.forEach(function(y){ html+=flangeHTML(RX,y,-18); });
    // 旁通管：主管→圆弧弯→上竖管→表背→下竖管→圆弧弯→主管（全程弯管无球头）
    html+=jog(RX,GBodyX,gaugeY-108,12,116,14,-18,1);
    html+=pipeDiv(GBodyX,(gaugeY-94+gaugeY-46)/2,(gaugeY-46)-(gaugeY-94),12,116,false,false,-18);
    html+=jogUp(RX,GBodyX,gaugeY+98,12,116,14,-18,1);
    html+=pipeDiv(GBodyX,(gaugeY+42+gaugeY+84)/2,(gaugeY+84)-(gaugeY+42),12,116,false,false,-18);
    // 球鼓压力表：腔体向右后方鼓起，表盘组 head 整体 rotateY 侧立；
    // 整体 translateZ(46px) 置于所有管体前方，连接竖管从表背接入 → 球鼓与主管不再同深度穿模
    html+='<div class="fleet-device" style="left:'+(GBodyX-70)+'px;top:'+(gaugeY-56)+'px;transform:translateZ(46px)">'+
            '<button class="gauge" id="fGauge" title="点击喷出蒸汽" aria-label="压力表，点击喷出蒸汽">'+
              '<span class="body"></span>'+
              '<span class="head"><span class="dial"></span><span class="needle" style="transform:rotate(-30deg)"></span><span class="pin"></span></span>'+
            '</button></div>';
    // 警示灯：贴在主管轴线上并压到主管之后（被管体完全遮住，不可点），只有红晕从管后透出
    html+='<div class="beacon" id="fBeacon" style="left:'+(RX-11)+'px;top:'+(beaconY-11)+'px;transform:translateZ(-34px)"><span class="bulb"></span></div>';
    html+='<div class="beacon-glow" id="fBeaconGlow" style="left:'+(RX-46)+'px;top:'+(beaconY-46)+'px"></div>';

    html+='</div>';
    scene.innerHTML=html;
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
