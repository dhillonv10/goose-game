/* CODE GOOSE — item catalogue. Icons use the U.shape DSL in a 24x24 box centred on 0,0. */
(function () {
  'use strict';
  const CG = (typeof window !== 'undefined' ? window : globalThis).CG;
  const ITEMS = (CG.ITEMS = {});
  const ORDER = (CG.ITEM_ORDER = []);

  const M = '#c9d2da', MD = '#8e9aa6', PAPER = '#f7f4ea', W = '#ffffff';
  const paper = (stripe) => [
    ['r', -8, -10, 16, 20, PAPER, 1], ['r', -8, -10, 16, 4, stripe, 0],
    ['l', -5, -2, 5, -2, '#bbb', 1], ['l', -5, 2, 5, 2, '#bbb', 1], ['l', -5, 6, 2, 6, '#bbb', 1],
  ];

  CG.ITEM_CATS = ['Surgical', 'Infusion', 'Radiation', 'Imaging', 'Lab', 'Pharmacy', 'Office', 'Comfort',
    'Food', 'Cleaning', 'Clinic', 'Security', 'Celebration', 'Garden', 'Laundry', 'Kitchen'];

  // CG.TOOLS: what the "use" key does with a held item
  CG.TOOLS = {
    cut: 'Cut', bonk: 'Bonk', mop: 'Mop the floor', spray: 'Spray', squirt: 'Squirt', beep: 'Beep',
    amplify: 'MEGA-HONK', foam: 'Foam', inflate: 'Inflate glove', scatter: 'Scatter', ring: 'Ring',
    eat: 'Eat', spill: 'Spill', release: 'Let go', confetti: 'Pop!', light: 'Toggle light',
  };

  function it(id, name, cat, val, tags, desc, icon, extra) {
    const d = Object.assign({ id, name, cat, val, tags: tags ? tags.split(' ') : [], desc, icon, tool: null, heavy: false }, extra || {});
    if (d.tags.includes('heavy')) d.heavy = true;
    ITEMS[id] = d; ORDER.push(id);
  }

  // ---------------- Surgical ----------------
  it('scalpel', 'Scalpel', 'Surgical', 60, 'metal sharp', 'A very small, very sharp knife. Staff take sharps VERY seriously. Cuts ribbons, tape, boxes and balloon strings.',
    [['rr', -11, -1.8, 13, 3.6, 1.5, M, 1], ['p', [2, -2.2, 11, -0.5, 8, 2.2, 2, 2.2], '#eef3f7', 1], ['l', -8, 0, -1, 0, MD, 1]], { tool: 'cut' });
  it('forceps', 'Forceps', 'Surgical', 25, 'metal', 'Tweezers with a medical degree.',
    [['l', -10, 0, 10, -4, MD, 2.4], ['l', -10, 0, 10, 4, MD, 2.4], ['c', -10, 0, 2, M, 1]]);
  it('hemostat', 'Hemostat', 'Surgical', 25, 'metal', 'Locking clamp. Looks like scissors that gave up.',
    [['a', -8, -4, 3, 0, 6.3, MD, 1.8], ['a', -8, 4, 3, 0, 6.3, MD, 1.8], ['l', -5, -3, 10, 1, MD, 2], ['l', -5, 3, 10, -1, MD, 2]]);
  it('retractor', 'Retractor', 'Surgical', 25, 'metal', 'Holds things open. Can hold a goose beak open too, probably.',
    [['pl', [-9, -8, -9, 8, 6, 8, 6, 4], MD, 3]]);
  it('suture_kit', 'Suture Kit', 'Surgical', 20, '', 'Sterile stitches in a crinkly packet.',
    [['rr', -9, -7, 18, 14, 2, '#f0e9ff', 1], ['a', 0, 0, 4, 0, 5, '#8e7cc3', 1.5]]);
  it('surgical_mask', 'Surgical Mask', 'Surgical', 15, 'fabric disguise', 'Pleated. Anonymous. A goose in a mask is just another clinician.',
    [['rr', -9, -5, 18, 10, 3, '#8fc5e8', 1], ['l', -7, -2, 7, -2, '#5d9cc4', 1], ['l', -7, 1, 7, 1, '#5d9cc4', 1], ['a', -10, 0, 4, 1.6, 4.7, '#99a', 1], ['a', 10, 0, 4, -1.5, 1.5, '#99a', 1]]);
  it('surgical_cap', 'Surgical Cap', 'Surgical', 15, 'fabric disguise', 'Bouffant-style. Perfect for disguising a goose as a scrub tech.',
    [['e', 0, 1, 10, 7, '#7fb6d6', 1], ['r', -10, 1, 20, 4, '#6aa3c4', 1]]);
  it('sterile_drape', 'Sterile Drape', 'Surgical', 15, 'fabric', 'Was sterile. Is now goose-adjacent.',
    [['r', -10, -8, 20, 16, '#5f9fc9', 1], ['l', -10, 0, 10, 0, '#4a86ad', 1], ['l', 0, -8, 0, 8, '#4a86ad', 1]]);
  it('instrument_tray', 'Instrument Tray', 'Surgical', 45, 'metal heavy', 'A whole tray of instruments. Clanks magnificently.',
    [['rr', -11, -7, 22, 14, 2, M, 1], ['l', -8, -3, 6, -3, MD, 1.5], ['l', -8, 0, 8, 0, MD, 1.5], ['l', -8, 3, 4, 3, MD, 1.5]]);
  it('gauze_roll', 'Gauze Roll', 'Surgical', 20, 'fabric trail', 'Unrolls into a glorious trail while you carry it.',
    [['c', 0, 0, 8, W, 1], ['c', 0, 0, 3, '#e8e2d6', 1], ['p', [6, 4, 12, 8, 11, 10, 5, 6], W, 1]]);
  it('glove_box', 'Box of Gloves', 'Surgical', 20, '', 'Use it to inflate a glove into a five-fingered balloon.',
    [['rr', -10, -7, 20, 14, 2, '#a6d0f0', 1], ['e', 0, -6, 5, 2, '#f0f0f0', 1], ['p', [-3, -6, 0, -10, 3, -6], '#c5a8f0', 0]], { tool: 'inflate' });
  it('glove_balloon', 'Glove Balloon', 'Surgical', 15, 'float', 'A nitrile glove, inflated and knotted. Waves hello.',
    [['e', 0, 2, 7, 8, '#c5a8f0', 1], ['rr', -7, -9, 3, 7, 1.5, '#c5a8f0', 1], ['rr', -3, -12, 3, 8, 1.5, '#c5a8f0', 1], ['rr', 1, -12, 3, 8, 1.5, '#c5a8f0', 1], ['rr', 5, -9, 3, 6, 1.5, '#c5a8f0', 1], ['l', 0, 10, 0, 12, '#888', 1]], { tool: 'release' });
  it('bandage_tape', 'Medical Tape', 'Surgical', 10, '', 'Sticks to everything except where you want it.',
    [['c', 0, 0, 7, '#f2efe8', 1], ['c', 0, 0, 3.5, '#d7d0c0', 1]]);
  it('specimen_cup', 'Specimen Cup (clean)', 'Surgical', 15, '', 'Unused, thankfully.',
    [['rr', -6, -4, 12, 13, 2, '#eef6fb', 1], ['rr', -7, -8, 14, 5, 1.5, '#f2c14e', 1]]);

  // ---------------- Infusion ----------------
  it('iv_bag', 'IV Bag (saline)', 'Infusion', 30, 'soft', 'Squishy bag of saline. Do not boop.',
    [['rr', -7, -10, 14, 18, 4, '#e7f3fb', 1], ['r', -4, -5, 8, 6, W, 1], ['l', 0, 8, 0, 12, '#aac', 1.5], ['r', -2, -12, 4, 3, '#ccc', 1]]);
  it('saline_flush', 'Saline Flush (capped)', 'Infusion', 15, '', 'A capped syringe of saline. No needle, all drama.',
    [['rr', -10, -2.5, 16, 5, 1.5, '#f4f8fb', 1], ['r', 6, -1.5, 3, 3, '#e8e8e8', 1], ['r', -12, -3.5, 2, 7, '#ddd', 1], ['r', -6, -2.5, 6, 5, '#9fd3f7', 0]]);
  it('iv_tubing', 'IV Tubing', 'Infusion', 15, '', 'A coil of clear tubing, ready to tangle.',
    [['a', 0, 0, 8, 0, 5.5, '#99bbcc', 1.6], ['a', 0, 0, 5, 0.5, 6, '#99bbcc', 1.6], ['a', 0, 0, 2, 1, 6.2, '#99bbcc', 1.6]]);
  it('warm_blanket', 'Warm Blanket', 'Infusion', 30, 'fabric comfort', 'Fresh from the blanket warmer. The best thing in the building.',
    [['rr', -11, -7, 22, 14, 3, '#f4b183', 1], ['l', -11, -2, 11, -2, '#e39a68', 1], ['l', -11, 3, 11, 3, '#e39a68', 1]]);
  it('chemo_spill_kit', 'Spill Kit', 'Infusion', 25, '', 'Bright yellow emergency kit. Everyone knows where it is until it moves.',
    [['rr', -10, -8, 20, 16, 2, '#f6d55c', 1], ['t', '!', 0, 0, '#8a5a00', 12]]);
  it('infusion_schedule', 'Infusion Schedule', 'Infusion', 20, 'paper', "Today's chair assignments. Highly important. Highly shreddable.", paper('#6fa8dc'));
  it('pill_cup', 'Pill Cup', 'Infusion', 10, '', 'A tiny paper cup for pre-meds.',
    [['p', [-5, -6, 5, -6, 4, 6, -4, 6], W, 1], ['c', -1, -3, 1.6, '#e06666'], ['c', 2, -2, 1.6, '#6fa8dc']]);
  it('heat_pack', 'Heat Pack', 'Infusion', 15, 'comfort', 'Crack it, shake it, enjoy it.',
    [['rr', -9, -6, 18, 12, 4, '#f9cb9c', 1], ['t', '≈', 0, 0, '#cc6666', 10]]);

  // ---------------- Radiation ----------------
  it('dosimeter_badge', 'Dosimeter Badge', 'Radiation', 30, '', 'Measures radiation dose. Has never measured a goose.',
    [['rr', -7, -10, 14, 20, 2, W, 1], ['r', -5, -3, 10, 9, '#3d85c6', 1], ['c', 0, -7, 1.5, '#888']]);
  it('thermoplastic_mask', 'Treatment Mask', 'Radiation', 40, '', 'Custom mesh mask for head & neck treatment. Spooky but kind.',
    [['e', 0, 0, 8, 11, '#f4f1ea', 1], ['l', -6, -5, 6, -5, '#d8d2c4', 1], ['l', -7, 0, 7, 0, '#d8d2c4', 1], ['l', -6, 5, 6, 5, '#d8d2c4', 1], ['e', -3, -2, 1.6, 1, '#999'], ['e', 3, -2, 1.6, 1, '#999']]);
  it('lead_markers', 'Lead Markers', 'Radiation', 20, 'metal', 'Little L and R letters. The goose prefers H.',
    [['t', 'L', -5, 0, '#555', 13], ['t', 'R', 5, 0, '#555', 13]]);
  it('radiation_sign', 'Caution Sign', 'Radiation', 25, '', 'The trefoil. Very official. Now mobile.',
    [['p', [0, -11, 11, 9, -11, 9], '#f6d55c', 1], ['c', 0, 3, 2, '#222'], ['a', 0, 3, 5.5, -2.1, -1.05, '#222', 3], ['a', 0, 3, 5.5, 0, 1.05, '#222', 3], ['a', 0, 3, 5.5, 2.1, 3.14, '#222', 3]]);
  it('treatment_plan', 'Treatment Plan Binder', 'Radiation', 35, 'paper', 'Weeks of careful planning, in a binder.',
    [['rr', -9, -11, 18, 22, 2, '#3d85c6', 1], ['r', -5, -8, 11, 8, PAPER, 0], ['r', -9, -11, 3, 22, '#2a6aa3', 0]]);
  it('bolus_sheet', 'Bolus Gel Sheet', 'Radiation', 20, 'soft', 'Jelly sheet used in treatment. Wobbles.',
    [['rr', -10, -8, 20, 16, 3, 'rgba(120,190,230,0.75)', 1]]);
  it('vac_cushion', 'Positioning Cushion', 'Radiation', 25, 'soft', 'A bean-bag that remembers your shape.',
    [['e', 0, 0, 11, 8, '#5b8fd6', 1], ['c', -4, -2, 1, '#3d6db0'], ['c', 3, 1, 1, '#3d6db0'], ['c', -1, 3, 1, '#3d6db0']]);
  it('qa_phantom', 'QA Phantom', 'Radiation', 50, 'heavy', 'A precise plastic cylinder physicists adore.',
    [['rr', -9, -9, 18, 18, 8, '#d0d6dc', 1], ['c', 0, 0, 5, '#b0b8c0', 1], ['c', 0, 0, 1.5, '#555']]);

  // ---------------- Imaging ----------------
  it('contrast_cup', 'Oral Contrast Cup', 'Imaging', 20, 'drink', 'A cup of chalky banana-ish contrast.',
    [['p', [-6, -8, 6, -8, 5, 9, -5, 9], W, 1], ['r', -5, -3, 10, 6, '#f9e3a3', 0], ['l', 3, -12, 1, -8, '#e06666', 1.5]], { tool: 'spill' });
  it('mri_earplugs', 'Earplugs', 'Imaging', 10, '', 'The MRI is LOUD. These help. Goose honks: not helped.',
    [['e', -4, 0, 3, 4.5, '#f6a04d', 1], ['e', 4, 0, 3, 4.5, '#f6a04d', 1], ['l', -4, -4, 4, -4, '#3d85c6', 1]]);
  it('xray_film', 'X-ray Film', 'Imaging', 25, 'paper', 'An old-school film. Ribs included.',
    [['r', -9, -11, 18, 22, '#2b3440', 1], ['l', 0, -8, 0, 8, '#dfe7ef', 2.5], ['l', -5, -5, 5, -5, '#dfe7ef', 1.5], ['l', -5, -1, 5, -1, '#dfe7ef', 1.5], ['l', -5, 3, 5, 3, '#dfe7ef', 1.5]]);
  it('ultrasound_gel', 'Ultrasound Gel', 'Imaging', 25, 'slippery', 'Warm, slippery, and extremely squirtable.',
    [['rr', -5, -6, 10, 16, 2, '#7fd1c7', 1], ['p', [-2, -6, 2, -6, 1, -11, -1, -11], '#eee', 1]], { tool: 'squirt' });
  it('lead_apron', 'Lead Apron', 'Imaging', 55, 'heavy metal', 'Heavy. Very heavy. Goose does not care.',
    [['p', [-8, -10, 8, -10, 10, 10, -10, 10], '#6c8ebf', 1], ['p', [-4, -10, 0, -6, 4, -10], '#4f6fa0', 0]]);
  it('compression_paddle', 'Compression Paddle', 'Imaging', 35, '', 'Clear plastic paddle from the mammo unit.',
    [['rr', -10, -6, 20, 12, 2, 'rgba(210,235,250,0.8)', 1], ['r', -2, -10, 4, 4, '#aaa', 1]]);
  it('hospital_gown', 'Hospital Gown', 'Imaging', 15, 'fabric disguise', 'Ties in the back. A goose in a gown is clearly a patient.',
    [['p', [-6, -10, 6, -10, 10, -6, 8, 10, -8, 10, -10, -6], '#a7c7e7', 1], ['c', -3, -2, 1, '#5d8ec4'], ['c', 3, 2, 1, '#5d8ec4'], ['c', -2, 5, 1, '#5d8ec4'], ['c', 4, -5, 1, '#5d8ec4']]);
  it('mri_headphones', 'MRI Headphones', 'Imaging', 20, '', 'Pneumatic headphones. Play smooth jazz.',
    [['a', 0, 2, 8, 3.3, 6.1, '#555', 2.5], ['rr', -11, 0, 5, 8, 2, '#888', 1], ['rr', 6, 0, 5, 8, 2, '#888', 1]]);

  // ---------------- Lab ----------------
  it('test_tube_rack', 'Test Tube Rack', 'Lab', 35, 'glass', 'Neat little row of tubes. For now.',
    [['r', -11, 2, 22, 6, '#c4a484', 1], ['rr', -8, -9, 4, 13, 2, '#e9f4fb', 1], ['rr', -2, -9, 4, 13, 2, '#e9f4fb', 1], ['rr', 4, -9, 4, 13, 2, '#e9f4fb', 1], ['r', -8, -2, 4, 5, '#e06666'], ['r', -2, -4, 4, 7, '#93c47d'], ['r', 4, -1, 4, 4, '#6fa8dc']]);
  it('specimen_tube', 'Specimen Tube (empty)', 'Lab', 15, 'glass', 'Purple top, no contents. Ready for adventure.',
    [['rr', -2.5, -10, 5, 18, 2.5, '#eef6fb', 1], ['r', -3, -11, 6, 4, '#a64d79', 1]]);
  it('petri_dish', 'Petri Dish', 'Lab', 20, 'glass', 'Growing something agar-esque. Very sealed.',
    [['c', 0, 0, 10, 'rgba(230,245,250,0.9)', 1], ['c', 0, 0, 8, '#f3e2b3', 0], ['c', -3, -2, 1.5, '#b6d7a8'], ['c', 3, 2, 2, '#b6d7a8']]);
  it('pipette', 'Pipette', 'Lab', 25, '', 'Precision liquid handling. The goose holds it like a cigar.',
    [['l', -10, 10, 8, -8, '#dddddd', 3], ['rr', 4, -12, 7, 6, 2, '#3d85c6', 1]]);
  it('slide_box', 'Slide Box (empty)', 'Lab', 25, '', 'Box with little slots for microscope slides.',
    [['rr', -10, -7, 20, 14, 2, '#8e7cc3', 1], ['l', -6, -5, -6, 5, '#d9d2e9', 1], ['l', -2, -5, -2, 5, '#d9d2e9', 1], ['l', 2, -5, 2, 5, '#d9d2e9', 1], ['l', 6, -5, 6, 5, '#d9d2e9', 1]]);
  it('lab_notebook', 'Lab Notebook', 'Lab', 35, 'paper', 'Three years of experiments. Back it up, maybe.',
    [['rr', -8, -10, 16, 20, 1, '#222', 1], ['r', -5, -6, 10, 4, W, 0]]);
  it('pipette_tips', 'Box of Pipette Tips', 'Lab', 15, '', 'Ninety-six tiny cones.',
    [['rr', -10, -6, 20, 12, 1, '#f6d55c', 1], ['c', -6, -2, 1.3, '#fff'], ['c', -2, -2, 1.3, '#fff'], ['c', 2, -2, 1.3, '#fff'], ['c', 6, -2, 1.3, '#fff'], ['c', -6, 2, 1.3, '#fff'], ['c', -2, 2, 1.3, '#fff'], ['c', 2, 2, 1.3, '#fff'], ['c', 6, 2, 1.3, '#fff']]);
  it('cryo_glove', 'Cryo Glove', 'Lab', 20, 'fabric', 'For handling very cold things. Fits no goose.',
    [['rr', -7, -6, 14, 16, 3, '#4a90d9', 1], ['rr', -9, -10, 6, 8, 2, '#4a90d9', 1]]);
  it('centrifuge_tube', 'Centrifuge Tube', 'Lab', 10, '', 'Conical tube. Spun round and round.',
    [['p', [-3, -10, 3, -10, 3, 6, 0, 10, -3, 6], '#f4f8fb', 1], ['r', -3.5, -12, 7, 3, '#f6a04d', 1]]);

  // ---------------- Pharmacy ----------------
  it('pill_bottle', 'Pill Bottle', 'Pharmacy', 20, '', 'Rattles like a maraca.',
    [['rr', -6, -6, 12, 15, 2, '#f6a04d', 1], ['r', -5, -1, 10, 6, W, 0], ['rr', -7, -10, 14, 5, 1, W, 1]]);
  it('label_roll', 'Label Printer Roll', 'Pharmacy', 25, 'paper trail', 'Unspools a long sticky trail behind you.',
    [['c', 0, 0, 8, '#fff8e1', 1], ['c', 0, 0, 3, '#cccccc', 1], ['r', 5, 4, 7, 4, '#fff8e1', 1]]);
  it('pill_crusher', 'Pill Crusher', 'Pharmacy', 20, '', 'Crunch.',
    [['c', 0, 2, 8, '#dddddd', 1], ['c', 0, 2, 4, '#bbbbbb', 1], ['r', -2, -10, 4, 8, '#999', 1]]);
  it('prescription_pad', 'Prescription Pad', 'Pharmacy', 20, 'paper', 'Rx: one (1) goose, as needed.', paper('#93c47d'));
  it('ginger_candy', 'Ginger Chews', 'Pharmacy', 15, 'food comfort', 'Spicy little chews that help with nausea.',
    [['p', [-10, -3, -6, 0, -10, 3], '#f6d55c', 1], ['p', [10, -3, 6, 0, 10, 3], '#f6d55c', 1], ['e', 0, 0, 7, 4, '#f6d55c', 1]]);
  it('med_cooler', 'Medication Cooler', 'Pharmacy', 45, 'heavy', 'Keeps things cool. Keeps pharmacists anxious.',
    [['rr', -10, -8, 20, 16, 3, '#3d85c6', 1], ['r', -10, -4, 20, 3, W, 0], ['r', -3, -11, 6, 3, '#666', 1]]);

  // ---------------- Office ----------------
  it('clipboard', 'Clipboard', 'Office', 20, 'paper', 'The symbol of authority. Now yours.',
    [['rr', -8, -10, 16, 21, 2, '#b5835a', 1], ['r', -6, -7, 12, 16, PAPER, 0], ['rr', -4, -12, 8, 4, 1, '#999', 1]]);
  it('chart_binder', 'Patient Chart Binder', 'Office', 30, 'paper', 'Old-school paper chart. Someone is looking for this.',
    [['rr', -9, -11, 18, 22, 2, '#cc4125', 1], ['r', -6, -8, 12, 7, W, 0]]);
  it('stapler', 'Stapler', 'Office', 20, 'metal', 'Red, beloved, and the subject of desk disputes.',
    [['rr', -11, -2, 22, 6, 3, '#444', 1], ['rr', -11, -6, 20, 5, 3, '#e06666', 1]]);
  it('rubber_stamp', 'Rubber Stamp', 'Office', 25, '', '"RECEIVED". Has stamped ten thousand forms.',
    [['rr', -6, 2, 12, 6, 1, '#b45f06', 1], ['r', -2, -6, 4, 8, '#7f6000', 1], ['c', 0, -8, 4, '#e06666', 1]]);
  it('appointment_card', 'Appointment Card', 'Office', 10, 'paper', 'Next visit: Tuesday, 9:40. Bring snacks.',
    [['rr', -10, -6, 20, 12, 2, W, 1], ['r', -10, -6, 20, 3, '#6fa8dc', 0], ['l', -7, 0, 7, 0, '#bbb', 1]]);
  it('pager', 'Pager', 'Office', 35, 'beep', 'Still in use, somehow. Use it to make it beep and lure staff.',
    [['rr', -8, -6, 16, 12, 2, '#333', 1], ['r', -5, -3, 10, 4, '#9fe29f', 0], ['c', 5, 3, 1.2, '#e06666']], { tool: 'beep' });
  it('keycard', 'Staff Keycard', 'Office', 40, 'key', 'Opens STAFF ONLY doors while you carry it.',
    [['rr', -10, -7, 20, 14, 2, W, 1], ['r', -10, -3, 20, 4, '#3d85c6', 0], ['r', -7, 1, 6, 4, '#ccc', 0], ['l', 0, -7, 0, -12, '#e06666', 1.5]]);
  it('coffee_mug', 'Coffee Mug', 'Office', 15, '', '"World\'s Okayest Oncologist".',
    [['rr', -6, -7, 12, 14, 2, '#6fa8dc', 1], ['a', 7, 0, 4, -1.4, 1.4, '#6fa8dc', 2.5], ['t', '♥', 0, 0, W, 8]]);
  it('name_plate', 'Name Plate', 'Office', 40, 'metal', 'Brass. Engraved. Pretentious. Perfect for the nest.',
    [['p', [-11, 4, 11, 4, 8, -4, -8, -4], '#c9a227', 1], ['r', -7, -2, 14, 4, '#3b2f1e', 0]]);
  it('desk_bell', 'Service Bell', 'Office', 20, 'metal', 'DING. Use it to summon someone. Again. And again.',
    [['p', [-8, 4, -7, -1, -4, -4, 0, -5, 4, -4, 7, -1, 8, 4], '#d9b84a', 1], ['r', -10, 4, 20, 3, '#444', 1], ['c', 0, -7, 2, '#ccc', 1]], { tool: 'ring' });
  it('flower_pen', 'Flower Pen', 'Office', 15, '', 'A pen taped to a fake daisy so nobody steals it. Ha.',
    [['l', -8, 10, 6, -4, '#3d85c6', 2.5], ['c', 7, -6, 3, '#f4a6c0', 1], ['c', 4, -8, 2.5, '#f4a6c0', 1], ['c', 9, -9, 2.5, '#f4a6c0', 1], ['c', 7, -6, 1.3, '#f6d55c']]);
  it('budget_report', 'Budget Report', 'Office', 30, 'paper', 'Q3 projections. Very confidential. Very shreddable.', paper('#e06666'));
  it('visitor_badge', 'Visitor Badge', 'Office', 15, 'disguise', 'HELLO, I AM: Goose. Staff assume you belong.',
    [['rr', -8, -6, 16, 12, 2, W, 1], ['r', -8, -6, 16, 4, '#93c47d', 0], ['t', 'V', 0, 2, '#333', 6]]);
  it('sticky_notes', 'Sticky Notes', 'Office', 10, 'paper', 'Reminders for reminders.',
    [['r', -8, -8, 16, 16, '#fff475', 1], ['l', -5, -2, 5, -2, '#c9b800', 1], ['l', -5, 2, 3, 2, '#c9b800', 1]]);
  it('tape_dispenser', 'Tape Dispenser', 'Office', 15, '', 'Heavy-bottomed, for some reason.',
    [['p', [-10, 6, -10, -2, 0, -6, 10, 0, 10, 6], '#e06666', 1], ['c', -2, 0, 4, '#eee', 1]]);
  it('parking_ticket', 'Parking Ticket', 'Office', 20, 'paper', 'Validated? Not anymore.',
    [['r', -6, -10, 12, 20, '#fffbe6', 1], ['r', -6, -10, 12, 4, '#f6a04d', 0], ['l', -3, 0, 3, 0, '#999', 1], ['l', -3, 4, 3, 4, '#999', 1]]);
  it('laptop', 'Laptop', 'Office', 50, 'heavy', 'Someone left it unlocked. The goose types "hhhhhonk".',
    [['rr', -11, -8, 22, 13, 1, '#666', 1], ['r', -9, -6, 18, 9, '#9fc5e8', 0], ['rr', -12, 5, 24, 4, 1, '#999', 1]]);

  // ---------------- Comfort ----------------
  it('wig', 'Wig', 'Comfort', 35, 'fabric comfort', 'A lovely chestnut wig from the boutique.',
    [['e', 0, -1, 10, 9, '#8b5a2b', 1], ['e', 0, 3, 7, 5, '#a86f3a', 0], ['p', [-10, 0, -11, 8, -7, 6], '#8b5a2b', 0], ['p', [10, 0, 11, 8, 7, 6], '#8b5a2b', 0]]);
  it('knit_hat', 'Knit Hat', 'Comfort', 25, 'fabric comfort', 'Hand-knit by volunteers. Warm and bobbled.',
    [['p', [-9, 6, -8, -3, -4, -8, 4, -8, 8, -3, 9, 6], '#e06666', 1], ['r', -10, 3, 20, 5, '#cc4125', 1], ['c', 0, -10, 3, W, 1]]);
  it('teddy_bear', 'Teddy Bear', 'Comfort', 25, 'soft comfort', 'Wears a tiny "Brave" t-shirt.',
    [['c', 0, 3, 7, '#b07d48', 1], ['c', 0, -6, 5, '#b07d48', 1], ['c', -4, -10, 2, '#b07d48', 1], ['c', 4, -10, 2, '#b07d48', 1], ['e', 0, 4, 3.5, 3, '#e3c39a', 0], ['c', -2, -7, 0.9, '#222'], ['c', 2, -7, 0.9, '#222']]);
  it('balloon', 'Balloon', 'Comfort', 20, 'float comfort', 'Bobbing happily. Use it to let it float away.',
    [['e', 0, -3, 7, 9, '#e06666', 1], ['p', [-1.5, 6, 1.5, 6, 0, 8], '#e06666', 0], ['pl', [0, 8, 2, 10, -1, 12], '#777', 1]], { tool: 'release' });
  it('get_well_card', 'Get Well Card', 'Comfort', 15, 'paper comfort', 'Signed by the whole third floor.',
    [['p', [-10, -8, 0, -6, 0, 10, -10, 8], '#f4cccc', 1], ['p', [0, -6, 10, -8, 10, 8, 0, 10], '#fde9e9', 1], ['t', '♥', -5, 1, '#e06666', 8]]);
  it('puzzle_book', 'Puzzle Book', 'Comfort', 15, 'paper comfort', 'Crosswords for long infusion afternoons.',
    [['rr', -8, -10, 16, 20, 1, '#6aa84f', 1], ['r', -5, -6, 4, 4, W, 0], ['r', 1, -6, 4, 4, W, 0], ['r', -5, 0, 4, 4, W, 0], ['r', 1, 0, 4, 4, '#222', 0]]);
  it('lip_balm', 'Lip Balm', 'Comfort', 10, 'comfort', 'Hospital air is DRY.',
    [['rr', -2.5, -9, 5, 16, 2, '#f4a6c0', 1], ['r', -2.5, -9, 5, 5, W, 1]]);
  it('ginger_ale', 'Ginger Ale', 'Comfort', 20, 'drink comfort', 'Fizzy, cold, settles the stomach. Always in demand.',
    [['rr', -5, -9, 10, 18, 2, '#93c47d', 1], ['r', -5, -3, 10, 5, W, 0], ['e', 0, -9, 5, 1.5, '#ccc', 1]]);
  it('saltines', 'Saltine Crackers', 'Comfort', 15, 'food comfort', 'Bland in the best way.',
    [['rr', -9, -7, 18, 14, 1, '#f1d38b', 1], ['c', -4, -2, 1, '#b45f06'], ['c', 0, -2, 1, '#b45f06'], ['c', 4, -2, 1, '#b45f06'], ['c', -2, 2, 1, '#b45f06'], ['c', 2, 2, 1, '#b45f06']]);
  it('fuzzy_socks', 'Fuzzy Socks', 'Comfort', 15, 'fabric comfort', 'Grippy bottoms. Cosy tops.',
    [['p', [-6, -10, 1, -10, 1, 4, 6, 4, 8, 8, 6, 11, -5, 11, -6, 8], '#c27ba0', 1], ['l', -6, -6, 1, -6, W, 1.5], ['l', -6, -2, 1, -2, W, 1.5]]);
  it('eye_mask', 'Sleep Mask', 'Comfort', 10, 'fabric comfort', 'For naps between appointments.',
    [['e', -5, 0, 6, 5, '#674ea7', 1], ['e', 5, 0, 6, 5, '#674ea7', 1], ['l', -11, 0, -13, -1, '#333', 1], ['l', 11, 0, 13, -1, '#333', 1]]);
  it('throw_pillow', 'Throw Pillow', 'Comfort', 15, 'soft comfort', 'Plump and orange.',
    [['rr', -10, -8, 20, 16, 6, '#f6b26b', 1], ['c', 0, 0, 2, '#e69138']]);
  it('playing_cards', 'Deck of Cards', 'Comfort', 15, 'comfort', 'Use it for 52-card pickup.',
    [['p', [-9, -7, 1, -10, 4, 6, -6, 9], W, 1], ['p', [-3, -9, 8, -8, 8, 9, -3, 8], W, 1], ['t', '♠', 2, 0, '#222', 8]], { tool: 'scatter' });
  it('tablet', 'Tablet', 'Comfort', 40, 'comfort', 'Loaded with movies for chemo day.',
    [['rr', -8, -11, 16, 22, 2, '#333', 1], ['r', -6, -9, 12, 17, '#a4c2f4', 0]]);
  it('rubber_duck', 'Rubber Duck', 'Comfort', 15, 'soft comfort', 'A distant cousin. Squeaks.',
    [['e', 0, 3, 8, 6, '#f6d55c', 1], ['c', 3, -5, 4.5, '#f6d55c', 1], ['p', [7, -5, 11, -4, 7, -3], '#f6a04d', 1], ['c', 4, -6, 0.9, '#222']]);
  it('crayons', 'Crayons', 'Comfort', 10, 'comfort', 'Four colours, all slightly chewed.',
    [['r', -9, -6, 4, 14, '#e06666', 1], ['r', -4, -6, 4, 14, '#6fa8dc', 1], ['r', 1, -6, 4, 14, '#93c47d', 1], ['r', 6, -6, 4, 14, '#f6d55c', 1]]);
  it('sticker_sheet', 'Sticker Sheet', 'Comfort', 10, 'paper comfort', 'BRAVE. SUPERSTAR. HONK.',
    [['rr', -9, -10, 18, 20, 1, W, 1], ['c', -4, -5, 3, '#f6d55c'], ['c', 4, -5, 3, '#e06666'], ['c', -4, 4, 3, '#6fa8dc'], ['c', 4, 4, 3, '#93c47d']]);
  it('superhero_cape', 'Superhero Cape', 'Comfort', 25, 'fabric disguise comfort', 'From the peds clinic dress-up bin. Goose: now heroic.',
    [['p', [-6, -10, 6, -10, 11, 10, -11, 10], '#cc0000', 1], ['c', 0, -1, 3, '#f6d55c', 1]]);
  it('flower_bouquet', 'Flower Bouquet', 'Comfort', 25, 'comfort', 'Fresh from the gift shop. Brightens any bay.',
    [['p', [-4, 2, 4, 2, 2, 11, -2, 11], '#93c47d', 1], ['c', -4, -3, 3.5, '#f4a6c0', 1], ['c', 3, -4, 3.5, '#f6d55c', 1], ['c', 0, -8, 3.5, '#e06666', 1]]);
  it('cookies', 'Cookies', 'Comfort', 15, 'food comfort', 'Post-donation cookies. Earned.',
    [['c', -3, 1, 6, '#d9a066', 1], ['c', 4, -2, 5, '#d9a066', 1], ['c', -4, 0, 1, '#5b3a1e'], ['c', -1, 3, 1, '#5b3a1e'], ['c', 4, -3, 1, '#5b3a1e']]);
  it('juice_box', 'Juice Box', 'Comfort', 15, 'drink comfort', 'Apple. Tiny straw.',
    [['rr', -6, -8, 12, 17, 1, '#f6a04d', 1], ['r', -6, -2, 12, 5, W, 0], ['l', 3, -8, 5, -12, W, 1.5]]);
  it('lab_coat', 'Lab Coat', 'Comfort', 30, 'fabric disguise', 'Instant credibility. Dr. Goose will see you now.',
    [['p', [-7, -10, 7, -10, 10, 10, -10, 10], W, 1], ['l', 0, -10, 0, 10, '#ccc', 1], ['p', [-3, -10, 0, -5, 3, -10], '#9fc5e8', 0]]);

  // ---------------- Food ----------------
  it('jello_cup', 'Jello Cup', 'Food', 15, 'food', 'Red flavour. Wobbles with intent.',
    [['p', [-7, -2, 7, -2, 5, 8, -5, 8], W, 1], ['e', 0, -3, 7, 3, '#e06666', 1], ['e', 0, -5, 5, 3, '#ea7676', 0]]);
  it('pudding_cup', 'Pudding Cup', 'Food', 15, 'food', 'Chocolate. A hospital classic.',
    [['p', [-7, -2, 7, -2, 5, 8, -5, 8], W, 1], ['e', 0, -3, 7, 3, '#7b4a2a', 1]]);
  it('sandwich', 'Sandwich', 'Food', 20, 'food', "Turkey on wheat. It's someone's lunch.",
    [['p', [-10, 6, 10, 6, 0, -8], '#f1d38b', 1], ['p', [-8, 4, 8, 4, 0, -5], '#93c47d', 0]]);
  it('banana', 'Banana', 'Food', 15, 'food', 'Use it to eat it and leave the peel. You know what to do.',
    [['a', 0, -9, 13, 0.6, 2.5, '#f6d55c', 5], ['a', 0, -9, 13, 0.6, 2.5, '#d8b13a', 1]], { tool: 'eat' });
  it('banana_peel', 'Banana Peel', 'Food', 10, 'slippery', 'The oldest trick. Drop it where people walk.',
    [['e', 0, 4, 4, 3, '#f6d55c', 1], ['p', [0, 3, -9, -2, -6, 5], '#f6d55c', 1], ['p', [0, 3, 9, -2, 6, 5], '#f6d55c', 1], ['p', [0, 3, -2, -8, 2, -8], '#f6d55c', 1]]);
  it('donut', 'Donut', 'Food', 20, 'food', 'From the surgeons\' secret stash.',
    [['c', 0, 0, 9, '#e69b54', 1], ['c', 0, 0, 7, '#f4a6c0', 0], ['c', 0, 0, 3, '#fff', 1], ['l', -4, -3, -2, -4, '#6fa8dc', 1.5], ['l', 3, -4, 5, -2, '#f6d55c', 1.5], ['l', 3, 4, 5, 3, '#93c47d', 1.5]]);
  it('coffee_cup', 'Coffee (to go)', 'Food', 20, 'drink', "Somebody's lifeline. Use it to spill it.",
    [['p', [-6, -8, 6, -8, 4, 9, -4, 9], W, 1], ['r', -5.5, -3, 11, 5, '#a0522d', 0], ['rr', -7, -11, 14, 4, 1, '#333', 1]], { tool: 'spill' });
  it('muffin', 'Muffin', 'Food', 15, 'food', 'Blueberry, enormous.',
    [['p', [-6, 0, 6, 0, 4, 9, -4, 9], '#cfa77a', 1], ['e', 0, -1, 8, 6, '#8b5a2b', 1], ['c', -3, -2, 1, '#674ea7'], ['c', 2, -3, 1, '#674ea7']]);
  it('apple', 'Apple', 'Food', 10, 'food', 'Keeps the doctor away. Goose keeps the doctor busy.',
    [['c', 0, 1, 8, '#e06666', 1], ['l', 0, -7, 1, -11, '#7f6000', 1.5], ['e', 4, -9, 3, 1.5, '#6aa84f', 0]]);
  it('ice_pop', 'Ice Pop', 'Food', 15, 'food comfort', 'Cold relief for sore mouths.',
    [['rr', -5, -10, 10, 15, 4, '#f4a6c0', 1], ['r', -1.5, 5, 3, 6, '#d9a066', 1]]);
  it('cake_slice', 'Slice of Cake', 'Food', 20, 'food', 'Somebody\'s birthday. Not the goose\'s.',
    [['p', [-10, 6, 10, 6, 10, -2, -10, -6], '#f9e3c3', 1], ['p', [-10, -6, 10, -2, 10, 0, -10, -3], '#f4a6c0', 0], ['c', 4, -6, 2, '#e06666']]);
  it('smoothie', 'Smoothie', 'Food', 20, 'drink', 'Berry protein blend. Use it to spill it.',
    [['p', [-6, -8, 6, -8, 4, 9, -4, 9], '#c27ba0', 1], ['l', 2, -8, 5, -13, W, 2]], { tool: 'spill' });

  // ---------------- Cleaning ----------------
  it('mop', 'Mop', 'Cleaning', 30, 'heavy', 'Use it to make a lovely wet floor. Wet floors make people slip.',
    [['l', -9, 9, 8, -10, '#b5835a', 2.5], ['p', [-13, 6, -6, 12, -9, 14, -14, 11], '#ddd', 1]], { tool: 'mop' });
  it('spray_bottle', 'Spray Bottle', 'Cleaning', 20, '', 'Use it to spritz people. They do NOT like it.',
    [['rr', -5, -2, 10, 12, 2, '#6fa8dc', 1], ['r', -3, -7, 6, 5, W, 1], ['p', [-3, -7, -9, -6, -9, -4, -3, -4], W, 1]], { tool: 'spray' });
  it('hand_sanitizer', 'Hand Sanitizer', 'Cleaning', 20, 'slippery', 'Use it to squirt a slippery puddle. Hands: clean. Floor: treacherous.',
    [['rr', -6, -4, 12, 14, 3, '#cfe2f3', 1], ['r', -2, -9, 4, 5, W, 1], ['r', -2, -11, 7, 2, W, 1]], { tool: 'squirt' });
  it('toilet_paper', 'Toilet Paper', 'Cleaning', 15, 'paper trail', 'Carry it to make a trail. A classic.',
    [['c', 0, 0, 8, W, 1], ['c', 0, 0, 3, '#ccddbb', 1], ['r', 4, 3, 8, 6, W, 1]]);
  it('trash_bag', 'Trash Bag', 'Cleaning', 20, 'heavy', 'Full. Squishy. Mysterious.',
    [['p', [-9, 10, -10, -2, -4, -8, 4, -8, 10, -2, 9, 10], '#333', 1], ['p', [-2, -8, 0, -12, 2, -8], '#333', 1]]);
  it('sponge', 'Sponge', 'Cleaning', 10, '', 'Absorbent. Unbothered.',
    [['rr', -9, -5, 18, 10, 2, '#f6d55c', 1], ['r', -9, 2, 18, 3, '#6aa84f', 0]]);
  it('feather_duster', 'Feather Duster', 'Cleaning', 15, '', 'Made of feathers. The goose has questions.',
    [['l', -10, 10, 2, -2, '#7f6000', 2], ['e', 5, -5, 6, 4, '#c27ba0', 1, 0.8]]);
  it('rubber_gloves', 'Rubber Gloves', 'Cleaning', 10, '', 'Bright yellow and squeaky.',
    [['rr', -8, -4, 7, 14, 3, '#f6d55c', 1], ['rr', 1, -4, 7, 14, 3, '#f6d55c', 1]]);
  it('fire_extinguisher', 'Fire Extinguisher', 'Cleaning', 50, 'heavy metal', 'Use it for a cone of foam. Slippery, startling, magnificent.',
    [['rr', -5, -6, 10, 17, 4, '#cc0000', 1], ['r', -3, -9, 6, 3, '#333', 1], ['p', [3, -8, 10, -6, 10, -4, 3, -6], '#333', 1]], { tool: 'foam' });
  it('bubble_wrap', 'Bubble Wrap', 'Cleaning', 15, 'pop', 'Drop it where people walk. POP POP POP.',
    [['rr', -10, -8, 20, 16, 2, 'rgba(220,240,255,0.9)', 1], ['c', -5, -3, 2.2, null, '#9fc5e8'], ['c', 0, -3, 2.2, null, '#9fc5e8'], ['c', 5, -3, 2.2, null, '#9fc5e8'], ['c', -5, 3, 2.2, null, '#9fc5e8'], ['c', 0, 3, 2.2, null, '#9fc5e8'], ['c', 5, 3, 2.2, null, '#9fc5e8']]);

  // ---------------- Clinic ----------------
  it('stethoscope', 'Stethoscope', 'Clinic', 40, 'metal disguise', 'Wear it and staff assume you are a very confident resident.',
    [['a', 0, -3, 7, 3.4, 6, '#444', 2], ['l', 0, 4, 0, 7, '#444', 2], ['c', 0, 9, 3, M, 1]]);
  it('reflex_hammer', 'Reflex Hammer', 'Clinic', 30, 'metal', 'Use it to bonk. Knees jerk, people drop things, vending machines give up snacks.',
    [['l', -8, 10, 4, -2, '#999', 2], ['p', [0, -10, 10, -1, 7, 2, -3, -7], '#e06666', 1]], { tool: 'bonk' });
  it('otoscope', 'Otoscope', 'Clinic', 25, 'metal', 'Ear-looker. The goose looks into it. Sees goose.',
    [['rr', -3, -2, 6, 14, 2, '#555', 1], ['p', [-4, -2, 4, -2, 1, -10, -1, -10], '#bbb', 1]]);
  it('tongue_depressors', 'Tongue Depressors', 'Clinic', 15, '', 'Use it to scatter them everywhere.',
    [['p', [-10, -2, 9, -5, 10, -2, -9, 1], '#f1d38b', 1], ['p', [-10, 3, 9, 1, 10, 4, -9, 6], '#f1d38b', 1]], { tool: 'scatter' });
  it('bp_cuff', 'Blood Pressure Cuff', 'Clinic', 20, '', 'Squeeeeeeze.',
    [['rr', -10, -4, 20, 8, 2, '#3d85c6', 1], ['l', 0, 4, 4, 9, '#333', 1.5], ['c', 6, 10, 3, '#222', 1]]);
  it('thermometer', 'Thermometer', 'Clinic', 15, '', 'Goose temperature: spicy.',
    [['rr', -2, -10, 4, 18, 2, W, 1], ['c', 0, 9, 3, '#e06666', 1], ['r', -1, 0, 2, 8, '#e06666']]);
  it('pulse_ox', 'Pulse Oximeter', 'Clinic', 20, '', 'Clips on a finger. Or a beak.',
    [['rr', -8, -5, 16, 10, 4, '#a4c2f4', 1], ['r', -4, -2, 8, 4, '#222', 0]]);
  it('tape_measure', 'Tape Measure', 'Clinic', 10, 'metal', 'Goose: 31 inches, neck extended.',
    [['rr', -8, -8, 16, 16, 3, '#f6d55c', 1], ['c', 0, 0, 3, '#333'], ['r', 8, 2, 4, 3, '#ddd', 1]]);
  it('exam_paper', 'Exam Table Paper', 'Clinic', 15, 'paper trail', 'That crinkly roll. Carry it to make a trail.',
    [['c', 0, 0, 7, W, 1], ['c', 0, 0, 2.5, '#ccc'], ['r', -12, 4, 12, 5, W, 1]]);
  it('ice_pack', 'Ice Pack', 'Clinic', 15, 'comfort', 'Cold comfort, literally.',
    [['rr', -9, -6, 18, 12, 4, '#cfe2f3', 1], ['t', '*', 0, 1, '#6fa8dc', 10]]);

  // ---------------- Security ----------------
  it('walkie_talkie', 'Walkie-Talkie', 'Security', 35, 'metal', 'Use it to make static and confuse everyone nearby.',
    [['rr', -5, -6, 10, 16, 2, '#333', 1], ['r', 2, -12, 2, 7, '#333', 0], ['r', -3, -3, 6, 4, '#9fe29f', 0]], { tool: 'beep' });
  it('megaphone', 'Megaphone', 'Security', 45, '', 'Use it for a MEGA-HONK heard three rooms away.',
    [['p', [-8, -3, 4, -8, 4, 8, -8, 3], '#e06666', 1], ['r', -11, -3, 3, 6, '#555', 1], ['e', 4, 0, 2, 8, '#ccc', 1]], { tool: 'amplify' });
  it('flashlight', 'Flashlight', 'Security', 30, 'metal', 'Use it to switch it on. Lights the dark floors.',
    [['rr', -10, -3, 15, 6, 2, '#555', 1], ['p', [5, -5, 11, -6, 11, 6, 5, 5], '#888', 1], ['r', 10, -5, 1.5, 10, '#fff475']], { tool: 'light' });
  it('security_cap', 'Security Cap', 'Security', 30, 'disguise', 'Officer Goose, reporting for duty.',
    [['e', 0, 0, 9, 6, '#1c2b4a', 1], ['e', 0, 5, 10, 3, '#1c2b4a', 1], ['r', -2, -3, 4, 3, '#f1c232', 0]]);
  it('key_ring', 'Ring of Keys', 'Security', 40, 'metal key', 'Jangly. Opens STAFF ONLY doors while carried.',
    [['a', -4, -4, 5, 0, 6.3, '#999', 1.8], ['p', [0, 0, 9, 9, 7, 11, -1, 3], '#d4b44a', 1], ['p', [-2, 2, 1, 11, -1, 12, -4, 4], '#bbb', 1]]);

  // ---------------- Celebration ----------------
  it('party_popper', 'Party Popper', 'Celebration', 20, '', 'Use it to POP. Startles everyone, delights patients.',
    [['p', [-8, 10, 2, -4, 6, 0], '#f6a04d', 1], ['c', 6, -6, 1.2, '#e06666'], ['c', 9, -3, 1.2, '#6fa8dc'], ['c', 3, -9, 1.2, '#93c47d']], { tool: 'confetti' });
  it('confetti_bag', 'Bag of Confetti', 'Celebration', 15, '', 'Use it to scatter confetti everywhere.',
    [['p', [-7, -6, 7, -6, 9, 10, -9, 10], W, 1], ['c', -3, 2, 1.5, '#e06666'], ['c', 2, 4, 1.5, '#6fa8dc'], ['c', 0, -1, 1.5, '#f6d55c'], ['c', 4, 0, 1.5, '#93c47d']], { tool: 'scatter' });
  it('sparkling_cider', 'Sparkling Cider', 'Celebration', 30, 'drink glass', 'For toasting new wings. Use it to spill it.',
    [['rr', -4, -4, 8, 15, 2, '#6aa84f', 1], ['r', -1.5, -11, 3, 7, '#6aa84f', 1], ['r', -4, 1, 8, 5, '#f1c232', 0]], { tool: 'spill' });
  it('trophy', 'Trophy', 'Celebration', 45, 'metal', '"Best Patient Experience". Ironic now.',
    [['p', [-7, -9, 7, -9, 5, 0, -5, 0], '#f1c232', 1], ['r', -1.5, 0, 3, 5, '#d4a017'], ['r', -5, 5, 10, 4, '#7f6000', 1]]);
  it('gala_program', 'Gala Program', 'Celebration', 15, 'paper', 'Order of events. Item 4: ribbon cutting.', paper('#c9a227'));
  it('golden_shovel', 'Golden Shovel', 'Celebration', 60, 'heavy metal', 'For ceremonial groundbreakings. Ceremonially stolen.',
    [['l', -9, 10, 4, -3, '#b5835a', 2.5], ['p', [2, -5, 9, -12, 12, -9, 5, -2], '#f1c232', 1]]);
  it('bow_tie', 'Bow Tie', 'Celebration', 20, 'fabric disguise', 'Black tie optional. Goose: optional.',
    [['p', [0, 0, -9, -6, -9, 6], '#cc0000', 1], ['p', [0, 0, 9, -6, 9, 6], '#cc0000', 1], ['c', 0, 0, 2, '#aa0000', 1]]);
  it('giant_scissors', 'Giant Ceremonial Scissors', 'Celebration', 70, 'metal sharp heavy', 'Use it to cut the ribbon. Or anything else.',
    [['l', -6, 4, 11, -6, '#c9d2da', 3], ['l', -6, -4, 11, 6, '#c9d2da', 3], ['c', -9, -6, 3.5, '#e06666', 1], ['c', -9, 6, 3.5, '#e06666', 1]], { tool: 'cut' });

  // ---------------- Garden ----------------
  it('trowel', 'Garden Trowel', 'Garden', 20, 'metal', "The gardener's favourite. Do not lose it in the pond.",
    [['rr', -11, -1.5, 8, 3, 1, '#b5835a', 1], ['p', [-3, -3, 10, 0, -3, 3], M, 1]]);
  it('watering_can', 'Watering Can', 'Garden', 25, '', 'Use it to water plants. And people.',
    [['rr', -7, -4, 12, 12, 2, '#6aa84f', 1], ['p', [5, 0, 11, -7, 12, -6, 6, 3], '#6aa84f', 1], ['a', -2, -4, 5, 3.3, 6.1, '#4e8a3a', 2]], { tool: 'spray' });
  it('sun_hat', 'Sun Hat', 'Garden', 20, 'fabric disguise', "Wide brim. Nobody suspects a goose in a sun hat.",
    [['e', 0, 2, 11, 5, '#f1d38b', 1], ['e', 0, -1, 6, 5, '#f1d38b', 1], ['r', -6, 0, 12, 2, '#e06666', 0]]);
  it('pinecone', 'Pinecone', 'Garden', 10, '', 'From the pines by the front doors.',
    [['e', 0, 0, 6, 9, '#8b5a2b', 1], ['l', -5, -3, 5, -3, '#5b3a1e', 1], ['l', -6, 1, 6, 1, '#5b3a1e', 1], ['l', -5, 5, 5, 5, '#5b3a1e', 1]]);
  it('koi_food', 'Koi Food', 'Garden', 15, 'food', 'The koi know the sound of this shaker.',
    [['rr', -6, -8, 12, 16, 2, '#f6a04d', 1], ['c', 0, 0, 3, '#e06666']]);
  it('seed_packet', 'Seed Packet', 'Garden', 10, 'paper', 'Sunflowers.',
    [['r', -7, -9, 14, 18, W, 1], ['c', 0, -1, 4, '#f6d55c', 1]]);

  // ---------------- Research ----------------
  it('grant_proposal', 'Grant Proposal', 'Office', 45, 'paper', 'Due at 5pm. It is 4:52pm.', paper('#674ea7'));
  it('poster_tube', 'Poster Tube', 'Office', 25, '', 'Contains a conference poster. And hopes.',
    [['rr', -11, -3, 22, 6, 3, '#444', 1], ['r', 8, -3, 3, 6, '#888', 0]]);
  it('usb_drive', 'USB Drive', 'Office', 30, '', '"FINAL_final_v7".',
    [['rr', -6, -3, 10, 6, 1, '#3d85c6', 1], ['r', 4, -2, 4, 4, '#ccc', 1]]);

  // ---------------- Laundry ----------------
  it('scrub_top', 'Scrub Top', 'Laundry', 25, 'fabric disguise', 'Ceil blue. Goose is now staff.',
    [['p', [-7, -9, -3, -9, 0, -5, 3, -9, 7, -9, 11, -4, 8, -1, 7, 10, -7, 10, -8, -1, -11, -4], '#7fb6d6', 1]]);
  it('towel', 'Towel', 'Laundry', 10, 'fabric', 'Fluffy, fresh, folded (formerly).',
    [['rr', -10, -6, 20, 12, 2, W, 1], ['l', -10, 2, 10, 2, '#9fc5e8', 1.5]]);
  it('pillowcase', 'Pillowcase', 'Laundry', 10, 'fabric', 'Smells like industrial lavender.',
    [['rr', -10, -7, 20, 14, 4, '#f3f6fa', 1]]);
  it('sock', 'Lone Sock', 'Laundry', 10, 'fabric', 'Its partner is in another dryer, somewhere.',
    [['p', [-4, -10, 3, -10, 3, 3, 8, 5, 8, 10, -2, 10, -4, 6], W, 1]]);

  // ---------------- Kitchen ----------------
  it('ladle', 'Ladle', 'Kitchen', 20, 'metal', 'Soup delivery device.',
    [['l', -10, -10, 3, 3, M, 2], ['c', 5, 5, 5, M, 1]]);
  it('spatula', 'Spatula', 'Kitchen', 15, 'metal', 'Flipper of pancakes.',
    [['l', -10, 10, 1, -1, '#333', 2.5], ['rr', 0, -10, 8, 10, 1, M, 1]]);
  it('hairnet', 'Hairnet', 'Kitchen', 10, 'fabric disguise', 'Kitchen-compliant goose.',
    [['e', 0, 0, 10, 7, 'rgba(200,200,220,0.6)', 1], ['l', -6, -4, 6, 4, '#aaa', 1], ['l', -6, 4, 6, -4, '#aaa', 1]]);
  it('pot_lid', 'Pot Lid', 'Kitchen', 20, 'metal', 'Use it to CLANG. Basically a cymbal.',
    [['e', 0, 1, 11, 7, M, 1], ['e', 0, -3, 3, 2, '#555', 1]], { tool: 'amplify' });
  it('salt_shaker', 'Salt Shaker', 'Kitchen', 10, '', 'Low-sodium, ironically.',
    [['rr', -4, -8, 8, 16, 3, W, 1], ['r', -4, -8, 8, 4, '#ccc', 0]]);

  // Vending / dispenser pools (used by props)
  CG.VEND = {
    snacks: ['jello_cup', 'saltines', 'ginger_ale', 'pudding_cup', 'apple', 'muffin', 'juice_box', 'cookies'],
    parking: ['parking_ticket'],
    blankets: ['warm_blanket'],
    scrubs: ['scrub_top', 'surgical_cap'],
    toys: ['rubber_duck', 'crayons', 'sticker_sheet', 'teddy_bear', 'superhero_cape'],
    kiosk: ['appointment_card'],
    ice: ['ice_pack'],
    gowns: ['hospital_gown'],
    linen: ['towel', 'pillowcase', 'sock'],
    supplies: ['gauze_roll', 'bandage_tape', 'glove_box', 'tongue_depressors', 'bubble_wrap'],
    lab: ['pipette_tips', 'specimen_tube', 'centrifuge_tube', 'petri_dish'],
    coffee: ['coffee_cup', 'muffin', 'coffee_cup', 'cookies'],
  };
})();
