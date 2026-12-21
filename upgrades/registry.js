/* upgrades/registry.js — 可插拔升级区块注册表
 * 每个区块 = 一个独立文件。想删除某升级：删掉对应文件 + 在此移除条目即可；
 * 想临时调用某升级：在地址栏加 ?up=区块id（多个用逗号分隔）；
 * 想永久开/关：管理员面板 → 升级管理，或用 window.KUp.toggle(id)。
 * 注册表只描述"有哪些区块、默认是否开启"，不含任何业务逻辑。 */
(function () {
  'use strict';
  window.KUpReg = [
    /* ---------- 3D 动效区块 ---------- */
    { id: 'page3d',   name: '视图 3D 转场',   desc: '登录页/主页/管理后台切换时的 Z 轴景深翻转', file: 'upgrades/mod-page3d.js',   v: 4, on: true,  kind: 'fx' },
    { id: 'tile3d',   name: '入口卡 3D 翻牌', desc: '主页模块卡与阵营入口的立体翻入与悬浮',       file: 'upgrades/mod-tile3d.js',   v: 2, on: true,  kind: 'fx' },
    { id: 'card3d',   name: '卡牌 3D 倾斜',    desc: '图鉴/构筑卡片跟随鼠标的立体倾斜与光泽',      file: 'upgrades/mod-card3d.js',   v: 4, on: true,  kind: 'fx' },
    { id: 'scroll3d', name: '滚动 3D 入场',   desc: '内容随滚动从景深处翻入，带轻微视差',          file: 'upgrades/mod-scroll3d.js', v: 3, on: true,  kind: 'fx' },
    { id: 'nav3d',    name: '导航 3D 切入',   desc: '顶栏与侧边栏的切入切出立体动效',              file: 'upgrades/mod-nav3d.js',    v: 2, on: true,  kind: 'fx' },
    { id: 'btn3d',    name: '按钮 3D 反馈',   desc: '按钮按压回弹与高光扫过',                      file: 'upgrades/mod-btn3d.js',    v: 3, on: true,  kind: 'fx' },
    { id: 'modal3d',  name: '弹窗 3D 翻转',   desc: '详情弹窗从 3D 空间翻转进入',                  file: 'upgrades/mod-modal3d.js',  v: 2, on: true,  kind: 'fx' },
    { id: 'cursor3d', name: '光标 3D 光晕',   desc: '鼠标位置的柔和光晕跟随（低开销）',             file: 'upgrades/mod-cursor3d.js', v: 2, on: false, kind: 'fx' },
    { id: 'text3d',   name: '标题 3D 视差',   desc: '大标题随鼠标产生细微景深偏移',                 file: 'upgrades/mod-text3d.js',   v: 2, on: true,  kind: 'fx' },
    { id: 'extra3d',  name: '重磅 3D 特效',    desc: '深空推入、扇形展开、侧栏滑轨、按钮涟漪、滚动进度等十余种动效', file: 'upgrades/mod-extra3d.js', v: 3, on: true, kind: 'fx' },
    /* ---------- 功能区块 ---------- */
    { id: 'admincards', name: '管理员·卡牌编辑', desc: '按 ID 检索并编辑卡牌字段，改动本地覆盖，支持导出/还原', file: 'upgrades/mod-admincards.js', v: 1, on: true, kind: 'fn' },
    { id: 'adminfx',    name: '管理员·升级管理', desc: '在管理后台集中开关所有升级区块',                       file: 'upgrades/mod-adminfx.js',    v: 1, on: true, kind: 'fn' },
    { id: 'polish',     name: '文案与细节打磨',   desc: '统一术语、补齐空状态与未完成提示',                     file: 'upgrades/mod-polish.js',     v: 2, on: true,  kind: 'fn' },
    { id: 'hoverpeek',  name: '卡牌悬浮预览',     desc: '缩略图悬浮时在旁边浮出完整大卡图与详细数值，不弹窗不挡点击', file: 'upgrades/mod-hoverpeek.js', v: 4, on: true, kind: 'fn' }
  ];
})();
