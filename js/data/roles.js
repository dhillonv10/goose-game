/* CODE GOOSE — NPC roles.
 * behavior: staff | guard | visitor | patient | dog
 * speed/chase in px/s, sight in tiles, startle = chance a honk startles them (0..1)
 */
(function () {
  'use strict';
  const CG = (typeof window !== 'undefined' ? window : globalThis).CG;
  const R = (CG.ROLES = {});

  const GENERIC = {
    spot: ['Is that... a goose?', 'Hey! HEY!', 'Why is there a goose in here?', 'Somebody call facilities!', 'Not today, goose.'],
    chase: ['Give that back!', 'Come here, you!', 'Drop it! DROP IT!', 'That is NOT yours!', 'Stop that bird!'],
    startle: ['AAH!', 'Whoa!', 'Gah!', 'Yikes!', 'My heart!'],
    slip: ['Whoaaa—', 'Oof!', 'Who left this here?!', 'My back!'],
    caught: ['Gotcha.', 'Mine, thank you.', 'Nice try.', 'Back where it belongs.'],
    giveup: ['Where did it go?', 'Ugh, forget it.', 'I need a vacation.', 'Fast little thing.'],
    shoo: ['Out! Staff only!', 'Shoo! Shoo!', 'You can\'t be in here!'],
    fix: ['Who turned this on?', 'Seriously?', 'Every. Single. Day.'],
    idle: ['Busy day.', 'Coffee break soon.', 'Where did I leave that?', 'Running ten minutes behind.'],
    found: ['How did this get here?', 'Huh. That goes back.', 'This again?'],
  };
  const PATIENT_LINES = {
    laugh: ['Ha! A goose!', 'Best part of my week.', 'Look at that goose go!', 'Did that goose just honk at me?', 'This place has a mascot now?'],
    thanks: ['Oh! Thank you, goose!', 'Exactly what I needed.', 'You sweet bird.', 'Honk to you too!', 'Bless your feathers.'],
    cheer: ['WOO!', 'Yay!', 'Ring it!', 'Congratulations!'],
    wish: ['I could really use something...', 'If only...'],
  };

  function role(id, name, behavior, look, o) {
    R[id] = Object.assign({
      id, name, behavior, look,
      speed: 62, chase: 145, sight: 6.5, startle: 0.85, firm: false, stationary: false, fixer: true, timid: false,
      lines: {},
    }, o || {});
    const L = R[id].lines;
    if (behavior !== 'dog') for (const k in GENERIC) L[k] = (L[k] || []).concat(GENERIC[k]);
    if (behavior === 'patient' || behavior === 'visitor') for (const k in PATIENT_LINES) L[k] = (L[k] || []).concat(PATIENT_LINES[k]);
  }
  // look: top, pants, coat (white coat), hat: none|scrubcap|chef|cap|hairnet|beanie|scarf|bouffant|beret, hatC, acc: [...]
  const scrubs = (c, extra) => Object.assign({ top: c, pants: c, coat: false, hat: 'none', acc: ['badge'] }, extra || {});

  role('receptionist', 'Receptionist', 'staff', { top: '#c27ba0', pants: '#3b3b4f', acc: ['badge', 'headset'] },
    { stationary: true, station: ['reception_desk', 'welcome_desk', 'desk', 'counter'], startle: 0.95, lines: { spot: ['Do you have an appointment?', 'Sir, this is a waiting room.', 'Please take a number, goose.'], chase: ['That\'s my stamp!', 'I need that for check-in!'] } });
  role('greeter', 'Volunteer Greeter', 'staff', { top: '#f1c232', pants: '#3b3b4f', acc: ['badge', 'vest'] },
    { speed: 55, chase: 120, startle: 1, lines: { spot: ['Welcome to ' + CG.HOSPITAL.short + '! Oh. A goose.', 'Can I help you find... the exit?'] } });
  role('valet', 'Valet Attendant', 'staff', { top: '#cc4125', pants: '#222', hat: 'cap', hatC: '#cc4125', acc: ['vest'] },
    { station: ['parking_booth'], chase: 150, lines: { spot: ['No parking for geese!', 'Ticket, please. Hey!'] } });
  role('security', 'Security Officer', 'guard', { top: '#1c2b4a', pants: '#1c2b4a', hat: 'cap', hatC: '#1c2b4a', acc: ['badge', 'radio'] },
    { speed: 66, chase: 158, sight: 8, startle: 0.25, firm: true, fixer: false, lines: { spot: ['Code Goose! Code Goose!', 'Security! Stop right there!', 'I have eyes on the bird.'], chase: ['Halt, goose!', 'Dispatch, it is heading for the elevators!'], shoo: ['Move along, bird.', 'Restricted area. Out.'] } });
  role('nurse', 'Oncology Nurse', 'staff', scrubs('#5b8fd6', { acc: ['badge', 'steth'] }),
    { chase: 150, lines: { spot: ['Not on my unit!', 'Did a goose just walk past the nurse station?'], chase: ['That is a patient supply!', 'Come back here this instant!'] } });
  role('night_nurse', 'Night Nurse', 'staff', scrubs('#674ea7', { acc: ['badge', 'flashlight'] }),
    { sight: 5.5, lines: { spot: ['Who\'s there?', 'Hello? Is someone in the dark?'] } });
  role('navigator', 'Nurse Navigator', 'staff', scrubs('#45818e', { acc: ['badge', 'clipboardAcc'] }), {});
  role('oncologist', 'Oncologist', 'staff', { top: '#6fa8dc', pants: '#333', coat: true, acc: ['badge', 'steth', 'glasses'] },
    { speed: 70, chase: 140, lines: { spot: ['Fascinating. A goose.', 'Who consulted the goose?'], chase: ['That chart is HIPAA-protected!'] } });
  role('surgeon', 'Surgical Oncologist', 'staff', scrubs('#3a7d6b', { hat: 'scrubcap', hatC: '#e06666', acc: ['mask', 'badge'] }),
    { chase: 152, startle: 0.75, lines: { spot: ['That bird is NOT sterile!', 'Get that goose out of my OR!'], chase: ['That is a SCALPEL, goose!', 'Sharps! SHARPS!'] } });
  role('anesthesiologist', 'Anesthesiologist', 'staff', scrubs('#3a7d6b', { hat: 'scrubcap', hatC: '#6fa8dc', acc: ['mask', 'badge'] }), { stationary: true, station: ['anesthesia_machine'] });
  role('scrub_tech', 'Surgical Tech', 'staff', scrubs('#3a7d6b', { hat: 'bouffant', hatC: '#7fb6d6', acc: ['mask'] }), { chase: 150 });
  role('rad_therapist', 'Radiation Therapist', 'staff', scrubs('#2f5d8a', { acc: ['badge', 'dosimeter'] }),
    { lines: { spot: ['The vault is not a petting zoo!', 'Beam off! There\'s a goose!'] } });
  role('physicist', 'Medical Physicist', 'staff', { top: '#93c47d', pants: '#555', coat: true, acc: ['badge', 'glasses'] },
    { speed: 58, chase: 130, startle: 0.9, lines: { spot: ['That goose is uncalibrated.', 'Statistically improbable goose.'] } });
  role('dosimetrist', 'Dosimetrist', 'staff', { top: '#8e7cc3', pants: '#444', acc: ['badge', 'glasses'] }, { stationary: true, station: ['workstation', 'desk'] });
  role('mri_tech', 'MRI Technologist', 'staff', scrubs('#1c4587', { acc: ['badge'] }),
    { chase: 155, lines: { spot: ['NO METAL IN ZONE FOUR!', 'Is that goose MRI-safe?!'], chase: ['Drop the metal, goose!'] } });
  role('radiologist', 'Radiologist', 'staff', { top: '#444', pants: '#333', coat: true, acc: ['badge', 'glasses'] },
    { stationary: true, station: ['reading_desk', 'workstation'], speed: 55, chase: 125, sight: 5, lines: { spot: ['Please, I am reading a scan.', 'Who turned on the lights?'] } });
  role('sonographer', 'Sonographer', 'staff', scrubs('#c27ba0', { acc: ['badge'] }), {});
  role('pharmacist', 'Oncology Pharmacist', 'staff', { top: '#3d85c6', pants: '#333', coat: true, acc: ['badge', 'glasses'] },
    { stationary: true, station: ['pill_counter', 'pass_window', 'counter'], lines: { spot: ['This is a CLEAN room!', 'Absolutely not, goose.'], chase: ['That was double-checked!'] } });
  role('pharm_tech', 'Pharmacy Tech', 'staff', scrubs('#3d85c6', { hat: 'bouffant', hatC: '#fff', acc: ['mask'] }), {});
  role('phlebotomist', 'Phlebotomist', 'staff', scrubs('#a64d79', { acc: ['badge'] }), { lines: { spot: ['Little pinch? No? Okay.', 'No geese in the draw room!'] } });
  role('lab_tech', 'Lab Technologist', 'staff', { top: '#6aa84f', pants: '#333', coat: true, acc: ['badge', 'goggles'] }, {});
  role('pathologist', 'Pathologist', 'staff', { top: '#3b3b4f', pants: '#333', coat: true, acc: ['badge', 'glasses'] }, { stationary: true, station: ['microscope_bench'] });
  role('researcher', 'Research Scientist', 'staff', { top: '#e69138', pants: '#3b3b4f', coat: true, acc: ['badge', 'goggles'] },
    { speed: 64, startle: 0.9, lines: { spot: ['Is this goose part of a study?', 'Did that goose sign the consent form?'], chase: ['My data!', 'That\'s three years of work!'] } });
  role('coordinator', 'Trial Coordinator', 'staff', { top: '#76a5af', pants: '#333', acc: ['badge', 'lanyard'] }, { lines: { chase: ['That\'s a regulatory binder!'] } });
  role('janitor', 'Environmental Services', 'staff', { top: '#6a7f5a', pants: '#3b4a30', hat: 'cap', hatC: '#6a7f5a', acc: ['badge'] },
    { speed: 55, chase: 135, mops: true, lines: { spot: ['I just mopped there!', 'Goose prints. Great.'], fix: ['I got it, I got it.'] } });
  role('cook', 'Café Cook', 'staff', { top: '#ffffff', pants: '#333', hat: 'chef', hatC: '#fff', acc: ['apron'] },
    { chase: 150, lines: { spot: ['Out of my kitchen!', 'Health inspector is coming today!'], chase: ['That is somebody\'s LUNCH!'] } });
  role('barista', 'Barista', 'staff', { top: '#6b4a2e', pants: '#222', hat: 'cap', hatC: '#6b4a2e', acc: ['apron'] }, { stationary: true, station: ['coffee_bar', 'counter'], lines: { spot: ['One oat-milk honk?'] } });
  role('food_service', 'Food Service Aide', 'staff', { top: '#93c47d', pants: '#333', hat: 'hairnet', acc: ['apron'] }, {});
  role('gardener', 'Gardener', 'staff', { top: '#6aa84f', pants: '#7a5230', hat: 'sunhat', hatC: '#f1d38b', acc: ['apron'] },
    { speed: 52, chase: 135, lines: { spot: ['Stay out of my petunias!', 'Not the koi pond again!'] } });
  role('librarian', 'Patient Librarian', 'staff', { top: '#8e7cc3', pants: '#3b3b4f', acc: ['glasses', 'badge'] },
    { speed: 50, chase: 125, startle: 1, lines: { spot: ['Shhh!', 'Quiet zone, please. QUIET.'], chase: ['That book is overdue!'] } });
  role('shopkeeper', 'Gift Shop Clerk', 'staff', { top: '#f4a6c0', pants: '#3b3b4f', acc: ['badge', 'apron'] }, { station: ['counter', 'display_shelf'], lines: { chase: ['You have to pay for that!'] } });
  role('executive', 'Chief Executive', 'staff', { top: '#2b2b3b', pants: '#2b2b3b', acc: ['tie', 'glasses'] },
    { speed: 60, chase: 138, startle: 0.9, lines: { spot: ['Who approved a goose?', 'This is a liability.', 'Get me Facilities. NOW.'], chase: ['That is a company asset!', 'Do you know who I am?'] } });
  role('assistant', 'Executive Assistant', 'staff', { top: '#c27ba0', pants: '#2b2b3b', acc: ['headset', 'badge'] }, { stationary: true, station: ['desk'] });
  role('social_worker', 'Social Worker', 'staff', { top: '#f6b26b', pants: '#3b3b4f', acc: ['badge', 'lanyard'] }, { speed: 58, chase: 120 });
  role('child_life', 'Child Life Specialist', 'staff', { top: '#f6d55c', pants: '#3d85c6', acc: ['badge', 'stickers'] },
    { speed: 64, chase: 130, startle: 0.7, lines: { spot: ['A goose! Everyone, look!', 'Okay, goose, gentle please.'] } });
  role('dietitian', 'Dietitian', 'staff', { top: '#93c47d', pants: '#333', coat: true, acc: ['badge'] }, { lines: { chase: ['That is NOT a balanced snack!'] } });
  role('wellness', 'Wellness Instructor', 'staff', { top: '#45818e', pants: '#222', acc: ['headband'] },
    { speed: 58, chase: 135, startle: 0.6, lines: { spot: ['Breathe in... is that a goose?', 'Namaste, goose. Now leave.'] } });
  role('speech_therapist', 'Speech Therapist', 'staff', { top: '#e06666', pants: '#3b3b4f', acc: ['badge'] }, { lines: { spot: ['Say "HONK"... oh, you can.'] } });
  role('courier', 'Lab Courier', 'staff', { top: '#f1c232', pants: '#3b3b4f', hat: 'cap', hatC: '#3d85c6', acc: ['badge'] }, { speed: 72, chase: 160 });
  role('transporter', 'Patient Transporter', 'staff', scrubs('#76a5af', { acc: ['badge'] }), { speed: 70, chase: 150 });
  role('engineer', 'Facilities Engineer', 'staff', { top: '#e69138', pants: '#3b3b4f', hat: 'hardhat', hatC: '#f1c232', acc: ['vest'] }, { firm: true, startle: 0.5, lines: { fix: ['Facilities. On it.'] } });
  role('dock_worker', 'Receiving Clerk', 'staff', { top: '#76a5af', pants: '#3b4a30', hat: 'cap', hatC: '#f1c232', acc: ['vest'] }, { chase: 150 });
  role('laundry_worker', 'Linen Services Aide', 'staff', { top: '#9fc5e8', pants: '#3b3b4f', hat: 'hairnet', acc: ['apron'] }, {});
  role('photographer', 'Event Photographer', 'staff', { top: '#222', pants: '#222', acc: ['camera'] }, { speed: 66, startle: 1, lines: { spot: ['Smile, goose!', 'This is going in the newsletter.'] } });
  role('pilot', 'Flight Nurse', 'staff', { top: '#1c4587', pants: '#1c4587', hat: 'helmet', hatC: '#fff', acc: ['badge'] }, { firm: true, startle: 0.5 });
  role('chief_nurse', 'Charge Nurse', 'staff', scrubs('#1c4587', { acc: ['badge', 'steth', 'clipboardAcc'] }), { chase: 155, sight: 7.5, startle: 0.6 });

  role('visitor', 'Family Visitor', 'visitor', { top: '#76a5af', pants: '#3b3b4f', acc: [] }, { speed: 50, startle: 1, fixer: false });
  role('donor', 'Blood Donor', 'visitor', { top: '#e06666', pants: '#3b3b4f', acc: ['bandage'] }, { speed: 50, startle: 1, fixer: false });
  role('patient', 'Patient', 'patient', { top: '#a7c7e7', pants: '#a7c7e7', acc: [] }, { speed: 30, startle: 0, fixer: false });
  role('patient_child', 'Young Patient', 'patient', { top: '#f6d55c', pants: '#3d85c6', acc: [] }, { speed: 55, startle: 0, fixer: false, scale: 0.75 });
  role('therapy_dog', 'Therapy Dog', 'dog', { top: '#d9a066', pants: '#d9a066', acc: ['vest'] }, { speed: 70, chase: 165, sight: 7, startle: 1, fixer: false, lines: { spot: ['Woof!'], chase: ['WOOF WOOF!'], startle: ['Yip!'], giveup: ['...woof.'] } });

  // looks used for patient variety
  CG.PATIENT_LOOKS = [
    { top: '#a7c7e7', pants: '#a7c7e7', hat: 'beanie', hatC: '#e06666' },
    { top: '#f4cccc', pants: '#3b3b4f', hat: 'scarf', hatC: '#8e7cc3' },
    { top: '#b6d7a8', pants: '#555', hat: 'none' },
    { top: '#ffe599', pants: '#3b3b4f', hat: 'beanie', hatC: '#3d85c6' },
    { top: '#d9d2e9', pants: '#444', hat: 'scarf', hatC: '#e69138' },
    { top: '#cfe2f3', pants: '#cfe2f3', hat: 'none', bald: true },
    { top: '#f9cb9c', pants: '#3b3b4f', hat: 'cap', hatC: '#6aa84f' },
  ];
  CG.SKINS = ['#f3d2b0', '#e0b48a', '#c68e62', '#a46b43', '#7d4f30', '#5a3824', '#f6dcc8'];
  CG.HAIRS = ['#2b1d14', '#4a2f1d', '#7a4b2a', '#b8864b', '#d9b36c', '#8a8a8a', '#dddddd', '#a33b20', '#111111'];
})();
