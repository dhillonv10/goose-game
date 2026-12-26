/* CODE GOOSE — prop catalogue + decor recipes.
 * kinds:
 *  static : tile-aligned furniture (extruded 3/4 box). w,h in tiles, z = height px.
 *  wall   : mounted on the north wall above its tile; non-solid; drawn on the wall face.
 *  floor  : flat decal on the floor (rugs, nest, helipad); non-solid.
 *  dyn    : loose physics object (pushable and/or breakable). r = radius px.
 * detail shapes are drawn relative to the top face's top-left corner (negative y = upright parts).
 * front shapes are drawn relative to the front face's top-left corner.
 */
(function () {
  'use strict';
  const CG = (typeof window !== 'undefined' ? window : globalThis).CG;
  const U = CG.U, T = U.T;
  const P = (CG.PROPS = {});

  const PAPER = '#f7f4ea', STEEL = '#c9d2da', DSTEEL = '#8e9aa6', WOOD = '#b98b5e', DWOOD = '#7a5230';
  const SCREEN = '#7fb3d5', DARK = '#2f3640';

  function def(o) {
    const d = Object.assign({ w: 1, h: 1, z: 16, kind: 'static', tags: [], top: '#cccccc', place: 'wall', val: 0 }, o);
    if (d.solid === undefined) d.solid = d.kind === 'static';
    if (!d.side) d.side = U.shade(d.top, -0.28);
    if (d.kind === 'wall') d.place = 'north';
    if (d.kind === 'dyn') { d.r = d.r || 10; d.mass = d.mass || 1; }
    if (typeof d.tags === 'string') d.tags = d.tags.split(' ');
    P[d.id] = d;
    return d;
  }

  // ---------- drawing helpers shared with the renderer ----------
  const D = (CG.Draw = {});
  D.shadowRect = (ctx, x, y, w, h) => { ctx.fillStyle = 'rgba(30,20,10,0.16)'; ctx.fillRect(x + 3, y + 3, w, h); };
  D.box = (ctx, x, y, w, h, z, top, side, r) => {
    r = r === undefined ? 3 : r;
    if (z > 0) U.rr(ctx, x, y + h - z - 2, w, z + 2, r, side, 1, 1.2);
    U.rr(ctx, x, y - z, w, h, r, top, 1, 1.2);
  };
  D.monitor = (ctx, x, y, w, h, on) => {
    U.rr(ctx, x, y, w, h, 2, DARK, 1, 1);
    ctx.fillStyle = on === false ? '#223' : SCREEN; ctx.fillRect(x + 2, y + 2, w - 4, h - 5);
    ctx.fillStyle = '#555'; ctx.fillRect(x + w / 2 - 2, y + h, 4, 3);
  };
  D.wheel = (ctx, x, y, r) => U.ellipse(ctx, x, y, r, r * 0.8, '#333', 1, 1);

  const shapesBox = (ctx, x, y, d, p) => {
    D.box(ctx, x, y, d.w * T, d.h * T, d.z, d.top, d.side, d.round);
    if (d.front) { ctx.save(); ctx.translate(x, y + d.h * T - d.z); U.shape(ctx, d.front, 1); ctx.restore(); }
    if (d.detail) { ctx.save(); ctx.translate(x, y - d.z); U.shape(ctx, d.detail, 1.1); ctx.restore(); }
  };
  D.static = (ctx, p, t, world) => {
    const d = p.def, x = p.x, y = p.y;
    D.shadowRect(ctx, x, y, d.w * T, d.h * T);
    if (d.draw) d.draw(ctx, x, y, d.w * T, d.h * T, p, t, world);
    else shapesBox(ctx, x, y, d, p);
    if (p.state && p.state.on && d.onDraw) d.onDraw(ctx, x, y - d.z, d.w * T, d.h * T, p, t);
  };

  // ======================= FURNITURE =======================
  def({ id: 'desk', name: 'Desk', w: 2, z: 18, top: WOOD, station: true,
    detail: [['rr', 6, -12, 20, 15, 2, DARK, 1], ['r', 8, -10, 16, 10, SCREEN], ['r', 14, 3, 4, 3, '#555'], ['rr', 30, 10, 18, 7, 1, '#ddd', 1], ['r', 50, 4, 9, 11, PAPER, 1]] });
  def({ id: 'exec_desk', name: 'Executive Desk', w: 3, z: 20, top: '#6b3f22', station: true,
    detail: [['rr', 10, -12, 22, 15, 2, DARK, 1], ['r', 12, -10, 18, 10, SCREEN], ['rr', 40, 8, 22, 9, 1, '#2a1a0e', 1], ['p', [70, 14, 88, 14, 86, 8, 72, 8], '#c9a227', 1]] });
  def({ id: 'counter', name: 'Counter', w: 2, z: 20, top: '#e8e4dc', side: '#a9a49a',
    detail: [['r', 6, 8, 12, 8, PAPER, 1], ['c', 46, 14, 5, '#fff', 1]] });
  def({ id: 'reception_desk', name: 'Reception Desk', w: 3, z: 22, top: '#d7c3a5', side: '#8a6d4c', station: true,
    detail: [['rr', 8, -12, 20, 15, 2, DARK, 1], ['r', 10, -10, 16, 10, SCREEN], ['rr', 56, -12, 20, 15, 2, DARK, 1], ['r', 58, -10, 16, 10, SCREEN], ['r', 34, 8, 16, 10, PAPER, 1], ['c', 88, 18, 4, '#d9b84a', 1]],
    front: [['r', 0, 4, 96, 3, '#6d5338']] });
  def({ id: 'welcome_desk', name: 'Welcome Desk', w: 3, z: 22, top: '#f0e6d2', side: '#4f7d6a', station: true,
    detail: [['rr', 30, -12, 22, 15, 2, DARK, 1], ['r', 32, -10, 18, 10, SCREEN], ['c', 14, 14, 6, '#f4a6c0', 1], ['c', 80, 12, 5, '#93c47d', 1]],
    front: [['t', 'WELCOME', 48, 12, '#f0e6d2', 9]] });
  def({ id: 'nurse_station', name: 'Nurse Station', w: 3, h: 2, z: 22, top: '#e8e1d5', side: '#7d9bb5', station: true,
    detail: [['rr', 8, -10, 20, 15, 2, DARK, 1], ['r', 10, -8, 16, 10, SCREEN], ['rr', 66, -10, 20, 15, 2, DARK, 1], ['r', 68, -8, 16, 10, SCREEN], ['r', 36, 22, 9, 13, '#cc4125', 1], ['r', 46, 22, 9, 13, '#3d85c6', 1], ['r', 56, 22, 9, 13, '#6aa84f', 1], ['r', 12, 40, 18, 12, PAPER, 1]],
    front: [['r', 0, 6, 96, 3, '#5f7f9c']] });
  def({ id: 'workstation', name: 'Workstation', w: 2, z: 18, top: '#d9d9d9', station: true, light: 40,
    detail: [['rr', 4, -14, 26, 17, 2, DARK, 1], ['r', 6, -12, 22, 12, SCREEN], ['rr', 34, -14, 26, 17, 2, DARK, 1], ['r', 36, -12, 22, 12, SCREEN], ['rr', 18, 8, 26, 7, 1, '#eee', 1]] });
  def({ id: 'reading_desk', name: 'Reading Station', w: 2, z: 18, top: '#3a3f47', side: '#23272d', station: true, light: 56,
    detail: [['rr', 2, -16, 28, 19, 2, '#111', 1], ['r', 4, -14, 24, 14, '#c8d6e5'], ['l', 16, -12, 16, -3, '#556', 2], ['rr', 34, -16, 28, 19, 2, '#111', 1], ['r', 36, -14, 24, 14, '#c8d6e5'], ['c', 48, -8, 4, '#778', 0]] });
  def({ id: 'filing_cabinet', name: 'Filing Cabinet', z: 30, top: '#9aa3ab', side: '#7b848c',
    front: [['l', 3, 10, 29, 10, '#5d656c', 1], ['l', 3, 20, 29, 20, '#5d656c', 1], ['r', 13, 4, 6, 2, '#ddd'], ['r', 13, 14, 6, 2, '#ddd'], ['r', 13, 24, 6, 2, '#ddd']] });
  def({ id: 'bookshelf', name: 'Bookshelf', w: 2, z: 40, top: DWOOD, side: '#5c3b20',
    front: [['r', 4, 4, 6, 14, '#cc4125'], ['r', 11, 6, 5, 12, '#3d85c6'], ['r', 17, 3, 7, 15, '#6aa84f'], ['r', 26, 5, 5, 13, '#f1c232'], ['r', 33, 4, 8, 14, '#8e7cc3'], ['r', 43, 6, 6, 12, '#e69138'], ['r', 51, 3, 8, 15, '#45818e'], ['l', 2, 20, 62, 20, '#3e2814', 2], ['r', 6, 23, 8, 14, '#674ea7'], ['r', 16, 25, 6, 12, '#cc0000'], ['r', 24, 22, 9, 15, '#93c47d'], ['r', 40, 24, 7, 13, '#3d85c6'], ['r', 49, 23, 10, 14, '#f6b26b']] });
  def({ id: 'shelf', name: 'Supply Shelf', w: 2, z: 40, top: '#c0c6cc', side: '#9aa1a8',
    front: [['r', 4, 6, 16, 10, '#d9c4a0', 1], ['r', 24, 4, 14, 12, '#a6d0f0', 1], ['r', 42, 8, 18, 8, '#f6d55c', 1], ['l', 2, 19, 62, 19, '#7d848b', 2], ['r', 6, 24, 20, 12, '#ffffff', 1], ['r', 30, 22, 12, 14, '#93c47d', 1], ['r', 46, 26, 14, 10, '#d9c4a0', 1]] });
  def({ id: 'pharmacy_shelf', name: 'Pharmacy Shelving', w: 2, z: 42, top: '#e8e8e8', side: '#b9c4cf',
    front: [['r', 3, 4, 12, 9, '#f6a04d', 1], ['r', 17, 4, 12, 9, '#6fa8dc', 1], ['r', 31, 4, 12, 9, '#93c47d', 1], ['r', 45, 4, 14, 9, '#e06666', 1], ['r', 3, 17, 12, 9, '#ffe599', 1], ['r', 17, 17, 12, 9, '#c27ba0', 1], ['r', 31, 17, 12, 9, '#ffffff', 1], ['r', 45, 17, 14, 9, '#a4c2f4', 1], ['r', 3, 30, 56, 8, '#d9d9d9', 1]] });
  def({ id: 'display_shelf', name: 'Gift Display', w: 2, z: 30, top: '#f3e5d0', side: '#c9a77c',
    detail: [['c', 10, 8, 6, '#e06666', 1], ['rr', 22, -2, 12, 14, 3, '#b07d48', 1], ['c', 46, 10, 6, '#93c47d', 1], ['p', [52, 22, 60, 6, 62, 22], '#8e7cc3', 1]],
    front: [['r', 4, 8, 56, 3, '#b08a5a']] });
  def({ id: 'cabinet', name: 'Cabinet', w: 2, z: 22, top: '#e9e6df', side: '#c9c2b6',
    front: [['l', 32, 2, 32, 20, '#a49c90', 1], ['r', 27, 9, 2, 5, '#777'], ['r', 35, 9, 2, 5, '#777']] });
  def({ id: 'locker', name: 'Locker', z: 44, top: '#7fa6c9', side: '#5f86a9',
    front: [['l', 8, 6, 24, 6, '#3f668a', 1.5], ['l', 8, 10, 24, 10, '#3f668a', 1.5], ['l', 8, 14, 24, 14, '#3f668a', 1.5], ['r', 24, 24, 3, 6, '#ddd']] });
  def({ id: 'fridge', name: 'Fridge', z: 44, top: '#f2f2f2', side: '#d0d0d0',
    front: [['l', 2, 14, 30, 14, '#aaa', 1], ['r', 25, 4, 3, 8, '#999'], ['r', 25, 20, 3, 14, '#999'], ['r', 6, 22, 8, 6, '#fff475', 1]] });
  def({ id: 'blood_fridge', name: 'Blood Bank Fridge', w: 2, z: 44, top: '#f2f2f2', side: '#d0d6dc',
    front: [['r', 4, 3, 56, 36, 'rgba(180,220,240,0.7)', 1], ['rr', 8, 8, 9, 12, 3, '#cc3344', 1], ['rr', 20, 8, 9, 12, 3, '#cc3344', 1], ['rr', 32, 8, 9, 12, 3, '#e6b84d', 1], ['rr', 44, 8, 9, 12, 3, '#cc3344', 1], ['l', 6, 24, 58, 24, '#999', 1.5], ['rr', 10, 27, 9, 10, 3, '#cc3344', 1], ['rr', 26, 27, 9, 10, 3, '#cc3344', 1]] });
  def({ id: 'waiting_chairs', name: 'Waiting Chairs', w: 3, z: 10, top: '#5b7fa6', side: '#3f5e80', seats: [[16, 14], [48, 14], [80, 14]],
    detail: [['rr', 3, -12, 26, 12, 3, '#4a6d94', 1], ['rr', 35, -12, 26, 12, 3, '#4a6d94', 1], ['rr', 67, -12, 26, 12, 3, '#4a6d94', 1], ['l', 32, 2, 32, 30, '#3f5e80', 2], ['l', 64, 2, 64, 30, '#3f5e80', 2]] });
  def({ id: 'chair', name: 'Chair', z: 10, top: '#7b9acc', seats: [[16, 14]],
    detail: [['rr', 3, -12, 26, 12, 3, '#6787b8', 1]] });
  def({ id: 'armchair', name: 'Armchair', z: 12, top: '#c27ba0', seats: [[16, 16]],
    detail: [['rr', 2, -14, 28, 14, 4, '#a85f86', 1], ['rr', 0, 2, 6, 26, 3, '#a85f86', 1], ['rr', 26, 2, 6, 26, 3, '#a85f86', 1]] });
  def({ id: 'sofa', name: 'Sofa', w: 2, z: 12, top: '#8e7cc3', seats: [[18, 16], [46, 16]],
    detail: [['rr', 2, -14, 60, 14, 4, '#7462ab', 1], ['rr', 0, 0, 7, 28, 3, '#7462ab', 1], ['rr', 57, 0, 7, 28, 3, '#7462ab', 1], ['l', 32, 2, 32, 26, '#7462ab', 1.5]] });
  def({ id: 'coffee_table', name: 'Coffee Table', w: 2, z: 8, top: '#a67c52', place: 'center',
    detail: [['r', 8, 6, 14, 18, '#e06666', 1], ['r', 12, 8, 14, 18, '#6fa8dc', 1], ['c', 46, 16, 6, '#fff', 1]] });
  def({ id: 'side_table', name: 'Side Table', z: 12, top: '#a67c52', detail: [['c', 16, 14, 6, '#93c47d', 1]] });
  def({ id: 'conference_table', name: 'Conference Table', w: 4, h: 2, z: 14, top: '#6b4a2e', side: '#4b321e', place: 'center',
    detail: [['r', 10, 10, 14, 18, PAPER, 1], ['r', 40, 34, 14, 18, PAPER, 1], ['r', 80, 14, 14, 18, PAPER, 1], ['c', 60, 18, 5, '#fff', 1], ['c', 104, 42, 5, '#6fa8dc', 1], ['rr', 22, 40, 10, 8, 2, '#333', 1]] });
  def({ id: 'cafe_table', name: 'Café Table', z: 12, top: '#e3d5c1', place: 'center',
    draw: (ctx, x, y, w, h) => {
      U.ellipse(ctx, x + 16, y + 26, 12, 5, 'rgba(0,0,0,0.15)');
      ctx.fillStyle = '#555'; ctx.fillRect(x + 14, y + 10, 4, 16);
      U.ellipse(ctx, x + 16, y + 8, 14, 10, '#e3d5c1', 1);
      U.ellipse(ctx, x + 12, y + 7, 3, 2, '#fff', 1);
    } });
  def({ id: 'round_table', name: 'Banquet Table', w: 2, h: 2, z: 14, place: 'center',
    draw: (ctx, x, y) => {
      U.ellipse(ctx, x + 32, y + 50, 30, 12, 'rgba(0,0,0,0.15)');
      ctx.beginPath(); ctx.ellipse(x + 32, y + 30, 30, 22, 0, 0, Math.PI); ctx.lineTo(x + 2, y + 18); ctx.fillStyle = '#e8e2f2'; ctx.fill();
      U.ellipse(ctx, x + 32, y + 18, 30, 20, '#ffffff', 1);
      U.ellipse(ctx, x + 32, y + 18, 6, 5, '#f4a6c0', 1);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; U.ellipse(ctx, x + 32 + Math.cos(a) * 20, y + 18 + Math.sin(a) * 13, 4, 3, '#eee', '#bbb'); }
    } });
  def({ id: 'buffet_table', name: 'Buffet Table', w: 3, z: 16, top: '#ffffff', side: '#c9b8e6',
    detail: [['e', 16, 14, 10, 7, STEEL, 1], ['e', 48, 14, 10, 7, STEEL, 1], ['c', 44, 12, 3, '#e06666'], ['c', 50, 15, 3, '#93c47d'], ['e', 80, 14, 10, 7, '#f9e3c3', 1]] });
  def({ id: 'exam_table', name: 'Exam Table', h: 2, z: 16, top: '#cfe2f3', side: '#8a96a3', seats: [[16, 32]], seatPose: 'sit',
    detail: [['r', 6, 0, 20, 64, '#ffffff', 'rgba(0,0,0,0.15)'], ['rr', 4, 2, 24, 10, 3, '#b7d2ea', 1]] });
  def({ id: 'hospital_bed', name: 'Hospital Bed', h: 2, z: 14, top: '#ffffff', side: '#9aa7b5', seats: [[16, 34]], seatPose: 'lie',
    detail: [['rr', 3, 3, 26, 12, 4, '#eef3f8', 1], ['r', 3, 22, 26, 40, '#9fc5e8', 1], ['r', 0, -6, 32, 6, '#7f8c99', 1]] });
  def({ id: 'recliner', name: 'Infusion Recliner', z: 12, top: '#7a9e7e', side: '#567a5a', seats: [[16, 16]], seatPose: 'sit',
    detail: [['rr', 2, -14, 28, 16, 5, '#668a6a', 1], ['rr', 0, 2, 5, 26, 2, '#567a5a', 1], ['rr', 27, 2, 5, 26, 2, '#567a5a', 1]] });
  def({ id: 'phlebotomy_chair', name: 'Phlebotomy Chair', z: 12, top: '#3d85c6', seats: [[16, 16]], seatPose: 'sit',
    detail: [['rr', 2, -14, 28, 16, 5, '#2f6ea8', 1], ['rr', 24, 4, 12, 6, 3, '#2f6ea8', 1]] });
  def({ id: 'dental_chair', name: 'Dental Chair', h: 2, z: 14, top: '#45818e', seats: [[16, 30]], seatPose: 'lie',
    detail: [['rr', 4, 2, 24, 14, 5, '#376b76', 1], ['c', 34, 0, 6, '#fff475', 1], ['l', 30, 4, 34, 0, '#777', 2]] });
  def({ id: 'massage_table', name: 'Massage Table', h: 2, z: 14, top: '#f6e0c8', side: '#b78b5f', seats: [[16, 32]], seatPose: 'lie',
    detail: [['e', 16, 8, 6, 4, '#e0c4a4', 1]] });
  def({ id: 'uptake_chair', name: 'Uptake Recliner', z: 12, top: '#8e7cc3', side: '#6a5a9e', seats: [[16, 16]], seatPose: 'sit',
    detail: [['rr', 2, -14, 28, 16, 5, '#7462ab', 1]] });
  def({ id: 'bench', name: 'Bench', w: 2, z: 10, top: '#a0714a', side: '#6f4c30', seats: [[18, 14], [46, 14]],
    detail: [['l', 2, 8, 62, 8, '#7a5230', 1.5], ['l', 2, 16, 62, 16, '#7a5230', 1.5], ['l', 2, 24, 62, 24, '#7a5230', 1.5]] });
  def({ id: 'curtain', name: 'Privacy Curtain', z: 40, top: '#d9ead3', side: '#b6d7a8', solid: true, place: 'any', interact: 'curtain',
    front: [['l', 6, 2, 6, 40, '#93c47d', 1], ['l', 14, 2, 14, 40, '#93c47d', 1], ['l', 22, 2, 22, 40, '#93c47d', 1]] });

  // ---------- clinical machines ----------
  def({ id: 'or_table', name: 'Operating Table', h: 2, z: 18, top: '#5f6f7a', side: '#3f4c55', place: 'center', seats: [[16, 34]], seatPose: 'lie',
    detail: [['rr', 2, 4, 28, 56, 4, '#4a90b8', 1], ['r', 10, -2, 12, 6, '#333']] });
  def({ id: 'surgical_lights', name: 'Surgical Lights', kind: 'floor', w: 2, h: 2, place: 'center', solid: false,
    draw: (ctx, x, y) => { ctx.fillStyle = 'rgba(255,255,220,0.25)'; ctx.beginPath(); ctx.arc(x + 32, y + 32, 30, 0, U.TAU); ctx.fill(); } });
  def({ id: 'anesthesia_machine', name: 'Anesthesia Machine', z: 36, top: '#d9dee3', side: '#a7b0b9',
    detail: [['rr', 4, -12, 24, 16, 2, DARK, 1], ['pl', [8, -8, 12, -4, 16, -9, 20, -3, 24, -6], '#9fe29f', 1.2]],
    front: [['c', 9, 14, 4, '#6fa8dc', 1], ['c', 22, 14, 4, '#93c47d', 1], ['r', 6, 24, 20, 6, '#777']] });
  def({ id: 'instrument_table', name: 'Instrument Table', w: 2, z: 16, top: '#5f9fc9', side: DSTEEL,
    detail: [['l', 8, 8, 24, 6, STEEL, 2], ['l', 8, 14, 28, 14, STEEL, 2], ['l', 34, 8, 50, 12, STEEL, 2], ['l', 34, 20, 56, 18, STEEL, 2], ['c', 14, 24, 4, STEEL, 1]] });
  def({ id: 'robot_console', name: 'Robot Surgeon Console', w: 2, z: 30, top: '#e8e8e8', side: '#b5bcc4', station: true,
    detail: [['rr', 14, -16, 36, 18, 6, '#444', 1], ['e', 24, -8, 5, 3, '#9fc5e8'], ['e', 40, -8, 5, 3, '#9fc5e8'], ['c', 10, 18, 5, '#666', 1], ['c', 54, 18, 5, '#666', 1]] });
  def({ id: 'robot_arms', name: 'Surgical Robot', w: 2, h: 2, z: 20, place: 'center',
    draw: (ctx, x, y, w, h, p, t) => {
      D.box(ctx, x + 12, y + 20, 40, 40, 20, '#f0f0f0', '#b8c0c8', 6);
      for (let i = 0; i < 4; i++) {
        const a = -2.4 + i * 0.6 + Math.sin(t * 0.8 + i) * 0.08;
        const ex = x + 32 + Math.cos(a) * 30, ey = y + 10 + Math.sin(a) * 18;
        ctx.strokeStyle = U.OUT; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + 32, y + 4); ctx.lineTo(ex, ey - 14); ctx.stroke();
        ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = 5; ctx.stroke();
        U.ellipse(ctx, ex, ey - 14, 3, 3, '#6fa8dc', 1);
      }
    } });
  def({ id: 'scrub_sink', name: 'Scrub Sink', w: 2, z: 24, top: '#e3e9ee', side: STEEL, interact: 'faucet',
    detail: [['rr', 6, 6, 22, 16, 5, '#b8c6d1', 1], ['rr', 36, 6, 22, 16, 5, '#b8c6d1', 1], ['l', 17, -8, 17, 8, '#888', 2.5], ['l', 47, -8, 47, 8, '#888', 2.5]] });
  def({ id: 'linac', name: 'Linear Accelerator', w: 3, h: 3, z: 0, place: 'center', tags: 'big',
    draw: (ctx, x, y, w, h, p, t) => {
      // couch
      D.box(ctx, x + 36, y + 44, 24, 50, 14, '#3d4b57', '#26313a', 4);
      U.rr(ctx, x + 38, y + 30, 20, 40, 4, '#5b6f80', 1);
      // gantry
      D.box(ctx, x + 6, y + 6, 84, 40, 50, '#f2f4f6', '#c5ccd3', 14);
      U.rr(ctx, x + 32, y - 40, 32, 30, 10, '#dfe4e9', 1);
      U.ellipse(ctx, x + 48, y - 25, 9, 8, '#3a4550', 1);
      const blink = (Math.sin(t * 3) > 0) ? '#ff5d5d' : '#7a2020';
      U.ellipse(ctx, x + 14, y - 36, 3, 3, blink, 1);
      ctx.fillStyle = '#6fa8dc'; ctx.fillRect(x + 66, y - 36, 18, 3);
      // lasers
      ctx.strokeStyle = 'rgba(80,255,80,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + 48, y + 40); ctx.lineTo(x + 48, y + 92); ctx.moveTo(x + 30, y + 64); ctx.lineTo(x + 66, y + 64); ctx.stroke();
    } });
  def({ id: 'ct_scanner', name: 'CT Scanner', w: 2, h: 3, z: 0, place: 'center', tags: 'big',
    draw: (ctx, x, y, w, h, p, t) => drawRingMachine(ctx, x, y, '#f4f6f8', '#c3cbd3', '#5b8fd6', t, 'CT') });
  def({ id: 'pet_scanner', name: 'PET/CT Scanner', w: 2, h: 3, z: 0, place: 'center', tags: 'big',
    draw: (ctx, x, y, w, h, p, t) => drawRingMachine(ctx, x, y, '#f7f3ea', '#cfc5b0', '#e69138', t, 'PET') });
  def({ id: 'mri', name: 'MRI Scanner (3 Tesla)', w: 3, h: 3, z: 0, place: 'center', tags: 'big magnet',
    draw: (ctx, x, y, w, h, p, t) => {
      D.box(ctx, x + 34, y + 54, 28, 40, 12, '#e8eef3', '#b8c4cf', 4);
      U.rr(ctx, x + 38, y + 44, 20, 40, 5, '#9fc5e8', 1);
      D.box(ctx, x + 4, y + 8, 88, 52, 52, '#eef2f6', '#b6c0ca', 16);
      U.ellipse(ctx, x + 48, y - 18, 24, 20, '#cfd8e0', 1);
      U.ellipse(ctx, x + 48, y - 16, 16, 13, '#2a3440', 1);
      ctx.fillStyle = '#6fa8dc'; ctx.fillRect(x + 10, y - 40, 76, 4);
      ctx.fillStyle = 'rgba(111,168,220,' + (0.2 + 0.2 * Math.sin(t * 2)) + ')';
      ctx.beginPath(); ctx.arc(x + 48, y + 30, 70, 0, U.TAU); ctx.fill();
    } });
  def({ id: 'mammo_unit', name: 'Mammography Unit', z: 40, top: '#f4f4f4', side: '#c9ced4', tags: 'big',
    detail: [['rr', 6, -18, 20, 22, 4, '#e6eaee', 1], ['rr', 4, 6, 24, 6, 2, 'rgba(200,230,250,0.9)', 1], ['rr', 4, 14, 24, 6, 2, '#ddd', 1]] });
  def({ id: 'ultrasound_cart', name: 'Ultrasound Machine', z: 30, top: '#e8e8e8', side: '#b5bcc4', light: 36,
    detail: [['rr', 4, -16, 24, 18, 2, DARK, 1], ['r', 6, -14, 20, 13, '#1d2530'], ['a', 16, -5, 7, 3.6, 5.8, '#aaccee', 1], ['rr', 6, 6, 20, 10, 2, '#ccc', 1]] });
  def({ id: 'c_arm', name: 'C-Arm Fluoroscope', w: 2, h: 2, z: 0, place: 'center', tags: 'big',
    draw: (ctx, x, y, w, h, p, t) => {
      D.box(ctx, x + 22, y + 10, 20, 50, 14, '#3d4b57', '#26313a', 4);
      ctx.strokeStyle = U.OUT; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(x + 32, y + 12, 24, -0.2, Math.PI + 0.2, true); ctx.stroke();
      ctx.strokeStyle = '#e9ecef'; ctx.lineWidth = 9; ctx.stroke();
      U.rr(ctx, x + 2, y + 6, 16, 14, 3, '#cfd5db', 1); U.rr(ctx, x + 46, y + 6, 16, 14, 3, '#cfd5db', 1);
    } });
  def({ id: 'proton_gantry', name: 'Proton Gantry', w: 5, h: 5, z: 0, place: 'center', tags: 'big',
    draw: (ctx, x, y, w, h, p, t) => {
      const cx = x + 80, cy = y + 70;
      U.ellipse(ctx, cx, cy + 20, 78, 58, 'rgba(0,0,0,0.15)');
      ctx.save(); ctx.translate(cx, cy - 20); ctx.rotate(t * 0.15);
      ctx.strokeStyle = U.OUT; ctx.lineWidth = 26; ctx.beginPath(); ctx.arc(0, 0, 60, 0, U.TAU); ctx.stroke();
      ctx.strokeStyle = '#d7dde3'; ctx.lineWidth = 22; ctx.stroke();
      ctx.strokeStyle = '#3d85c6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 60, 0, 1.2); ctx.stroke();
      ctx.fillStyle = '#f1c232'; ctx.fillRect(48, -8, 26, 16);
      ctx.restore();
      D.box(ctx, cx - 14, cy - 10, 28, 70, 14, '#5b6f80', '#3d4b57', 4);
    } });
  def({ id: 'treatment_console', name: 'Treatment Console', w: 3, z: 18, top: '#d0d5da', station: true, light: 48,
    detail: [['rr', 4, -14, 26, 17, 2, DARK, 1], ['r', 6, -12, 22, 12, '#3a9a5a'], ['rr', 35, -14, 26, 17, 2, DARK, 1], ['r', 37, -12, 22, 12, SCREEN], ['rr', 66, -14, 26, 17, 2, DARK, 1], ['r', 68, -12, 22, 12, '#2a4a7a'], ['c', 80, 16, 4, '#e06666', 1]] });
  def({ id: 'water_phantom', name: 'Water Phantom Tank', w: 2, h: 2, z: 22, top: 'rgba(140,200,240,0.85)', side: '#7fb0d0', recept: 'tank', place: 'center',
    detail: [['r', 4, 4, 56, 56, 'rgba(90,170,230,0.5)', 1], ['l', 0, 30, 64, 30, '#999', 2], ['r', 28, 24, 8, 12, '#666', 1]] });
  def({ id: 'mask_bath', name: 'Mask Warming Bath', w: 2, z: 20, top: '#dfe6ec', side: STEEL, recept: 'tank',
    detail: [['rr', 4, 4, 56, 24, 4, 'rgba(110,190,235,0.8)', 1], ['c', 54, 2, 3, '#e06666', 1]] });
  def({ id: 'qa_cart', name: 'QA Cart', kind: 'dyn', r: 12, mass: 2.5, push: true, tags: 'metal',
    icon: [['rr', -12, -20, 24, 18, 2, STEEL, 1], ['rr', -8, -28, 16, 9, 2, '#d0d6dc', 1], ['c', -9, -1, 3, '#333'], ['c', 9, -1, 3, '#333']] });
  def({ id: 'brachy_safe', name: 'Source Safe', z: 30, top: '#9aa3ab', side: '#6d767e',
    front: [['c', 16, 14, 7, '#f6d55c', 1], ['c', 16, 14, 2, '#222']] });
  def({ id: 'hot_lab_shield', name: 'Lead Shield Bench', w: 2, z: 32, top: '#7d8790', side: '#5a636b', station: true,
    detail: [['r', 8, -18, 48, 16, 'rgba(240,200,120,0.6)', 1], ['l', 8, -2, 56, -2, '#444', 2]] });
  def({ id: 'lead_shield', name: 'Mobile Lead Shield', kind: 'dyn', r: 12, mass: 3, push: true, tags: 'metal',
    icon: [['rr', -12, -34, 24, 30, 2, '#6c8ebf', 1], ['r', -8, -30, 16, 10, 'rgba(240,200,120,0.7)', 1], ['c', -9, -2, 3, '#333'], ['c', 9, -2, 3, '#333']] });
  def({ id: 'endoscopy_tower', name: 'Endoscopy Tower', z: 44, top: '#d9dee3', side: '#a7b0b9', light: 30,
    detail: [['rr', 2, -16, 28, 18, 2, DARK, 1], ['r', 4, -14, 24, 13, '#d88']],
    front: [['r', 4, 6, 24, 6, '#555'], ['r', 4, 16, 24, 6, '#555'], ['r', 4, 26, 24, 6, '#555']] });
  def({ id: 'audiology_booth', name: 'Audiology Booth', w: 2, h: 2, z: 44, top: '#d9d2c5', side: '#b0a690',
    front: [['r', 8, 8, 24, 20, 'rgba(180,220,240,0.7)', 1], ['r', 42, 6, 4, 30, '#888']] });
  def({ id: 'spirometry_booth', name: 'Spirometry Booth', w: 2, h: 2, z: 44, top: 'rgba(200,230,245,0.9)', side: 'rgba(150,200,230,0.9)',
    front: [['r', 4, 4, 56, 36, 'rgba(255,255,255,0.3)', 1]], detail: [['c', 32, 32, 8, '#ddd', 1]] });
  def({ id: 'apheresis_machine', name: 'Apheresis Machine', z: 38, top: '#e8e8e8', side: '#b5bcc4', light: 24,
    detail: [['rr', 4, -14, 24, 16, 2, DARK, 1], ['r', 6, -12, 20, 11, SCREEN]],
    front: [['c', 10, 12, 5, '#e6b84d', 1], ['c', 22, 12, 5, '#cc3344', 1]] });
  def({ id: 'autoclave', name: 'Autoclave', w: 2, z: 40, top: '#d9dee3', side: '#9fa9b3', interact: 'steam',
    front: [['c', 22, 20, 14, '#c9d2da', 1], ['c', 22, 20, 9, '#aab4be', 1], ['r', 46, 8, 12, 8, '#3a9a5a', 1], ['c', 52, 26, 3, '#e06666', 1]] });
  def({ id: 'instrument_washer', name: 'Instrument Washer', w: 2, z: 36, top: '#d9dee3', side: '#9fa9b3',
    front: [['r', 6, 6, 52, 22, 'rgba(160,210,240,0.7)', 1], ['l', 10, 18, 54, 18, '#7fb0d0', 1]] });

  // ---------- lab ----------
  def({ id: 'lab_bench', name: 'Lab Bench', w: 3, z: 20, top: '#e0e0e0', side: '#3a4a5a',
    detail: [['rr', 8, -6, 8, 12, 3, 'rgba(200,235,250,0.9)', 1], ['r', 9, 0, 6, 5, '#93c47d'], ['e', 30, 10, 7, 4, 'rgba(230,245,250,0.9)', 1], ['rr', 50, -4, 6, 14, 2, 'rgba(200,235,250,0.9)', 1], ['r', 51, 3, 4, 6, '#c27ba0'], ['r', 66, 6, 18, 12, PAPER, 1], ['l', 86, -6, 86, 10, '#999', 2]] });
  def({ id: 'microscope_bench', name: 'Microscope Bench', w: 2, z: 20, top: '#e0e0e0', side: '#3a4a5a', station: true,
    detail: [['rr', 18, 4, 16, 12, 2, '#eee', 1], ['l', 26, 6, 22, -14, '#444', 5], ['c', 21, -16, 4, '#333', 1], ['r', 40, 6, 16, 10, '#8e7cc3', 1]] });
  def({ id: 'fume_hood', name: 'Fume Hood', w: 2, z: 44, top: '#d0d8de', side: '#9fa9b3',
    front: [['r', 4, 4, 56, 24, 'rgba(180,220,240,0.6)', 1], ['l', 4, 16, 60, 16, '#888', 1.5], ['r', 4, 32, 56, 8, '#777']] });
  def({ id: 'biosafety_cabinet', name: 'Biosafety Cabinet', w: 2, z: 44, top: '#e5ebf0', side: '#a7b4bf',
    front: [['r', 4, 4, 56, 22, 'rgba(160,240,200,0.5)', 1], ['r', 4, 30, 56, 10, '#999']] });
  def({ id: 'centrifuge', name: 'Centrifuge', z: 20, top: '#e8e8e8', side: '#b5bcc4', interact: 'spin', recept: 'centrifuge',
    detail: [['c', 16, 14, 11, '#c9d2da', 1], ['c', 16, 14, 4, '#888', 1]],
    onDraw: (ctx, x, y, w, h, p, t) => { ctx.save(); ctx.translate(x + 16, y + 14); ctx.rotate(t * 30); ctx.fillStyle = '#555'; ctx.fillRect(-9, -1.5, 18, 3); ctx.restore(); } });
  def({ id: 'dewar', name: 'Liquid Nitrogen Dewar', z: 30, top: '#c9d2da', side: '#8e9aa6', round: 14,
    detail: [['c', 16, 16, 7, '#9aa3ab', 1]] });
  def({ id: 'pill_counter', name: 'Pharmacy Counter', w: 2, z: 20, top: '#f0f0f0', side: '#6fa8dc', station: true,
    detail: [['rr', 6, 6, 20, 12, 2, '#e3e9ee', 1], ['c', 12, 12, 1.5, '#f6a04d'], ['c', 16, 10, 1.5, '#f6a04d'], ['c', 20, 13, 1.5, '#f6a04d'], ['rr', 36, -12, 20, 15, 2, DARK, 1], ['r', 38, -10, 16, 10, SCREEN]] });
  def({ id: 'pass_window', name: 'Pass-through Window', w: 2, z: 26, top: '#e8eef3', side: '#b9c4cf',
    detail: [['r', 4, -20, 56, 18, 'rgba(180,220,240,0.6)', 1], ['r', 20, 4, 24, 12, '#ddd', 1]] });

  // ---------- kitchen & café ----------
  def({ id: 'serving_line', name: 'Serving Line', w: 3, z: 22, top: '#d9dee3', side: '#8e9aa6', station: true,
    detail: [['r', 4, -14, 88, 4, 'rgba(200,230,250,0.6)', 1], ['rr', 6, 4, 24, 20, 2, '#e69138', 1], ['rr', 36, 4, 24, 20, 2, '#93c47d', 1], ['rr', 66, 4, 24, 20, 2, '#f1d38b', 1]] });
  def({ id: 'stove', name: 'Stove', w: 2, z: 22, top: '#444', side: '#2b2b2b',
    detail: [['c', 14, 10, 7, '#222', '#777'], ['c', 46, 10, 7, '#222', '#777'], ['c', 14, 24, 7, '#222', '#777'], ['c', 46, 24, 7, '#222', '#777'], ['e', 46, 8, 9, 6, STEEL, 1]] });
  def({ id: 'coffee_bar', name: 'Coffee Bar', w: 2, z: 22, top: '#6b4a2e', side: '#4b321e', station: true,
    detail: [['rr', 6, -14, 22, 20, 3, STEEL, 1], ['r', 10, -4, 6, 6, '#333'], ['c', 44, 12, 5, '#fff', 1], ['c', 54, 12, 5, '#fff', 1]] });
  def({ id: 'dish_rack', name: 'Dish Rack', w: 2, z: 24, top: STEEL, side: DSTEEL,
    detail: [['e', 12, 10, 8, 4, '#fff', 1], ['e', 26, 10, 8, 4, '#fff', 1], ['e', 40, 10, 8, 4, '#fff', 1], ['e', 54, 10, 8, 4, '#fff', 1]] });
  def({ id: 'condiment_station', name: 'Condiment Station', z: 20, top: '#e3d5c1',
    detail: [['rr', 4, -4, 6, 12, 2, '#e06666', 1], ['rr', 12, -4, 6, 12, 2, '#f6d55c', 1], ['rr', 20, -4, 6, 12, 2, '#fff', 1]] });
  def({ id: 'tray_return', name: 'Tray Return', w: 2, z: 26, top: STEEL, side: DSTEEL,
    front: [['r', 6, 4, 52, 14, '#333'], ['r', 10, 8, 18, 4, '#e69138'], ['r', 32, 8, 18, 4, '#6fa8dc']] });

  // ---------- garden / outdoor ----------
  def({ id: 'tree', name: 'Pine Tree', w: 2, h: 2, z: 0, place: 'any', tags: 'outdoor',
    draw: (ctx, x, y, w, h, p, t) => {
      U.ellipse(ctx, x + 32, y + 52, 26, 10, 'rgba(0,0,0,0.2)');
      ctx.fillStyle = '#7a5230'; ctx.fillRect(x + 28, y + 30, 8, 22);
      const sway = Math.sin(t * 0.7 + x) * 1.5;
      const tri = (yy, ww, c) => { ctx.beginPath(); ctx.moveTo(x + 32 + sway, yy - ww * 0.9); ctx.lineTo(x + 32 + ww, yy); ctx.lineTo(x + 32 - ww, yy); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = U.OUT; ctx.lineWidth = 1.2; ctx.stroke(); };
      tri(y + 38, 28, '#2f6b3a'); tri(y + 18, 23, '#3a7f45'); tri(y, 17, '#4a9356');
    } });
  def({ id: 'planter', name: 'Planter', z: 14, top: '#9c6b43', side: '#6f4a2c',
    draw: (ctx, x, y) => {
      D.box(ctx, x + 2, y + 6, 28, 24, 14, '#9c6b43', '#6f4a2c');
      U.ellipse(ctx, x + 16, y - 6, 14, 11, '#5f9e4f', 1); U.ellipse(ctx, x + 10, y - 2, 8, 6, '#6fb35d', 1); U.ellipse(ctx, x + 22, y - 3, 7, 6, '#4f8c40', 1);
    } });
  def({ id: 'flowerbed', name: 'Flower Bed', w: 2, z: 6, top: '#6b4a2e', side: '#4b321e',
    detail: [['c', 10, 10, 5, '#f4a6c0', 1], ['c', 24, 18, 5, '#f6d55c', 1], ['c', 38, 9, 5, '#e06666', 1], ['c', 52, 18, 5, '#c27ba0', 1], ['c', 18, 26, 4, '#fff', 1], ['c', 46, 26, 4, '#6fa8dc', 1]] });
  def({ id: 'hedge', name: 'Hedge', w: 2, z: 22, top: '#4f8c40', side: '#3b6e30', round: 10,
    detail: [['c', 12, 10, 6, '#5f9e4f'], ['c', 34, 16, 7, '#5f9e4f'], ['c', 52, 8, 5, '#5f9e4f']] });
  def({ id: 'shed', name: 'Garden Shed', w: 2, h: 2, z: 40, top: '#a0714a', side: '#7a5230',
    detail: [['p', [0, 0, 32, -14, 64, 0, 64, 10, 32, -4, 0, 10], '#cc4125', 1]], front: [['r', 22, 8, 20, 32, '#5c3b20', 1]] });
  def({ id: 'greenhouse_table', name: 'Potting Table', w: 2, z: 14, top: '#a0714a',
    detail: [['rr', 6, -2, 12, 12, 2, '#c4703a', 1], ['c', 12, -6, 6, '#6aa84f', 1], ['rr', 26, -2, 12, 12, 2, '#c4703a', 1], ['c', 32, -6, 5, '#f4a6c0', 1], ['rr', 46, -2, 12, 12, 2, '#c4703a', 1], ['c', 52, -6, 6, '#93c47d', 1]] });
  def({ id: 'fountain', name: 'Atrium Fountain', w: 2, h: 2, z: 10, place: 'center', recept: 'fountain', interact: 'splash',
    draw: (ctx, x, y, w, h, p, t) => drawPool(ctx, x, y, 64, 64, t, true) });
  def({ id: 'koi_pond', name: 'Koi Pond', w: 3, h: 2, z: 6, place: 'center', recept: 'fountain', interact: 'splash',
    draw: (ctx, x, y, w, h, p, t) => {
      drawPool(ctx, x, y, 96, 64, t, false);
      for (let i = 0; i < 3; i++) {
        const a = t * 0.6 + i * 2.1;
        const fx = x + 48 + Math.cos(a) * 28, fy = y + 30 + Math.sin(a) * 12;
        ctx.save(); ctx.translate(fx, fy); ctx.rotate(a + Math.PI / 2);
        U.ellipse(ctx, 0, 0, 6, 3, i === 1 ? '#ffffff' : '#f6a04d'); ctx.restore();
      }
    } });
  def({ id: 'car', name: 'Parked Car', w: 2, h: 3, z: 0, place: 'any', interact: 'alarm',
    draw: (ctx, x, y, w, h, p) => {
      const colors = ['#cc4125', '#3d85c6', '#f1c232', '#6aa84f', '#999999', '#674ea7', '#e69138', '#eeeeee'];
      const c = colors[(p.seed || 0) % colors.length];
      U.ellipse(ctx, x + 32, y + 82, 30, 12, 'rgba(0,0,0,0.25)');
      D.box(ctx, x + 4, y + 8, 56, 82, 16, c, U.shade(c, -0.35), 10);
      U.rr(ctx, x + 10, y + 16, 44, 20, 5, 'rgba(160,200,230,0.9)', 1);
      U.rr(ctx, x + 12, y + 38, 40, 24, 4, U.shade(c, 0.15), 1);
      U.rr(ctx, x + 10, y + 62, 44, 8, 3, 'rgba(160,200,230,0.9)', 1);
      const on = p.state && p.state.on, fl = on && (Math.floor(performance.now() / 180) % 2);
      U.ellipse(ctx, x + 10, y - 6, 4, 3, fl ? '#ffb000' : '#fff8c0', 1); U.ellipse(ctx, x + 54, y - 6, 4, 3, fl ? '#ffb000' : '#fff8c0', 1);
      U.ellipse(ctx, x + 10, y + 84, 4, 2.5, fl ? '#ff3b3b' : '#a83232', 1); U.ellipse(ctx, x + 54, y + 84, 4, 2.5, fl ? '#ff3b3b' : '#a83232', 1);
      if (fl) { ctx.fillStyle = 'rgba(255,190,40,0.18)'; ctx.beginPath(); ctx.ellipse(x + 32, y + 40, 46, 60, 0, 0, U.TAU); ctx.fill(); }
    } });
  def({ id: 'pillar', name: 'Concrete Pillar', z: 50, top: '#a8a8a8', side: '#888888',
    front: [['r', 0, 30, 32, 6, '#f1c232'], ['r', 0, 38, 32, 4, '#222']] });
  def({ id: 'parking_booth', name: 'Valet Booth', w: 2, h: 2, z: 40, top: '#e0e0e0', side: '#cc4125', station: true,
    front: [['r', 6, 4, 52, 18, 'rgba(180,220,240,0.8)', 1], ['t', 'VALET', 32, 30, '#fff', 9]] });
  def({ id: 'barrier_arm', name: 'Parking Barrier', w: 2, z: 20, top: '#f1c232', side: '#333', interact: 'barrier', solid: true, place: 'any',
    draw: (ctx, x, y, w, h, p) => {
      D.box(ctx, x + 2, y + 6, 14, 22, 22, '#f1c232', '#333');
      const up = p.state && p.state.on;
      ctx.save(); ctx.translate(x + 9, y - 10); ctx.rotate(up ? -1.3 : 0);
      for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#cc0000'; ctx.fillRect(i * 11, -2, 11, 5); }
      ctx.strokeStyle = U.OUT; ctx.strokeRect(0, -2, 55, 5); ctx.restore();
    } });
  def({ id: 'hvac', name: 'HVAC Unit', w: 2, h: 2, z: 30, top: '#b7bcc0', side: '#8a9095',
    detail: [['c', 32, 30, 20, '#888', 1], ['l', 14, 30, 50, 30, '#555', 2], ['l', 32, 12, 32, 48, '#555', 2]] });
  def({ id: 'helicopter', name: 'Medical Helicopter', w: 4, h: 3, z: 0, place: 'center', tags: 'big',
    draw: (ctx, x, y, w, h, p, t) => {
      U.ellipse(ctx, x + 64, y + 70, 56, 18, 'rgba(0,0,0,0.25)');
      ctx.fillStyle = '#555'; ctx.fillRect(x + 20, y + 66, 88, 4);
      D.box(ctx, x + 80, y + 34, 44, 10, 14, '#ffffff', '#c0c0c0', 4);
      D.box(ctx, x + 18, y + 26, 70, 40, 34, '#ffffff', '#c9c9c9', 18);
      U.rr(ctx, x + 22, y - 2, 26, 20, 8, 'rgba(140,190,230,0.9)', 1);
      ctx.fillStyle = '#cc0000'; ctx.fillRect(x + 54, y + 4, 14, 4); ctx.fillRect(x + 59, y - 1, 4, 14);
      ctx.save(); ctx.translate(x + 54, y - 14); ctx.rotate(t * 0.4);
      ctx.fillStyle = 'rgba(60,60,60,0.8)'; ctx.fillRect(-60, -2, 120, 4); ctx.fillRect(-2, -40, 4, 80); ctx.restore();
    } });
  def({ id: 'truck', name: 'Delivery Truck', w: 4, h: 2, z: 0, place: 'any',
    draw: (ctx, x, y, w, h) => {
      U.ellipse(ctx, x + 64, y + 60, 62, 10, 'rgba(0,0,0,0.25)');
      D.box(ctx, x + 2, y + 8, 92, 54, 50, '#f4f4f4', '#c9c9c9', 4);
      D.box(ctx, x + 96, y + 16, 30, 46, 34, '#3d85c6', '#2a5f90', 6);
      U.rr(ctx, x + 100, y - 14, 22, 12, 3, 'rgba(160,200,230,0.9)', 1);
      ctx.fillStyle = '#6aa84f'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('MED SUPPLY', x + 48, y + 2);
      D.wheel(ctx, x + 20, y + 62, 7); D.wheel(ctx, x + 76, y + 62, 7); D.wheel(ctx, x + 110, y + 62, 7);
    } });
  def({ id: 'pallet', name: 'Pallet of Boxes', w: 2, h: 2, z: 28, top: '#d9b98c', side: '#b08f62',
    detail: [['l', 32, 0, 32, 64, '#b08f62', 1.5], ['l', 0, 32, 64, 32, '#b08f62', 1.5], ['r', 10, 10, 14, 6, '#fff', 1], ['r', 40, 40, 14, 6, '#fff', 1]],
    front: [['r', 0, 22, 64, 6, '#a0714a']] });
  def({ id: 'forklift', name: 'Forklift', w: 2, h: 2, z: 0, place: 'any',
    draw: (ctx, x, y) => {
      U.ellipse(ctx, x + 32, y + 56, 28, 8, 'rgba(0,0,0,0.25)');
      D.box(ctx, x + 10, y + 16, 40, 40, 30, '#f1c232', '#bf9000', 6);
      ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.strokeRect(x + 14, y - 26, 32, 26);
      ctx.fillStyle = '#555'; ctx.fillRect(x + 14, y + 56, 6, 6); ctx.fillRect(x + 40, y + 56, 6, 6);
      ctx.fillStyle = '#888'; ctx.fillRect(x + 52, y + 10, 4, 46); ctx.fillRect(x + 52, y + 52, 12, 3);
    } });

  // ---------- lobby / entertainment ----------
  def({ id: 'piano', name: 'Lobby Piano', w: 2, z: 26, top: '#222', side: '#111', interact: 'piano',
    detail: [['rr', 2, -18, 60, 18, 3, '#2b2b2b', 1], ['r', 4, 4, 56, 12, '#fff', 1], ['r', 8, 4, 3, 7, '#111'], ['r', 15, 4, 3, 7, '#111'], ['r', 26, 4, 3, 7, '#111'], ['r', 33, 4, 3, 7, '#111'], ['r', 40, 4, 3, 7, '#111'], ['r', 51, 4, 3, 7, '#111']] });
  def({ id: 'xylophone', name: 'Therapy Xylophone', w: 2, z: 10, top: '#a0714a', interact: 'piano', place: 'center',
    detail: [['r', 6, 6, 6, 20, '#e06666', 1], ['r', 14, 7, 6, 18, '#f6a04d', 1], ['r', 22, 8, 6, 16, '#f6d55c', 1], ['r', 30, 9, 6, 14, '#93c47d', 1], ['r', 38, 10, 6, 12, '#6fa8dc', 1], ['r', 46, 11, 6, 10, '#8e7cc3', 1]] });
  def({ id: 'aquarium', name: 'Aquarium', w: 2, z: 30, top: '#3d4b57', side: '#26313a', interact: 'aquarium',
    draw: (ctx, x, y, w, h, p, t) => {
      D.box(ctx, x, y, 64, 32, 30, '#3d4b57', '#26313a');
      ctx.fillStyle = 'rgba(80,170,230,0.85)'; ctx.fillRect(x + 3, y - 28, 58, 30);
      ctx.fillStyle = '#d9c4a0'; ctx.fillRect(x + 3, y - 2, 58, 4);
      const panic = p.state && p.state.t > 0 ? 4 : 1;
      for (let i = 0; i < 4; i++) {
        const fx = x + 32 + Math.sin(t * 0.8 * panic + i * 1.7) * 24, fy = y - 18 + i * 5 + Math.cos(t * panic + i) * 2;
        U.ellipse(ctx, fx, fy, 4, 2.4, ['#f6a04d', '#f6d55c', '#e06666', '#ffffff'][i]);
      }
      ctx.fillStyle = '#4f8c40'; ctx.fillRect(x + 8, y - 14, 3, 14); ctx.fillRect(x + 52, y - 18, 3, 18);
      ctx.strokeStyle = U.OUT; ctx.lineWidth = 1.2; ctx.strokeRect(x + 3, y - 28, 58, 30);
    } });
  def({ id: 'info_kiosk', name: 'Check-in Kiosk', z: 36, top: '#e8e8e8', side: '#3d85c6', interact: 'vend', vend: 'kiosk', light: 30,
    detail: [['rr', 4, -18, 24, 20, 3, DARK, 1], ['r', 6, -16, 20, 14, '#9fe2c8']] });
  def({ id: 'security_podium', name: 'Security Podium', z: 26, top: '#1c2b4a', side: '#111c30', station: true,
    detail: [['rr', 6, -10, 20, 12, 2, DARK, 1], ['r', 8, -8, 16, 7, SCREEN]] });
  def({ id: 'stage', name: 'Stage', kind: 'floor', w: 4, h: 2, place: 'center',
    draw: (ctx, x, y) => { U.rr(ctx, x, y, 128, 64, 4, '#a0714a', 1); for (let i = 1; i < 8; i++) { ctx.fillStyle = '#8b5f3a'; ctx.fillRect(x + i * 16, y + 2, 1, 60); } ctx.fillStyle = '#cc0000'; ctx.fillRect(x, y + 58, 128, 6); } });
  def({ id: 'photo_backdrop', name: 'Photo Backdrop', kind: 'wall', w: 3,
    draw: (ctx, x, y) => { U.rr(ctx, x + 2, y + 1, 92, 24, 2, '#1c2b4a', 1); for (let i = 0; i < 10; i++) { ctx.fillStyle = '#f1c232'; ctx.fillText ? null : 0; U.ellipse(ctx, x + 10 + (i % 5) * 18, y + 7 + Math.floor(i / 5) * 10, 3, 3, '#f1c232'); } } });
  def({ id: 'puzzle_table', name: 'Jigsaw Puzzle Table', w: 2, h: 2, z: 12, top: '#a67c52', place: 'center', interact: 'scatter',
    detail: [['r', 8, 8, 48, 40, '#6fa8dc', 1], ['r', 8, 28, 24, 20, '#93c47d', 0], ['r', 32, 8, 24, 20, '#f6d55c', 0], ['r', 38, 34, 6, 6, '#e06666', 1], ['r', 14, 14, 6, 6, '#8e7cc3', 1]] });
  def({ id: 'game_table', name: 'Board Game Table', w: 2, z: 12, top: '#a67c52', place: 'center', interact: 'scatter',
    detail: [['r', 12, 4, 40, 24, '#f3f0e0', 1], ['c', 20, 10, 3, '#e06666', 1], ['c', 40, 20, 3, '#6fa8dc', 1], ['c', 30, 14, 3, '#f6d55c', 1]] });
  def({ id: 'art_table', name: 'Art Table', w: 2, z: 14, top: '#efe8dc', interact: 'scatter',
    detail: [['c', 10, 8, 4, '#e06666'], ['c', 18, 8, 4, '#6fa8dc'], ['c', 26, 8, 4, '#f6d55c'], ['r', 34, 4, 24, 20, '#fff', 1], ['pl', [38, 10, 44, 16, 50, 8, 54, 18], '#c27ba0', 2]] });
  def({ id: 'toy_chest', name: 'Toy Chest', z: 18, top: '#f6b26b', side: '#e69138', interact: 'vend', vend: 'toys',
    front: [['r', 12, 6, 8, 4, '#7f6000']], detail: [['c', 10, 10, 4, '#e06666'], ['c', 22, 18, 4, '#6fa8dc']] });
  def({ id: 'kid_table', name: 'Kid Table', z: 8, top: '#f6d55c', place: 'center', detail: [['c', 16, 14, 4, '#e06666', 1]] });
  def({ id: 'bean_bag', name: 'Bean Bag', z: 8, top: '#cc4125', seats: [[16, 18]], seatPose: 'sit', round: 14 });
  def({ id: 'dog_bed', name: 'Dog Bed', kind: 'floor', place: 'any',
    draw: (ctx, x, y) => { U.ellipse(ctx, x + 16, y + 18, 15, 11, '#8e5f3a', 1); U.ellipse(ctx, x + 16, y + 18, 10, 7, '#d9a066'); } });

  // ---------- office / admin ----------
  def({ id: 'copier', name: 'Copier', w: 2, z: 26, top: '#e6e6e6', side: '#a9a9a9', interact: 'copier',
    detail: [['r', 6, 4, 34, 22, '#555', 1], ['rr', 44, 4, 14, 10, 2, '#3a9a5a', 1], ['r', 10, -4, 26, 6, PAPER, 1]] });
  def({ id: 'shredder', name: 'Shredder', z: 22, top: '#3b3b3b', side: '#222', recept: 'shredder',
    detail: [['r', 4, 12, 24, 4, '#111'], ['c', 26, 4, 2, '#3a9a5a']] });
  def({ id: 'suggestion_box', name: 'Suggestion Box', z: 22, top: '#a0714a', side: '#7a5230', recept: 'box',
    detail: [['r', 8, 12, 16, 3, '#222']], front: [['t', 'IDEAS', 16, 10, '#fff', 7]] });
  def({ id: 'speakerphone', name: 'Conference Speakerphone', z: 10, top: '#444', side: '#222', interact: 'pa', place: 'any',
    detail: [['p', [4, 26, 16, 4, 28, 26], '#2a2a2a', 1], ['c', 16, 18, 3, '#3a9a5a']] });
  def({ id: 'pa_mic', name: 'Overhead Page Mic', z: 24, top: '#d9d9d9', side: '#a0a0a0', interact: 'pa',
    detail: [['l', 16, 12, 16, -12, '#333', 2], ['rr', 11, -20, 10, 10, 4, '#333', 1], ['t', 'PAGE', 16, 8, '#cc0000', 6]] });
  def({ id: 'podium', name: 'Podium', z: 30, top: '#6b4a2e', side: '#4b321e', interact: 'pa',
    detail: [['l', 16, 8, 20, -12, '#333', 2], ['rr', 17, -20, 8, 9, 4, '#333', 1]], front: [['c', 16, 14, 6, '#c9a227', 1]] });
  def({ id: 'cubicle', name: 'Cubicle', w: 2, h: 2, z: 26, place: 'any', station: true,
    draw: (ctx, x, y) => {
      D.shadowRect(ctx, x, y, 64, 64);
      U.rr(ctx, x + 2, y + 2, 60, 60, 2, '#d9d4cc', 1);
      D.box(ctx, x + 2, y + 2, 60, 6, 24, '#8e9aa6', '#6d7884', 1);
      D.box(ctx, x + 2, y + 2, 6, 58, 24, '#8e9aa6', '#6d7884', 1);
      D.box(ctx, x + 10, y + 10, 46, 16, 14, WOOD, U.shade(WOOD, -0.3));
      D.monitor(ctx, x + 22, y - 12, 18, 13);
      U.rr(ctx, x + 44, y - 2, 8, 10, 1, '#fff475', 1);
    } });

  // ---------- laundry / dock ----------
  def({ id: 'washer', name: 'Industrial Washer', z: 34, top: '#e3e9ee', side: '#b9c4cf', interact: 'spin', recept: 'washer',
    front: [['c', 16, 16, 11, '#9fc5e8', 1], ['c', 16, 16, 6, '#6fa8dc', 0]],
    onDraw: (ctx, x, y, w, h, p, t) => { } });
  def({ id: 'dryer', name: 'Industrial Dryer', z: 34, top: '#ece6dc', side: '#c5b9a7', interact: 'spin', recept: 'washer',
    front: [['c', 16, 16, 11, '#e0d4c0', 1], ['c', 16, 16, 6, '#c9b89f', 0]] });
  def({ id: 'folding_table', name: 'Folding Table', w: 2, z: 16, top: '#e3e3e3',
    detail: [['rr', 6, 6, 18, 12, 2, '#fff', 1], ['rr', 8, 2, 18, 12, 2, '#9fc5e8', 1], ['rr', 36, 8, 20, 14, 2, '#fff', 1]] });
  def({ id: 'laundry_chute', name: 'Laundry Chute', z: 34, top: '#b9c4cf', side: '#8e9aa6', recept: 'tube',
    detail: [['r', 6, 6, 20, 14, '#333', 1]], front: [['t', 'LINEN', 16, 14, '#fff', 7]] });
  def({ id: 'pneumatic_tube', name: 'Pneumatic Tube Station', z: 40, top: '#d9dee3', side: '#6fa8dc', recept: 'tube',
    detail: [['rr', 8, -10, 16, 22, 6, 'rgba(200,230,250,0.9)', 1], ['rr', 11, -6, 10, 14, 5, '#e69138', 1]],
    front: [['r', 8, 10, 16, 6, '#3a9a5a', 1]] });

  // ---------- interactive dispensers / appliances ----------
  def({ id: 'vending', name: 'Snack Vending Machine', z: 44, top: '#cc4125', side: '#992e1a', interact: 'vend', vend: 'snacks', light: 30,
    front: [['r', 4, 3, 18, 32, 'rgba(200,230,250,0.85)', 1], ['r', 6, 6, 4, 4, '#f6d55c'], ['r', 12, 6, 4, 4, '#93c47d'], ['r', 6, 14, 4, 4, '#e06666'], ['r', 12, 14, 4, 4, '#6fa8dc'], ['r', 6, 22, 4, 4, '#f6b26b'], ['r', 12, 22, 4, 4, '#c27ba0'], ['r', 24, 6, 5, 10, '#222'], ['r', 24, 30, 6, 6, '#222']] });
  def({ id: 'ticket_machine', name: 'Parking Pay Station', z: 34, top: '#f1c232', side: '#bf9000', interact: 'vend', vend: 'parking',
    front: [['r', 6, 4, 20, 10, '#222'], ['r', 10, 18, 12, 3, '#555'], ['t', 'PAY', 16, 28, '#222', 7]] });
  def({ id: 'blanket_warmer', name: 'Blanket Warmer', z: 42, top: '#e8e8e8', side: '#c0c6cc', interact: 'vend', vend: 'blankets',
    front: [['r', 4, 3, 24, 34, 'rgba(255,220,180,0.8)', 1], ['r', 6, 6, 20, 6, '#f4b183', 1], ['r', 6, 14, 20, 6, '#f4b183', 1], ['r', 6, 22, 20, 6, '#f4b183', 1], ['c', 26, 2, 2, '#e06666']] });
  def({ id: 'scrub_dispenser', name: 'Scrub Dispenser', z: 44, top: '#7fb6d6', side: '#5f96b6', interact: 'vend', vend: 'scrubs',
    front: [['r', 4, 4, 24, 20, '#333'], ['r', 8, 8, 16, 12, '#9fc5e8'], ['r', 6, 28, 20, 6, '#222']] });
  def({ id: 'gown_cart', name: 'Gown Cart', z: 30, top: '#a7c7e7', side: '#7fa7c7', interact: 'vend', vend: 'gowns',
    detail: [['rr', 4, 4, 24, 8, 2, '#c5dcf0', 1], ['rr', 4, 14, 24, 8, 2, '#c5dcf0', 1]] });
  def({ id: 'supply_dispenser', name: 'Supply Station', z: 44, top: '#e8e8e8', side: '#3d85c6', interact: 'vend', vend: 'supplies',
    front: [['r', 4, 4, 24, 26, '#cfe2f3', 1], ['r', 8, 8, 6, 6, '#fff'], ['r', 18, 8, 6, 6, '#a6d0f0'], ['r', 8, 18, 6, 6, '#f1d38b'], ['r', 18, 18, 6, 6, '#c5a8f0']] });
  def({ id: 'lab_supply', name: 'Lab Supply Cabinet', z: 44, top: '#e8e8e8', side: '#8e7cc3', interact: 'vend', vend: 'lab',
    front: [['r', 4, 4, 24, 30, 'rgba(220,210,240,0.9)', 1], ['l', 4, 18, 28, 18, '#8e7cc3', 1]] });
  def({ id: 'sink', name: 'Sink', z: 20, top: '#e8e8e8', side: '#c9c9c9', interact: 'faucet',
    detail: [['rr', 5, 6, 22, 16, 5, '#b8c6d1', 1], ['l', 16, -6, 16, 6, '#888', 2.5], ['c', 16, -6, 2.5, '#aaa', 1]],
    onDraw: (ctx, x, y, w, h, p, t) => { ctx.strokeStyle = 'rgba(120,180,230,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(16 + x, y + 2); ctx.lineTo(16 + x + Math.sin(t * 20), y + 14); ctx.stroke(); } });
  def({ id: 'water_cooler', name: 'Water Cooler', z: 34, top: '#e8e8e8', side: '#c9c9c9', interact: 'faucet',
    detail: [['rr', 8, -18, 16, 22, 6, 'rgba(120,180,230,0.8)', 1]], front: [['r', 8, 6, 5, 4, '#6fa8dc'], ['r', 19, 6, 5, 4, '#e06666']] });
  def({ id: 'ice_machine', name: 'Ice Machine', z: 36, top: '#e3e9ee', side: '#b9c4cf', interact: 'faucet',
    front: [['r', 6, 6, 20, 12, '#333'], ['r', 10, 22, 12, 8, '#9fc5e8']] });
  def({ id: 'coffee_urn', name: 'Coffee Urn', z: 28, top: '#c9d2da', side: '#8e9aa6', interact: 'faucet', recept: 'urn', round: 10,
    detail: [['c', 16, 14, 9, '#a0522d', 1]], front: [['r', 13, 12, 6, 4, '#333']] });
  def({ id: 'soda_fountain', name: 'Soda Fountain', z: 30, top: '#e8e8e8', side: '#cc4125', interact: 'faucet',
    front: [['r', 3, 4, 7, 10, '#93c47d'], ['r', 12, 4, 7, 10, '#cc0000'], ['r', 21, 4, 7, 10, '#f6b26b']] });
  def({ id: 'stove_kettle', name: 'Tea Station', z: 20, top: '#efe8dc', interact: 'faucet',
    detail: [['rr', 6, -8, 14, 14, 5, '#cc4125', 1], ['rr', 22, 4, 8, 10, 2, '#fff', 1]] });
  def({ id: 'tv_cart', name: 'TV Cart', z: 34, top: '#444', interact: 'tv', light: 40,
    detail: [['rr', 0, -20, 32, 22, 2, '#222', 1], ['r', 2, -18, 28, 17, SCREEN]] });
  def({ id: 'scale', name: 'Patient Scale', kind: 'floor', interact: 'scale', place: 'any',
    draw: (ctx, x, y) => { U.rr(ctx, x + 4, y + 8, 24, 20, 3, '#ddd', 1); U.rr(ctx, x + 9, y + 2, 14, 8, 2, '#333', 1); ctx.fillStyle = '#9fe29f'; ctx.fillRect(x + 11, y + 4, 10, 4); } });
  def({ id: 'confetti_cannon', name: 'Confetti Cannon', z: 18, top: '#8e7cc3', side: '#674ea7', interact: 'confetti',
    detail: [['p', [8, 8, 24, -14, 30, -8, 14, 14], '#f1c232', 1]] });
  def({ id: 'mirror', name: 'Therapy Mirror', kind: 'wall', w: 2,
    draw: (ctx, x, y) => { U.rr(ctx, x + 4, y + 1, 56, 24, 2, 'rgba(200,225,240,0.95)', 1); ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x + 10, y + 20); ctx.lineTo(x + 22, y + 4); ctx.stroke(); } });

  // ---------- wall-mounted ----------
  def({ id: 'tv', name: 'Waiting Room TV', kind: 'wall', interact: 'tv', light: 40,
    draw: (ctx, x, y, w, h, p, t) => {
      U.rr(ctx, x + 2, y + 2, 28, 18, 2, '#222', 1);
      if (p.state && p.state.on) { for (let i = 0; i < 18; i++) { ctx.fillStyle = Math.random() > 0.5 ? '#ddd' : '#555'; ctx.fillRect(x + 4 + Math.random() * 22, y + 4 + Math.random() * 13, 3, 2); } }
      else { ctx.fillStyle = '#6fa8dc'; ctx.fillRect(x + 4, y + 4, 24, 14); ctx.fillStyle = '#93c47d'; ctx.fillRect(x + 4, y + 12, 24, 6); U.ellipse(ctx, x + 22, y + 8, 3, 3, '#f6d55c'); }
    } });
  def({ id: 'painting', name: 'Framed Landscape', kind: 'wall',
    draw: (ctx, x, y, w, h, p) => { U.rr(ctx, x + 4, y + 3, 24, 18, 1, '#c9a227', 1); ctx.fillStyle = ['#9fc5e8', '#f9cb9c', '#b6d7a8'][(p.seed || 0) % 3]; ctx.fillRect(x + 7, y + 6, 18, 12); ctx.fillStyle = '#6aa84f'; ctx.beginPath(); ctx.moveTo(x + 7, y + 18); ctx.lineTo(x + 14, y + 10); ctx.lineTo(x + 25, y + 18); ctx.fill(); } });
  def({ id: 'portrait', name: 'Portrait of the Founder', kind: 'wall',
    draw: (ctx, x, y) => { U.rr(ctx, x + 6, y + 1, 20, 24, 1, '#6b3f22', 1); ctx.fillStyle = '#3d2b1f'; ctx.fillRect(x + 9, y + 4, 14, 18); U.ellipse(ctx, x + 16, y + 11, 4, 5, '#e0b48a'); ctx.fillStyle = '#222'; ctx.fillRect(x + 11, y + 16, 10, 6); } });
  def({ id: 'donor_wall', name: 'Donor Recognition Wall', kind: 'wall', w: 3, tags: 'glass',
    draw: (ctx, x, y) => { U.rr(ctx, x + 2, y + 1, 92, 24, 2, '#e6dcc8', 1); ctx.fillStyle = '#7a5230'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('WITH GRATITUDE', x + 48, y + 8); for (let i = 0; i < 12; i++) { ctx.fillStyle = '#c9a227'; ctx.fillRect(x + 8 + (i % 6) * 14, y + 12 + Math.floor(i / 6) * 6, 10, 3); } } });
  def({ id: 'whiteboard', name: 'Whiteboard', kind: 'wall', w: 2, interact: 'whiteboard',
    draw: (ctx, x, y, w, h, p) => {
      U.rr(ctx, x + 3, y + 2, 58, 22, 2, '#ffffff', '#999');
      ctx.strokeStyle = '#3d85c6'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 8, y + 8); ctx.lineTo(x + 30, y + 8); ctx.moveTo(x + 8, y + 13); ctx.lineTo(x + 24, y + 13); ctx.stroke();
      const n = (p.state && p.state.uses) || 0; const r = U.rng((p.seed || 1) + 7);
      ctx.strokeStyle = '#cc0000'; ctx.lineWidth = 1.4;
      for (let i = 0; i < Math.min(n, 6); i++) { ctx.beginPath(); ctx.moveTo(x + 8 + r() * 46, y + 6 + r() * 14); for (let k = 0; k < 4; k++) ctx.lineTo(x + 8 + r() * 46, y + 6 + r() * 14); ctx.stroke(); }
      if (n > 0) { ctx.fillStyle = '#cc0000'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('HONK', x + 44, y + 20); }
    } });
  def({ id: 'light_switch', name: 'Light Switch', kind: 'wall', interact: 'light',
    draw: (ctx, x, y, w, h, p) => { U.rr(ctx, x + 11, y + 6, 10, 15, 2, '#f3f3f3', 1); U.rr(ctx, x + 14, (p.state && p.state.on) ? y + 14 : y + 8, 4, 5, 1, '#999', 1); } });
  def({ id: 'phone', name: 'Wall Phone', kind: 'wall', interact: 'phone',
    draw: (ctx, x, y, w, h, p, t) => { U.rr(ctx, x + 10, y + 4, 12, 18, 2, '#ddd', 1); U.rr(ctx, x + 8, y + 6, 4, 14, 2, '#444', 1); if (p.state && p.state.on && Math.sin(t * 30) > 0) { ctx.fillStyle = '#e06666'; ctx.fillText ? null : 0; U.ellipse(ctx, x + 26, y + 6, 2, 2, '#e06666'); } } });
  def({ id: 'clock', name: 'Clock', kind: 'wall',
    draw: (ctx, x, y, w, h, p, t) => { U.ellipse(ctx, x + 16, y + 12, 9, 9, '#fff', 1); ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5; const a = t * 0.1; ctx.beginPath(); ctx.moveTo(x + 16, y + 12); ctx.lineTo(x + 16 + Math.cos(a) * 6, y + 12 + Math.sin(a) * 6); ctx.moveTo(x + 16, y + 12); ctx.lineTo(x + 16, y + 7); ctx.stroke(); } });
  def({ id: 'sanitizer_station', name: 'Sanitizer Dispenser', kind: 'wall', interact: 'squirt',
    draw: (ctx, x, y) => { U.rr(ctx, x + 10, y + 3, 12, 18, 3, '#fff', 1); ctx.fillStyle = '#6fa8dc'; ctx.fillRect(x + 12, y + 7, 8, 6); ctx.fillStyle = '#999'; ctx.fillRect(x + 14, y + 19, 4, 3); } });
  def({ id: 'xray_viewbox', name: 'X-ray Lightbox', kind: 'wall', w: 2, interact: 'light_box', light: 30,
    draw: (ctx, x, y, w, h, p) => { const on = !(p.state && p.state.on); U.rr(ctx, x + 4, y + 2, 56, 22, 2, on ? '#eef6ff' : '#555', 1); if (on) { ctx.fillStyle = '#2b3440'; ctx.fillRect(x + 8, y + 4, 22, 18); ctx.fillRect(x + 34, y + 4, 22, 18); ctx.strokeStyle = '#dfe7ef'; ctx.lineWidth = 1.5; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + 11, y + 7 + i * 4); ctx.lineTo(x + 27, y + 7 + i * 4); ctx.stroke(); } ctx.beginPath(); ctx.arc(x + 45, y + 13, 6, 0, U.TAU); ctx.stroke(); } } });
  def({ id: 'treatment_bell', name: 'End-of-Treatment Bell', kind: 'wall', interact: 'bell',
    draw: (ctx, x, y, w, h, p, t) => {
      U.rr(ctx, x + 3, y + 1, 26, 24, 2, '#6b4a2e', 1);
      const sw = p.state && p.state.t > 0 ? Math.sin(t * 25) * 0.4 * p.state.t : 0;
      ctx.save(); ctx.translate(x + 16, y + 6); ctx.rotate(sw);
      ctx.beginPath(); ctx.moveTo(-7, 12); ctx.quadraticCurveTo(-7, 0, 0, 0); ctx.quadraticCurveTo(7, 0, 7, 12); ctx.closePath(); ctx.fillStyle = '#e3b93c'; ctx.fill(); ctx.strokeStyle = U.OUT; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#f1c232'; ctx.font = 'bold 5px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('RING ME', x + 16, y + 23);
    } });
  def({ id: 'wind_chime', name: 'Wind Chime', kind: 'static', z: 30, top: '#7a5230', interact: 'bell', place: 'any',
    draw: (ctx, x, y, w, h, p, t) => { ctx.fillStyle = '#7a5230'; ctx.fillRect(x + 14, y - 20, 4, 44); ctx.fillRect(x + 6, y - 20, 20, 3); for (let i = 0; i < 4; i++) { const sw = Math.sin(t * 2 + i) * 2 * (p.state && p.state.t > 0 ? 3 : 1); ctx.fillStyle = '#c9d2da'; ctx.fillRect(x + 7 + i * 5 + sw, y - 16, 2, 12 + i * 2); } } });
  def({ id: 'exit_sign', name: 'Exit Sign', kind: 'wall', light: 30,
    draw: (ctx, x, y) => { U.rr(ctx, x + 6, y + 4, 20, 10, 1, '#1a1a1a', 1); ctx.fillStyle = '#3f3'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('EXIT', x + 16, y + 11.5); } });

  // ---------- cut targets ----------
  def({ id: 'balloons', name: 'Balloon Bouquet', kind: 'static', solid: false, z: 0, cut: 'pop', place: 'any',
    draw: (ctx, x, y, w, h, p, t) => {
      if (p.state && p.state.cut) { U.ellipse(ctx, x + 16, y + 26, 4, 2, '#888'); return; }
      U.ellipse(ctx, x + 16, y + 28, 5, 2, 'rgba(0,0,0,0.2)'); ctx.fillStyle = '#888'; ctx.fillRect(x + 12, y + 24, 8, 4);
      const cols = ['#e06666', '#6fa8dc', '#f6d55c', '#93c47d', '#c27ba0'];
      for (let i = 0; i < 5; i++) {
        const bx = x + 16 + Math.cos(i * 1.3) * 10 + Math.sin(t + i) * 1.5, by = y - 30 + Math.sin(i * 1.9) * 8;
        ctx.strokeStyle = '#999'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x + 16, y + 24); ctx.lineTo(bx, by + 9); ctx.stroke();
        U.ellipse(ctx, bx, by, 7, 9, cols[i], 1);
      }
    } });
  def({ id: 'ribbon', name: 'Ceremonial Ribbon', kind: 'static', solid: true, w: 3, z: 0, cut: 'ribbon', place: 'center',
    draw: (ctx, x, y, w, h, p, t) => {
      ctx.fillStyle = '#c9a227'; ctx.fillRect(x + 2, y - 10, 5, 34); ctx.fillRect(x + 89, y - 10, 5, 34);
      if (p.state && p.state.cut) {
        ctx.fillStyle = '#cc0000'; ctx.fillRect(x + 6, y - 4, 10, 4); ctx.fillRect(x + 80, y - 4, 10, 4); return;
      }
      ctx.fillStyle = '#cc0000'; ctx.beginPath(); ctx.moveTo(x + 6, y - 6); ctx.quadraticCurveTo(x + 48, y + 2 + Math.sin(t * 2) * 2, x + 90, y - 6); ctx.lineTo(x + 90, y - 1); ctx.quadraticCurveTo(x + 48, y + 7 + Math.sin(t * 2) * 2, x + 6, y - 1); ctx.fill();
      U.ellipse(ctx, x + 48, y + 2, 8, 5, '#aa0000', 1);
    } });
  def({ id: 'caution_tape', name: 'Caution Tape', kind: 'static', solid: true, w: 2, z: 0, cut: 'tape', place: 'any',
    draw: (ctx, x, y, w, h, p) => {
      if (p.state && p.state.cut) { ctx.fillStyle = '#f1c232'; ctx.fillRect(x + 2, y + 20, 12, 3); ctx.fillRect(x + 48, y + 22, 14, 3); return; }
      ctx.fillStyle = '#ff8c1a'; ctx.fillRect(x + 2, y - 4, 4, 32); ctx.fillRect(x + 58, y - 4, 4, 32);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#222' : '#f1c232'; ctx.fillRect(x + 6 + i * 9, y + 2, 9, 6); }
      ctx.strokeStyle = U.OUT; ctx.lineWidth = 1; ctx.strokeRect(x + 6, y + 2, 52, 6);
    } });
  def({ id: 'supply_box', name: 'Sealed Supply Box', z: 18, top: '#d9b98c', side: '#b08f62', cut: 'box', vend: 'supplies',
    detail: [['l', 16, 0, 16, 32, '#c9a46e', 4], ['r', 4, 20, 10, 6, '#fff', 1]],
    draw: null });
  def({ id: 'linen_bag', name: 'Linen Bag', z: 22, top: '#e3e9ee', cut: 'bag', vend: 'linen',
    draw: (ctx, x, y, w, h, p) => { if (p.state && p.state.cut) { U.ellipse(ctx, x + 16, y + 20, 12, 6, '#d9e2ea', 1); return; } U.ellipse(ctx, x + 16, y + 26, 13, 6, 'rgba(0,0,0,0.15)'); ctx.beginPath(); ctx.moveTo(x + 4, y + 26); ctx.quadraticCurveTo(x + 2, y - 4, x + 16, y - 10); ctx.quadraticCurveTo(x + 30, y - 4, x + 28, y + 26); ctx.closePath(); ctx.fillStyle = '#e3e9ee'; ctx.fill(); ctx.strokeStyle = U.OUT; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = '#6fa8dc'; ctx.fillRect(x + 8, y + 4, 16, 4); } });

  // ---------- floor decals ----------
  def({ id: 'rug', name: 'Rug', kind: 'floor', w: 2, h: 2, place: 'center',
    draw: (ctx, x, y, w, h, p) => { const c = ['#c27ba0', '#6fa8dc', '#e69138', '#93c47d'][(p.seed || 0) % 4]; U.rr(ctx, x + 4, y + 4, 56, 56, 6, U.rgba(c, 0.5), U.rgba(c, 0.9)); U.rr(ctx, x + 12, y + 12, 40, 40, 4, null, U.rgba(c, 0.7)); } });
  def({ id: 'play_mat', name: 'Play Mat', kind: 'floor', w: 3, h: 2, place: 'center',
    draw: (ctx, x, y) => { const cols = ['#e06666', '#6fa8dc', '#f6d55c', '#93c47d']; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { ctx.fillStyle = cols[(i + j) % 4]; ctx.fillRect(x + i * 16, y + j * 16, 16, 16); } } });
  def({ id: 'yoga_mat', name: 'Yoga Mat', kind: 'floor', h: 2, place: 'any',
    draw: (ctx, x, y, w, h, p) => { U.rr(ctx, x + 6, y + 2, 20, 60, 3, ['#8e7cc3', '#45818e', '#c27ba0'][(p.seed || 0) % 3], 1); } });
  def({ id: 'labyrinth', name: 'Walking Labyrinth', kind: 'floor', w: 3, h: 3, place: 'center',
    draw: (ctx, x, y) => { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; for (let r = 8; r < 46; r += 8) { ctx.beginPath(); ctx.arc(x + 48, y + 48, r, 0.3, U.TAU - 0.3); ctx.stroke(); } } });
  def({ id: 'helipad', name: 'Helipad', kind: 'floor', w: 4, h: 4, place: 'center',
    draw: (ctx, x, y) => { ctx.fillStyle = '#4a4f54'; ctx.beginPath(); ctx.arc(x + 64, y + 64, 60, 0, U.TAU); ctx.fill(); ctx.strokeStyle = '#f1c232'; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = 'bold 56px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', x + 64, y + 66); } });
  def({ id: 'nest', name: "Goose's Nest", kind: 'floor', w: 2, h: 2, recept: 'nest', place: 'any',
    draw: (ctx, x, y, w, h, p, t) => {
      U.ellipse(ctx, x + 32, y + 34, 28, 18, '#c9a46e', 1);
      ctx.strokeStyle = '#a07c44'; ctx.lineWidth = 2;
      for (let i = 0; i < 18; i++) { const a = i * 0.7; ctx.beginPath(); ctx.moveTo(x + 32 + Math.cos(a) * 26, y + 34 + Math.sin(a) * 16); ctx.lineTo(x + 32 + Math.cos(a + 0.9) * 20, y + 34 + Math.sin(a + 0.9) * 12); ctx.stroke(); }
      U.ellipse(ctx, x + 32, y + 34, 16, 9, '#8f6c3a');
    } });
  def({ id: 'elevator', name: 'Elevator', kind: 'wall', w: 2, interact: 'elevator', light: 40,
    draw: (ctx, x, y, w, h, p, t, world) => {
      const open = world && world.exitOpen ? U.clamp(world.exitOpenAnim || 0, 0, 1) : 0;
      U.rr(ctx, x + 2, y - 2, 60, 28, 2, '#8e9aa6', 1);
      ctx.fillStyle = '#2a2f36'; ctx.fillRect(x + 6, y + 2, 52, 24);
      const dw = 26 * (1 - open * 0.85);
      ctx.fillStyle = '#c9d2da'; ctx.fillRect(x + 6, y + 2, dw, 24); ctx.fillRect(x + 58 - dw, y + 2, dw, 24);
      ctx.strokeStyle = '#8e9aa6'; ctx.lineWidth = 1; ctx.strokeRect(x + 6, y + 2, dw, 24); ctx.strokeRect(x + 58 - dw, y + 2, dw, 24);
      if (open > 0.3) { ctx.fillStyle = 'rgba(255,240,170,' + (0.4 + 0.3 * Math.sin(t * 4)) + ')'; ctx.fillRect(x + 6 + dw, y + 2, 52 - dw * 2, 24); }
      U.ellipse(ctx, x + 32, y - 6, 4, 3, world && world.exitOpen ? '#7CFC00' : '#e06666', 1);
    } });

  // ======================= DYNAMIC (pushable / breakable) =======================
  const dyn = (o) => def(Object.assign({ kind: 'dyn', solid: false, place: 'wall' }, o));
  dyn({ id: 'wheelchair', name: 'Wheelchair', r: 12, mass: 1.6, push: true, tags: 'metal',
    icon: [['l', -10, -2, -10, -24, '#555', 3], ['l', 10, -2, 10, -24, '#555', 3], ['rr', -10, -22, 20, 12, 3, '#3d85c6', 1], ['rr', -10, -12, 20, 6, 2, '#2f6ea8', 1], ['e', -12, -6, 3, 8, '#333', 1], ['e', 12, -6, 3, 8, '#333', 1]] });
  dyn({ id: 'gurney', name: 'Gurney', r: 15, mass: 2.2, push: true, tags: 'metal',
    icon: [['rr', -16, -16, 32, 12, 3, '#fff', 1], ['rr', -16, -16, 9, 12, 3, '#eef3f8', 1], ['l', -12, -4, -12, 0, '#555', 2], ['l', 12, -4, 12, 0, '#555', 2], ['c', -12, 1, 2.5, '#333'], ['c', 12, 1, 2.5, '#333']] });
  dyn({ id: 'iv_pole', name: 'IV Pole', r: 7, mass: 0.7, push: true, tags: 'metal',
    icon: [['l', 0, 0, 0, -44, '#9aa3ab', 2.5], ['l', -7, -44, 7, -44, '#9aa3ab', 2], ['rr', -6, -42, 8, 11, 3, 'rgba(220,240,255,0.9)', 1], ['rr', 1, -36, 7, 9, 3, 'rgba(220,240,255,0.9)', 1], ['l', -7, 0, 7, 0, '#555', 2], ['l', 0, -3, 0, 3, '#555', 2]] });
  dyn({ id: 'supply_cart', name: 'Supply Cart', r: 13, mass: 2, push: true, tags: 'metal',
    icon: [['rr', -13, -26, 26, 22, 2, '#c9d2da', 1], ['l', -13, -15, 13, -15, '#8e9aa6', 1.5], ['r', -10, -24, 8, 7, '#a6d0f0', 1], ['r', 1, -24, 9, 7, '#f6d55c', 1], ['r', -10, -13, 18, 7, '#fff', 1], ['c', -10, -2, 2.5, '#333'], ['c', 10, -2, 2.5, '#333']] });
  dyn({ id: 'med_cart', name: 'Medication Cart', r: 12, mass: 2, push: true, tags: 'metal',
    icon: [['rr', -12, -28, 24, 24, 2, '#6fa8dc', 1], ['l', -12, -20, 12, -20, '#3d6db0', 1], ['l', -12, -13, 12, -13, '#3d6db0', 1], ['rr', -8, -34, 16, 7, 1, DARK, 1], ['c', -9, -2, 2.5, '#333'], ['c', 9, -2, 2.5, '#333']] });
  dyn({ id: 'food_cart', name: 'Meal Tray Cart', r: 13, mass: 2.2, push: true, tags: 'metal',
    icon: [['rr', -13, -32, 26, 28, 2, STEEL, 1], ['l', -13, -24, 13, -24, '#8e9aa6', 1], ['l', -13, -16, 13, -16, '#8e9aa6', 1], ['l', -13, -8, 13, -8, '#8e9aa6', 1], ['c', -10, -2, 2.5, '#333'], ['c', 10, -2, 2.5, '#333']] });
  dyn({ id: 'snack_cart', name: 'Volunteer Snack Cart', r: 13, mass: 1.6, push: true,
    icon: [['rr', -13, -24, 26, 20, 3, '#f6b26b', 1], ['r', -10, -30, 6, 7, '#93c47d', 1], ['r', -2, -30, 6, 7, '#f6d55c', 1], ['r', 6, -30, 5, 7, '#e06666', 1], ['t', 'SNACKS', 0, -14, '#7f3f00', 6], ['c', -10, -2, 2.5, '#333'], ['c', 10, -2, 2.5, '#333']] });
  dyn({ id: 'book_cart', name: 'Book Cart', r: 12, mass: 1.5, push: true, topple: true, val: 30, fx: 'paper',
    icon: [['rr', -12, -24, 24, 20, 2, '#7a5230', 1], ['r', -10, -30, 4, 8, '#cc4125'], ['r', -5, -31, 4, 9, '#3d85c6'], ['r', 0, -30, 5, 8, '#6aa84f'], ['r', 6, -31, 4, 9, '#f1c232'], ['c', -9, -2, 2.5, '#333'], ['c', 9, -2, 2.5, '#333']] });
  dyn({ id: 'linen_cart', name: 'Linen Cart', r: 13, mass: 1.6, push: true,
    icon: [['rr', -13, -26, 26, 22, 3, '#3d85c6', 1], ['rr', -11, -30, 22, 8, 4, '#fff', 1], ['c', -10, -2, 2.5, '#333'], ['c', 10, -2, 2.5, '#333']] });
  dyn({ id: 'case_cart', name: 'Case Cart', r: 13, mass: 2.5, push: true, tags: 'metal',
    icon: [['rr', -13, -32, 26, 28, 2, '#d0d6dc', 1], ['r', -10, -28, 20, 20, 'rgba(160,210,240,0.6)', 1], ['c', -10, -2, 2.5, '#333'], ['c', 10, -2, 2.5, '#333']] });
  dyn({ id: 'office_chair', name: 'Rolling Office Chair', r: 9, mass: 0.8, push: true,
    icon: [['rr', -8, -24, 16, 12, 4, '#333', 1], ['e', 0, -10, 9, 5, '#444', 1], ['l', 0, -6, 0, -1, '#555', 2], ['c', -6, 0, 2, '#222'], ['c', 6, 0, 2, '#222']] });
  dyn({ id: 'stool', name: 'Rolling Stool', r: 7, mass: 0.5, push: true,
    icon: [['e', 0, -10, 8, 5, '#555', 1], ['l', 0, -6, 0, -1, '#777', 2], ['c', -5, 0, 1.8, '#222'], ['c', 5, 0, 1.8, '#222']] });
  dyn({ id: 'mop_bucket', name: 'Mop Bucket', r: 9, mass: 1.2, push: true, spill: true,
    icon: [['rr', -9, -14, 18, 13, 3, '#f1c232', 1], ['e', 0, -14, 8, 3, '#6fa8dc', 1], ['l', 4, -14, 9, -34, '#b5835a', 2], ['c', -7, -1, 2, '#333'], ['c', 7, -1, 2, '#333']] });
  dyn({ id: 'wet_floor_sign', name: 'Wet Floor Sign', r: 8, mass: 0.4, push: true, topple: true, val: 15,
    icon: [['p', [-8, 0, -3, -26, 3, -26, 8, 0], '#f1c232', 1], ['t', '!', 0, -12, '#222', 10]] });
  dyn({ id: 'traffic_cone', name: 'Traffic Cone', r: 7, mass: 0.3, push: true, topple: true, val: 15,
    icon: [['r', -8, -3, 16, 3, '#ff7b1a', 1], ['p', [-6, -3, -1.5, -22, 1.5, -22, 6, -3], '#ff7b1a', 1], ['r', -4.5, -12, 9, 3, '#fff']] });
  dyn({ id: 'trash_can', name: 'Trash Can', r: 9, mass: 0.6, push: true, topple: true, val: 20, fx: 'trash',
    icon: [['p', [-9, -22, 9, -22, 7, 0, -7, 0], '#7d848b', 1], ['e', 0, -22, 9, 3, '#5d656c', 1]] });
  dyn({ id: 'easel', name: 'Easel', r: 9, mass: 0.5, push: true, topple: true, val: 25, fx: 'paper',
    icon: [['l', -8, 0, 0, -36, '#a0714a', 2.5], ['l', 8, 0, 0, -36, '#a0714a', 2.5], ['r', -10, -32, 20, 18, '#fff', 1], ['c', -3, -24, 3, '#e06666'], ['c', 4, -21, 3, '#6fa8dc']] });
  dyn({ id: 'mannequin', name: 'Wig Mannequin', r: 8, mass: 0.6, push: true, topple: true, val: 30,
    icon: [['l', 0, 0, 0, -22, '#666', 2.5], ['l', -6, 0, 6, 0, '#666', 2.5], ['e', 0, -28, 7, 8, '#f3e3d0', 1], ['e', 0, -32, 8, 6, '#8b5a2b', 1]] });
  dyn({ id: 'block_tower', name: 'Block Tower', r: 8, mass: 0.3, push: true, topple: true, val: 20, fx: 'blocks',
    icon: [['r', -6, -8, 12, 8, '#e06666', 1], ['r', -5, -16, 10, 8, '#6fa8dc', 1], ['r', -6, -24, 12, 8, '#f6d55c', 1], ['r', -4, -31, 8, 7, '#93c47d', 1]] });
  dyn({ id: 'chart_stack', name: 'Stack of Charts', r: 8, mass: 0.4, push: true, topple: true, val: 25, fx: 'paper',
    icon: [['r', -8, -6, 16, 6, '#cc4125', 1], ['r', -7, -12, 15, 6, '#3d85c6', 1], ['r', -8, -18, 16, 6, '#6aa84f', 1], ['r', -7, -24, 15, 6, '#cc4125', 1], ['r', -8, -30, 16, 6, '#f1c232', 1]] });
  // breakables
  dyn({ id: 'vase', name: 'Decorative Vase', r: 7, mass: 0.4, brk: true, val: 40, fx: 'ceramic',
    icon: [['p', [-4, 0, -7, -12, -4, -22, 4, -22, 7, -12, 4, 0], '#5b8fd6', 1], ['c', 0, -26, 5, '#e06666', 1], ['c', -4, -27, 3, '#f6d55c', 1]] });
  dyn({ id: 'potted_plant', name: 'Potted Plant', r: 8, mass: 0.6, brk: true, val: 30, fx: 'plant',
    icon: [['p', [-7, -12, 7, -12, 5, 0, -5, 0], '#c4703a', 1], ['e', 0, -20, 10, 9, '#5f9e4f', 1], ['e', -5, -18, 5, 5, '#6fb35d'], ['e', 5, -23, 5, 5, '#4f8c40']] });
  dyn({ id: 'lamp', name: 'Floor Lamp', r: 7, mass: 0.4, brk: true, val: 35, fx: 'glass', light: 70,
    icon: [['l', 0, 0, 0, -36, '#555', 2], ['l', -6, 0, 6, 0, '#555', 2.5], ['p', [-8, -34, 8, -34, 5, -46, -5, -46], '#f6e3a8', 1]] });
  dyn({ id: 'coffee_pot', name: 'Coffee Pot', r: 6, mass: 0.3, brk: true, val: 35, fx: 'glass', spill: true,
    icon: [['p', [-6, 0, -7, -12, -4, -16, 4, -16, 7, -12, 6, 0], 'rgba(200,230,250,0.85)', 1], ['p', [-6, -1, -6.5, -8, 6.5, -8, 6, -1], '#6b3f22'], ['rr', -5, -20, 10, 5, 2, '#222', 1], ['a', 8, -8, 4, -1.3, 1.3, '#222', 2]] });
  dyn({ id: 'snow_globe', name: 'Snow Globe', r: 6, mass: 0.3, brk: true, val: 40, fx: 'glass', spill: true,
    icon: [['r', -6, -4, 12, 4, '#7a5230', 1], ['c', 0, -11, 8, 'rgba(210,235,250,0.85)', 1], ['p', [-3, -6, 0, -14, 3, -6], '#2f6b3a'], ['c', -3, -13, 0.8, '#fff'], ['c', 3, -10, 0.8, '#fff']] });
  dyn({ id: 'specimen_rack', name: 'Specimen Rack', r: 7, mass: 0.3, brk: true, val: 45, fx: 'glass',
    icon: [['r', -9, -5, 18, 5, '#c4a484', 1], ['rr', -7, -16, 3, 12, 1.5, '#e9f4fb', 1], ['rr', -2, -16, 3, 12, 1.5, '#e9f4fb', 1], ['rr', 3, -16, 3, 12, 1.5, '#e9f4fb', 1], ['r', -7, -17, 3, 3, '#a64d79'], ['r', -2, -17, 3, 3, '#3d85c6'], ['r', 3, -17, 3, 3, '#f1c232']] });
  dyn({ id: 'model_dna', name: 'DNA Model', r: 8, mass: 0.5, brk: true, val: 50, fx: 'blocks',
    icon: [['l', 0, 0, 0, -6, '#555', 2], ['pl', [-6, -6, 6, -14, -6, -22, 6, -30, -6, -38], '#e06666', 2.5], ['pl', [6, -6, -6, -14, 6, -22, -6, -30, 6, -38], '#3d85c6', 2.5]] });
  dyn({ id: 'glass_award', name: 'Glass Award', r: 6, mass: 0.3, brk: true, val: 55, fx: 'glass',
    icon: [['r', -6, -4, 12, 4, '#333', 1], ['p', [-5, -4, -3, -24, 3, -24, 5, -4], 'rgba(200,235,255,0.85)', 1], ['l', -1, -20, -1, -8, '#fff', 1]] });
  dyn({ id: 'globe', name: 'Desk Globe', r: 7, mass: 0.4, brk: true, val: 40, fx: 'blocks',
    icon: [['l', 0, 0, 0, -6, '#7a5230', 2], ['c', 0, -14, 8, '#6fa8dc', 1], ['e', -2, -15, 4, 3, '#6aa84f'], ['a', 0, -14, 10, -2.2, 0.9, '#c9a227', 1.5]] });
  dyn({ id: 'gnome', name: 'Garden Gnome', r: 7, mass: 0.4, brk: true, val: 40, fx: 'ceramic',
    icon: [['e', 0, -6, 6, 6, '#3d85c6', 1], ['c', 0, -14, 4, '#f3d2b0', 1], ['e', 0, -12, 4, 3, '#fff'], ['p', [-5, -16, 0, -30, 5, -16], '#cc0000', 1]] });
  dyn({ id: 'cake', name: 'Gala Cake', r: 11, mass: 0.8, brk: true, val: 90, fx: 'splat',
    icon: [['rr', -12, -14, 24, 14, 3, '#fff3e0', 1], ['rr', -9, -24, 18, 11, 3, '#fde3ec', 1], ['rr', -5, -31, 10, 8, 2, '#fff3e0', 1], ['l', 0, -31, 0, -37, '#f1c232', 1.5], ['c', 0, -38, 1.5, '#ff9900']] });
  dyn({ id: 'cider_tower', name: 'Cider Glass Tower', r: 10, mass: 0.6, brk: true, val: 80, fx: 'glass', spill: true,
    icon: [['p', [-10, 0, -8, -8, 8, -8, 10, 0], 'rgba(240,210,120,0.8)', 1], ['p', [-7, -8, -5, -16, 5, -16, 7, -8], 'rgba(240,210,120,0.8)', 1], ['p', [-4, -16, -2, -24, 2, -24, 4, -16], 'rgba(240,210,120,0.8)', 1]] });
  dyn({ id: 'cup_tower', name: 'Water Cup Pyramid', r: 8, mass: 0.3, brk: true, val: 30, fx: 'splat', spill: true,
    icon: [['r', -9, -6, 6, 6, '#fff', 1], ['r', -3, -6, 6, 6, '#fff', 1], ['r', 3, -6, 6, 6, '#fff', 1], ['r', -6, -12, 6, 6, '#fff', 1], ['r', 0, -12, 6, 6, '#fff', 1], ['r', -3, -18, 6, 6, '#fff', 1]] });
  dyn({ id: 'pill_pyramid', name: 'Pill Bottle Pyramid', r: 8, mass: 0.3, brk: true, val: 35, fx: 'blocks',
    icon: [['rr', -9, -7, 6, 7, 1, '#f6a04d', 1], ['rr', -3, -7, 6, 7, 1, '#f6a04d', 1], ['rr', 3, -7, 6, 7, 1, '#f6a04d', 1], ['rr', -6, -14, 6, 7, 1, '#f6a04d', 1], ['rr', 0, -14, 6, 7, 1, '#f6a04d', 1], ['rr', -3, -21, 6, 7, 1, '#f6a04d', 1]] });
  dyn({ id: 'art_sculpture', name: 'Lobby Sculpture', r: 10, mass: 1.2, brk: true, val: 70, fx: 'ceramic',
    icon: [['r', -9, -10, 18, 10, '#e0e0e0', 1], ['e', 0, -22, 8, 12, '#c27ba0', 1], ['e', 3, -34, 5, 6, '#8e7cc3', 1]] });
  dyn({ id: 'trophy_case', name: 'Trophy Case', r: 12, mass: 4, brk: true, val: 80, fx: 'glass',
    icon: [['rr', -14, -40, 28, 40, 2, 'rgba(200,230,250,0.6)', 1], ['l', -14, -20, 14, -20, '#999', 1.5], ['p', [-8, -24, -4, -24, -3, -34, -9, -34], '#f1c232'], ['p', [4, -24, 8, -24, 9, -32, 3, -32], '#c9d2da'], ['r', -6, -12, 12, 8, '#c9a227']] });

  // ======================= DECOR RECIPES =======================
  // per room type: [propId, count | fn(area) , rule?]
  const per = (k, max) => (a) => Math.min(max || 99, Math.max(0, Math.floor(a / k)));
  // ======================= GROUND FLOOR LOT, HEALING GARDENS, SKYWALKS =======================
  def({ id: 'sprinkler', name: 'Lawn Sprinkler', kind: 'floor', interact: 'sprinkler', place: 'any',
    draw: (ctx, x, y, w, h, p, t) => {
      U.ellipse(ctx, x + 16, y + 18, 6, 4, '#555', 1, 1); U.ellipse(ctx, x + 16, y + 16, 3, 2, '#999');
      if (p.state && p.state.on) { ctx.strokeStyle = 'rgba(170,220,250,0.85)'; ctx.lineWidth = 1.5; const a = t * 3; for (let i = 0; i < 3; i++) { const an = a + i * 2.1; ctx.beginPath(); ctx.moveTo(x + 16, y + 14); ctx.quadraticCurveTo(x + 16 + Math.cos(an) * 20, y - 14, x + 16 + Math.cos(an) * 40, y + 14 + Math.sin(an) * 18); ctx.stroke(); } }
    } });
  def({ id: 'birdbath', name: 'Birdbath', z: 18, top: '#d6cfc2', side: '#a99f8e', recept: 'fountain', interact: 'splash', place: 'any',
    draw: (ctx, x, y, w, h, p, t) => {
      U.ellipse(ctx, x + 16, y + 28, 10, 4, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = '#bdb3a2'; ctx.fillRect(x + 13, y + 4, 6, 24); ctx.strokeStyle = U.OUT; ctx.lineWidth = 1; ctx.strokeRect(x + 13, y + 4, 6, 24);
      U.ellipse(ctx, x + 16, y + 2, 14, 7, '#d6cfc2', 1, 1.2); U.ellipse(ctx, x + 16, y + 1, 10, 4.5, '#7fc0e6');
      U.ellipse(ctx, x + 16 + Math.sin(t * 2) * 3, y + 1, 2, 1, 'rgba(255,255,255,0.8)');
    } });
  def({ id: 'meditation_bench', name: 'Meditation Bench', w: 2, z: 8, top: '#b98b5e', side: '#7a5230', seats: [[18, 14], [46, 14]],
    detail: [['l', 4, 10, 60, 10, '#8e6a44', 1.5], ['l', 4, 20, 60, 20, '#8e6a44', 1.5]] });
  def({ id: 'rose_arbor', name: 'Rose Arbor', w: 2, z: 44, top: '#f3e9da', side: '#d6c7ad', solid: false, place: 'any',
    draw: (ctx, x, y) => {
      ctx.strokeStyle = '#f3e9da'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 6, y + 28); ctx.lineTo(x + 6, y - 16); ctx.quadraticCurveTo(x + 32, y - 40, x + 58, y - 16); ctx.lineTo(x + 58, y + 28); ctx.stroke();
      ctx.strokeStyle = U.OUT; ctx.lineWidth = 1; ctx.stroke();
      for (let i = 0; i < 9; i++) { const a = Math.PI + i * 0.39; U.ellipse(ctx, x + 32 + Math.cos(a) * 26, y - 14 + Math.sin(a) * 20, 4, 4, i % 2 ? '#e06666' : '#4f8c40'); }
    } });
  def({ id: 'golf_cart', name: 'Shuttle Golf Cart', kind: 'dyn', solid: false, place: 'any', r: 16, mass: 3, push: true, tags: ['metal'],
    icon: [['rr', -18, -26, 36, 6, 2, '#ffffff', 1], ['l', -15, -20, -15, -8, '#888', 2], ['l', 15, -20, 15, -8, '#888', 2], ['rr', -18, -12, 36, 10, 3, '#3d85c6', 1], ['rr', -10, -16, 14, 6, 2, '#2a5d8f', 1], ['c', -12, -1, 4, '#333', 1], ['c', 12, -1, 4, '#333', 1], ['t', 'SHUTTLE', 0, -23, '#3d85c6', 5]] });
  def({ id: 'walkway', name: 'Moving Walkway', kind: 'floor', w: 4, h: 1, place: 'center', interact: 'walkway',
    draw: (ctx, x, y, w, h, p, t) => {
      const dir = (p.state && p.state.dir) || 1, on = !(p.state && p.state.on);
      U.rr(ctx, x + 1, y + 3, w - 2, h - 6, 4, '#4a525a', 1, 1.2);
      ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 6, w - 8, h - 12); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
      const off = on ? ((t * 40 * dir) % 8 + 8) % 8 : 0;
      for (let k = -8; k < w; k += 8) { ctx.beginPath(); ctx.moveTo(x + k + off, y + 6); ctx.lineTo(x + k + off, y + h - 6); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = on ? '#f1c232' : '#888'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(dir > 0 ? '▶ ▶ ▶' : '◀ ◀ ◀', x + w / 2, y + h / 2);
    } });
  def({ id: 'skywalk_sign', name: 'Skywalk Wayfinding Sign', kind: 'wall', w: 2,
    draw: (ctx, x, y, w, h, p) => {
      U.rr(ctx, x + 4, y + 3, 56, 18, 2, '#2f5d8a', 1);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const labels = ['◀ PAVILION  INFUSION ▶', '◀ IMAGING  SURGERY ▶', '◀ RESEARCH  CLINICS ▶', '▲ ALL WINGS · SKYWALK'];
      ctx.fillText(labels[(p.seed || 0) % labels.length], x + 32, y + 12);
    } });
  def({ id: 'window_seat', name: 'Window Seat', w: 2, z: 10, top: '#9fc5e8', side: '#6f95b8', seats: [[18, 14], [46, 14]],
    detail: [['rr', 2, -10, 60, 10, 3, '#86b0d8', 1]] });
  def({ id: 'telescope', name: 'Coin Telescope', z: 30, top: '#3d85c6', side: '#2a5d8f', interact: 'aquarium', place: 'any',
    draw: (ctx, x, y) => { U.ellipse(ctx, x + 16, y + 26, 8, 3, 'rgba(0,0,0,0.2)'); ctx.fillStyle = '#555'; ctx.fillRect(x + 14, y + 2, 4, 24); ctx.save(); ctx.translate(x + 16, y); ctx.rotate(-0.4); U.rr(ctx, -12, -6, 24, 10, 4, '#3d85c6', 1, 1); ctx.restore(); } });
  def({ id: 'coffee_cart', name: 'Skywalk Coffee Cart', w: 2, z: 26, top: '#6b4a2e', side: '#4b321e', interact: 'vend', vend: 'coffee',
    detail: [['rr', 4, -14, 26, 14, 3, '#c9d2da', 1], ['c', 44, 6, 5, '#fff', 1], ['c', 54, 8, 4, '#fff', 1]],
    front: [['t', 'COFFEE', 32, 12, '#f3e9da', 7]] });

  CG.DECOR = {
    hall: [['planter', per(60, 3)], ['painting', per(50, 3)], ['bench', per(120, 2)], ['trash_can', 1], ['sanitizer_station', 1], ['potted_plant', per(100, 2)], ['exit_sign', 1], ['clock', 1], ['wheelchair', per(150, 1)]],
    lobby: [['waiting_chairs', per(45, 4)], ['planter', per(40, 4)], ['sofa', per(90, 2)], ['coffee_table', per(110, 1)], ['painting', per(40, 3)], ['potted_plant', per(60, 3)], ['trash_can', 1], ['clock', 1], ['rug', per(150, 1)], ['vase', 1]],
    waiting: [['waiting_chairs', per(28, 5)], ['tv', 1], ['coffee_table', per(80, 1)], ['planter', 1], ['potted_plant', 1], ['painting', per(50, 2)], ['trash_can', 1], ['water_cooler', per(90, 1)], ['clock', 1]],
    reception: [['reception_desk', 1], ['filing_cabinet', per(30, 2)], ['potted_plant', 1], ['painting', 1], ['office_chair', 1], ['clock', 1]],
    office: [['desk', per(30, 3)], ['bookshelf', per(40, 2)], ['filing_cabinet', per(40, 2)], ['office_chair', per(30, 2)], ['potted_plant', 1], ['painting', 1], ['whiteboard', per(60, 1)]],
    exam: [['exam_table', 1], ['sink', 1], ['cabinet', 1], ['stool', 1], ['chair', 1], ['painting', 1], ['sanitizer_station', 1]],
    infusion: [['recliner', per(14, 8)], ['iv_pole', per(18, 6)], ['side_table', per(40, 2)], ['tv', 1], ['potted_plant', 1], ['sanitizer_station', 1]],
    nurse: [['nurse_station', 1], ['workstation', per(50, 1)], ['med_cart', 1], ['cabinet', 1], ['office_chair', 1], ['whiteboard', 1], ['chart_stack', 1]],
    storage: [['shelf', per(16, 6)], ['supply_cart', 1], ['cabinet', per(40, 1)]],
    closet: [['shelf', per(20, 3)], ['sink', 1], ['mop_bucket', 1], ['wet_floor_sign', 1]],
    cafe: [['cafe_table', per(18, 10), 'center'], ['condiment_station', 1], ['trash_can', per(60, 2)], ['potted_plant', 1], ['painting', 1], ['tray_return', per(80, 1)]],
    kitchen: [['stove', 1], ['counter', per(40, 2)], ['fridge', 1], ['sink', 1], ['dish_rack', 1], ['food_cart', 1], ['shelf', per(60, 1)]],
    garden: [['tree', per(45, 5), 'any'], ['bench', per(45, 3)], ['flowerbed', per(40, 4)], ['planter', per(60, 2)], ['potted_plant', per(80, 2)]],
    plaza: [['bench', per(50, 3)], ['planter', per(40, 4)], ['tree', per(80, 2), 'any'], ['trash_can', 1]],
    garage: [['car', per(30, 8), 'any'], ['pillar', per(60, 4), 'center'], ['traffic_cone', per(40, 4)]],
    lab: [['lab_bench', per(25, 4)], ['fume_hood', per(70, 1)], ['fridge', 1], ['sink', 1], ['stool', per(40, 2)], ['specimen_rack', 1], ['whiteboard', 1]],
    pharmacy: [['pharmacy_shelf', per(20, 5)], ['pill_counter', 1], ['fridge', 1], ['stool', 1]],
    or: [['anesthesia_machine', 1], ['instrument_table', 1], ['cabinet', 1], ['stool', 1], ['iv_pole', 1], ['surgical_lights', 1]],
    vault: [['cabinet', 1], ['shelf', 1]],
    imaging: [['cabinet', 1], ['sink', 1], ['stool', 1], ['chair', 1]],
    control: [['workstation', per(20, 3)], ['office_chair', per(25, 2)], ['filing_cabinet', 1]],
    conference: [['conference_table', 1, 'center'], ['whiteboard', 1], ['tv', 1], ['office_chair', per(25, 4)], ['potted_plant', 1]],
    lounge: [['sofa', per(50, 2)], ['coffee_table', 1], ['fridge', 1], ['counter', 1], ['tv', 1], ['armchair', per(40, 2)], ['coffee_pot', 1], ['trash_can', 1]],
    ward: [['hospital_bed', per(30, 4)], ['iv_pole', per(30, 3)], ['chair', per(40, 2)], ['sanitizer_station', 1], ['tv', 1]],
    changing: [['locker', per(8, 6)], ['bench', 1], ['curtain', per(40, 2), 'any']],
    restroom: [['sink', per(20, 2)], ['trash_can', 1], ['sanitizer_station', 1]],
    playroom: [['play_mat', 1, 'center'], ['toy_chest', 1], ['kid_table', per(40, 2), 'center'], ['bean_bag', per(40, 2)], ['block_tower', per(50, 2)], ['easel', 1], ['painting', 1]],
    studio: [['yoga_mat', per(25, 5)], ['planter', per(50, 2)], ['potted_plant', 1], ['painting', 1]],
    laundry: [['washer', per(22, 4)], ['dryer', per(22, 4)], ['folding_table', 1], ['linen_cart', 1], ['shelf', 1]],
    dock: [['pallet', per(60, 3), 'any'], ['supply_box', per(40, 4)], ['traffic_cone', per(60, 2)], ['supply_cart', 1]],
    roof: [['hvac', per(80, 3), 'any'], ['planter', per(50, 3)], ['bench', per(80, 2)]],
    gala: [['round_table', per(60, 4), 'center'], ['planter', per(50, 2)], ['balloons', per(80, 2)]],
    elevator: [['bench', 1], ['planter', 1], ['painting', 1]],
    reading: [['reading_desk', per(18, 5)], ['office_chair', per(30, 2)]],
    sterile: [['shelf', per(30, 3)], ['counter', 1], ['case_cart', 1]],
    shop: [['display_shelf', per(25, 4)], ['counter', 1], ['potted_plant', 1]],
    library: [['bookshelf', per(18, 6)], ['armchair', per(40, 2)], ['coffee_table', 1], ['book_cart', 1], ['potted_plant', 1]],
    records: [['filing_cabinet', per(10, 8)], ['shelf', per(40, 1)]],
    quiet: [['armchair', per(30, 2)], ['planter', 1], ['painting', 1], ['lamp', 1]],
    lot: [['car', per(26, 10), 'any'], ['traffic_cone', per(50, 4)], ['trash_can', 1], ['planter', per(120, 1)]],
    healing: [['tree', per(50, 4), 'any'], ['flowerbed', per(35, 5)], ['meditation_bench', per(60, 2)], ['birdbath', per(90, 1)], ['planter', per(70, 2)], ['potted_plant', per(80, 1)], ['sprinkler', per(90, 1)]],
    skywalk: [['window_seat', per(60, 2)], ['planter', per(50, 3)], ['skywalk_sign', 1], ['painting', per(80, 1)], ['trash_can', 1], ['potted_plant', per(90, 1)]],
  };
  CG.ROOM_TYPES = Object.keys(CG.DECOR);

  // floor palettes per room type: [base, alt, pattern]
  CG.FLOORS = {
    hall: ['#ddd6c8', '#d3cbbc', 'lino'], lobby: ['#e7dfd0', '#d8ccb6', 'terrazzo'], waiting: ['#c9d6dc', '#bccad1', 'carpet'],
    reception: ['#d8cbb6', '#cdbfa8', 'wood'], office: ['#b8c4cc', '#aab7c0', 'carpet'], exam: ['#e6ecef', '#d6dfe4', 'tile'],
    infusion: ['#d9e6d9', '#cbdccb', 'lino'], nurse: ['#dfe3e7', '#d0d6dc', 'lino'], storage: ['#cfcfcf', '#c4c4c4', 'tile'],
    closet: ['#c8c8c8', '#bdbdbd', 'tile'], cafe: ['#e3cfb2', '#d6bf9e', 'wood'], kitchen: ['#cfd6d8', '#c3cbcd', 'tile'],
    garden: ['#9bc47f', '#8fb873', 'grass'], plaza: ['#cfc6b6', '#c2b8a6', 'paver'], garage: ['#8f9396', '#868a8d', 'asphalt'],
    lab: ['#e8eef2', '#dbe3e8', 'tile'], pharmacy: ['#e9eef0', '#dde4e7', 'tile'], or: ['#c7dbe0', '#b9d0d6', 'tile'],
    vault: ['#c6c9cc', '#bbbec2', 'tile'], imaging: ['#dfe7ec', '#d1dbe1', 'tile'], control: ['#9fa9b1', '#95a0a8', 'carpet'],
    conference: ['#a7b0c4', '#9ca6bb', 'carpet'], lounge: ['#d9c7b0', '#cdb89f', 'wood'], ward: ['#e3e9e3', '#d6ded6', 'lino'],
    changing: ['#dde3e8', '#d0d8de', 'tile'], restroom: ['#e6e9ec', '#d9dde1', 'tile'], playroom: ['#f3e3b5', '#ecd79e', 'carpet'],
    studio: ['#d8c3a5', '#ccb592', 'wood'], laundry: ['#cdd3d6', '#c1c8cb', 'tile'], dock: ['#9a9a92', '#909088', 'asphalt'],
    roof: ['#b0b4b8', '#a5a9ad', 'paver'], gala: ['#9bc47f', '#8fb873', 'grass'], elevator: ['#d7cfc0', '#cbc2b1', 'terrazzo'],
    reading: ['#5b6670', '#535d66', 'carpet'], sterile: ['#d8e2e6', '#cbd7dc', 'tile'], shop: ['#e8d9c2', '#dccbb0', 'wood'],
    library: ['#b9a58b', '#ad987c', 'carpet'], records: ['#cfcfc6', '#c4c4ba', 'lino'], quiet: ['#c8bfd6', '#bdb3cc', 'carpet'],
    lot: ['#7e8286', '#74787c', 'lot'], healing: ['#a3cc85', '#94bf76', 'grass'], skywalk: ['#d6dde3', '#c9d2d9', 'skywalk'],
  };

  // ---------- internal draw helpers ----------
  function drawRingMachine(ctx, x, y, top, side, accent, t, label) {
    D.box(ctx, x + 18, y + 40, 28, 52, 12, '#e8eef3', '#b8c4cf', 4);
    U.rr(ctx, x + 22, y + 34, 20, 40, 5, '#9fc5e8', 1);
    D.box(ctx, x + 2, y + 6, 60, 34, 46, top, side, 14);
    U.ellipse(ctx, x + 32, y - 18, 17, 15, U.shade(top, -0.1), 1);
    U.ellipse(ctx, x + 32, y - 16, 11, 9, '#2a3440', 1);
    ctx.fillStyle = accent; ctx.fillRect(x + 6, y - 36, 52, 4);
    ctx.fillStyle = '#555'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x + 32, y + 4);
  }
  function drawPool(ctx, x, y, w, h, t, spout) {
    U.rr(ctx, x + 2, y + 4, w - 4, h - 6, 14, '#bfb6a6', 1);
    U.rr(ctx, x + 6, y + 8, w - 12, h - 14, 10, '#5aa6d6', 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) { const r = ((t * 12 + i * 8) % 22) + 3; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, r * 1.2, r * 0.7, 0, 0, U.TAU); ctx.stroke(); }
    if (spout) {
      ctx.fillStyle = '#d6cfc2'; ctx.fillRect(x + w / 2 - 4, y + h / 2 - 22, 8, 22);
      ctx.strokeStyle = 'rgba(200,230,255,0.9)'; ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 2) { ctx.beginPath(); ctx.moveTo(x + w / 2, y + h / 2 - 22); ctx.quadraticCurveTo(x + w / 2 + i * 14, y + h / 2 - 34, x + w / 2 + i * 18, y + h / 2 - 4); ctx.stroke(); }
    }
  }
})();
