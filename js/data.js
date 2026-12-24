(function (global) {
  'use strict';

  var STORAGE_KEY = 'karasuno_court_rank_v1';

  var PHYSICAL_AXES = [
    {
      key: 'power',
      label: 'Power',
      jp: 'パワー',
      code: 'PWR',
      description: 'Arm swing velocity, heavy ball contact, and topspin serve force.'
    },
    {
      key: 'jumping',
      label: 'Jumping',
      jp: 'バネ',
      code: 'JMP',
      description: 'Approach vertical, standing block touch, and hang-time control.'
    },
    {
      key: 'stamina',
      label: 'Stamina',
      jp: 'スタミナ',
      code: 'STA',
      description: 'Consistency across long 3-set matches and back-to-back rallies.'
    },
    {
      key: 'speed',
      label: 'Speed',
      jp: 'スピード',
      code: 'SPD',
      description: 'First-step burst to chase tips, cover blocks, and transition fast.'
    },
    {
      key: 'agility',
      label: 'Agility',
      jp: '敏捷性',
      code: 'AGL',
      description: 'Footwork adjustments, mid-air body control, and quick direction changes.'
    },
    {
      key: 'gameSense',
      label: 'Game Sense',
      jp: '頭脳',
      code: 'IQ',
      description: 'Reading hitters/setters, shot selection, and court awareness.'
    }
  ];

  var TECHNIQUE_AXES = [
    {
      key: 'serve',
      label: 'Serve',
      jp: 'サーブ',
      code: 'SRV',
      description: 'Serve placement, float/topspin consistency, and pressure under score.'
    },
    {
      key: 'reception',
      label: 'Reception',
      jp: 'レセプション',
      code: 'REC',
      description: 'Serve-receive platform stability and passing in-system to target.'
    },
    {
      key: 'dig',
      label: 'Dig',
      jp: 'ディグ',
      code: 'DIG',
      description: 'Hard-driven spike saves, pancake/dive timing, and out-of-system emergency touches.'
    },
    {
      key: 'setting',
      label: 'Setting',
      jp: 'トス',
      code: 'SET',
      description: 'Hand contact cleanliness, tempo control, and out-of-system bump sets.'
    },
    {
      key: 'spike',
      label: 'Spike',
      jp: 'スパイク',
      code: 'SPK',
      description: 'Approach timing, wrist snap, tooling the block, and wiping/rolling shots.'
    },
    {
      key: 'block',
      label: 'Block',
      jp: 'ブロック',
      code: 'BLK',
      description: 'Read-blocking footwork, pressing over the tape, and closing seams.'
    }
  ];

  var ALL_AXES = PHYSICAL_AXES.concat(TECHNIQUE_AXES);

  var POSITIONS = {
    S: { code: 'S', name: 'Setter', jp: 'セッター', badgeColor: '#F97316' },
    OH: { code: 'OH', name: 'Outside Hitter', jp: 'ウィングスパイカー', badgeColor: '#FB923C' },
    OPP: { code: 'OPP', name: 'Opposite Hitter', jp: 'オポジット', badgeColor: '#FBBF24' },
    MB: { code: 'MB', name: 'Middle Blocker', jp: 'ミドルブロッカー', badgeColor: '#38BDF8' },
    L: { code: 'L', name: 'Libero / DS', jp: 'リベロ', badgeColor: '#34D399' }
  };

  var POSITION_WEIGHTS = {
    S: {
      power: 0.5, jumping: 0.7, stamina: 1.1, speed: 1.1, agility: 1.2, gameSense: 1.5,
      serve: 1.1, reception: 0.4, dig: 1.0, setting: 1.8, spike: 0.6, block: 0.9
    },
    OH: {
      power: 1.1, jumping: 1.1, stamina: 1.1, speed: 1.0, agility: 1.0, gameSense: 1.1,
      serve: 1.0, reception: 1.4, dig: 1.1, setting: 0.6, spike: 1.4, block: 0.9
    },
    OPP: {
      power: 1.4, jumping: 1.3, stamina: 1.0, speed: 0.9, agility: 0.9, gameSense: 1.0,
      serve: 1.2, reception: 0.7, dig: 0.9, setting: 0.8, spike: 1.6, block: 1.2
    },
    MB: {
      power: 1.1, jumping: 1.5, stamina: 1.0, speed: 1.1, agility: 1.0, gameSense: 1.1,
      serve: 0.9, reception: 0.3, dig: 0.6, setting: 0.4, spike: 1.4, block: 1.8
    },
    L: {
      power: 0.3, jumping: 0.4, stamina: 1.2, speed: 1.5, agility: 1.6, gameSense: 1.4,
      serve: 0.7, reception: 1.9, dig: 1.9, setting: 1.1, spike: 0.2, block: 0.1
    }
  };

  var SHOUTOUT_TAGS = [
    'Court Energy & Hype',
    'Clutch Under Pressure',
    'Fearless Floor Defense',
    'Smart Shot Placement',
    'Consistent Float Serve',
    'Great Seam Communication',
    'Net Presence',
    'Fastest Learner',
    'Always Covers Hitters',
    'Calm Out-of-System Anchor'
  ];

  var SELF_ASSESSMENT_RUBRICS = {
    power: {
      anchors: '1–3 Developing · 4–6 Solid League · 7–8 Competitive Standout · 9–10 Heavy Cannon',
      questions: [
        'How consistently do your full-swing attacks force defenders back on their heels?',
        'When hitting out-of-system high balls, how much pace can you generate safely?',
        'How strong is your core-to-shoulder whip on jump or standing serves?'
      ]
    },
    jumping: {
      anchors: '1–3 Grounded · 4–6 Net-Level Reach · 7–8 Solid Above-Tape · 9–10 Sky-High Hangtime',
      questions: [
        'How clean and explosive is your 3-step or 4-step approach plant into vertical lift?',
        'How reliably do your hands penetrate above the top tape when blocking?',
        'How well do you maintain your peak jump height late into Set 3?'
      ]
    },
    stamina: {
      anchors: '1–3 Winded Early · 4–6 Steady 2 Sets · 7–8 All-Night Engine · 9–10 Endless Tank',
      questions: [
        'Do your legs stay low on defense during 25+ second rallies?',
        'How sharp is your decision-making in Set 3 of a tight league night?',
        'How quickly do you recover between repeated transition approaches?'
      ]
    },
    speed: {
      anchors: '1–3 Measured · 4–6 Good Base Range · 7–8 Fast Transition · 9–10 Flash Decoy',
      questions: [
        'How fast do you peel off the net to get into your hitting or defensive base?',
        'Can you sprint down short tips and shanked passes outside the sidelines?',
        'How quickly do you close lateral gaps on outside or quick-tempo sets?'
      ]
    },
    agility: {
      anchors: '1–3 Upright · 4–6 Balanced Footwork · 7–8 Crisp Micro-Steps · 9–10 Elastic Balance',
      questions: [
        'How smoothly do you adjust your feet when a pass or set drifts off target?',
        'How cleanly do you roll, sprawl, or recover back to your feet after a floor save?',
        'How well can you adjust your body mid-air to hit a tight or inside set?'
      ]
    },
    gameSense: {
      anchors: '1–3 Ball-Watching · 4–6 Knows Rotations · 7–8 Reads Seams · 9–10 Court Tactician',
      questions: [
        'Do you read the opposing setter’s shoulders and hips before the ball leaves their hands?',
        'How well do you spot open court pockets, deep corners, or high hands to tool?',
        'How proactively do you communicate seams, tips, and hitter tendencies to teammates?'
      ]
    },
    serve: {
      anchors: '1–3 Getting It In · 4–6 Reliable Target · 7–8 Tricky Float/Spin · 9–10 Ace Threat',
      questions: [
        'How high is your in-bounds serve percentage when targeting a specific zone (1, 5, or short)?',
        'How much late float movement or heavy topspin drop does your serve create?',
        'How calm and routine-driven are you at the line at 23–23?'
      ]
    },
    reception: {
      anchors: '1–3 Keep It Up · 4–6 Playable Passes · 7–8 In-System Target · 9–10 Dime Machine',
      questions: [
        'How quiet and early do you form your platform against tough float and topspin serves?',
        'How often do your serve-receives land cleanly in the setter’s 10-foot target zone?',
        'How well do you take ownership of seam balls with clear vocal calls?'
      ]
    },
    dig: {
      anchors: '1–3 Reaction Only · 4–6 Solid Base Digs · 7–8 Fearless Saves · 9–10 Guardian Deity',
      questions: [
        'Are you stopped, low, and balanced right at the moment the opposing hitter contacts the ball?',
        'How well do you absorb hard-driven spikes upward into the middle of the court?',
        'How reliable are your emergency one-arm, pancake, or sprawl touches?'
      ]
    },
    setting: {
      anchors: '1–3 Emergency Bump · 4–6 High & Playable · 7–8 Tempo & Location · 9–10 Pinpoint Conductor',
      questions: [
        'How consistent is your neutral hand posture and clean release without double-contact calls?',
        'How accurately can you locate high balls, quicks, and back-sets from off the net?',
        'How smartly do you vary tempo or isolate 1-on-1 blockers for your hitters?'
      ]
    },
    spike: {
      anchors: '1–3 Safe Clears · 4–6 Solid Cross/Line · 7–8 Range & Tooling · 9–10 Unstoppable Ace',
      questions: [
        'How consistently do you contact the ball high and in front of your hitting shoulder?',
        'Can you purposefully choose cross-court, sharp line, roll shot, or block-out wipe?',
        'How effectively do you stay behind the ball on imperfect out-of-system sets?'
      ]
    },
    block: {
      anchors: '1–3 Hands Up · 4–6 Soft Touch · 7–8 Disciplined Seal · 9–10 Iron Wall',
      questions: [
        'How well do you time your jump with the hitter rather than biting early on fakes?',
        'Do you press your hands over the net and angle thumbs inward to seal the seam?',
        'When late, how cleanly do you funnel the spike toward your defenders instead of getting tooled?'
      ]
    }
  };

  var LIGHT_PALETTES = [
    {
      key: 'karasuno',
      label: 'Karasuno Light · Orange',
      light: { stroke: '#E56324', fill: 'rgba(229, 99, 36, 0.16)' },
      dark: { stroke: '#FF7E2E', fill: 'rgba(255, 126, 46, 0.22)' }
    },
    {
      key: 'aobajohsai',
      label: 'Aoba Johsai Light · Mint',
      light: { stroke: '#138A7E', fill: 'rgba(19, 138, 126, 0.16)' },
      dark: { stroke: '#2CE6CF', fill: 'rgba(44, 230, 207, 0.19)' }
    },
    {
      key: 'nekoma',
      label: 'Nekoma Light · Crimson',
      light: { stroke: '#D93248', fill: 'rgba(217, 50, 72, 0.16)' },
      dark: { stroke: '#FF4F66', fill: 'rgba(255, 79, 102, 0.20)' }
    },
    {
      key: 'fukurodani',
      label: 'Fukurodani Light · Gold',
      light: { stroke: '#C98A00', fill: 'rgba(201, 138, 0, 0.16)' },
      dark: { stroke: '#FBBF24', fill: 'rgba(251, 191, 36, 0.20)' }
    },
    {
      key: 'shiratorizawa',
      label: 'Shiratorizawa Light · Plum',
      light: { stroke: '#7E3AF2', fill: 'rgba(126, 58, 242, 0.15)' },
      dark: { stroke: '#C084FC', fill: 'rgba(192, 132, 252, 0.20)' }
    },
    {
      key: 'inarizaki',
      label: 'Inarizaki Light · Fox Red',
      light: { stroke: '#BE2847', fill: 'rgba(190, 40, 71, 0.15)' },
      dark: { stroke: '#FB7185', fill: 'rgba(251, 113, 133, 0.20)' }
    },
    {
      key: 'datetech',
      label: 'Date Tech Light · Iron Teal',
      light: { stroke: '#1B8280', fill: 'rgba(27, 130, 128, 0.15)' },
      dark: { stroke: '#2DD4BF', fill: 'rgba(45, 212, 191, 0.20)' }
    },
    {
      key: 'neutral',
      label: 'Classic White',
      light: { stroke: '#E56324', fill: 'rgba(229, 99, 36, 0.16)' },
      dark: { stroke: '#FF7E2E', fill: 'rgba(255, 126, 46, 0.22)' }
    }
  ];

  // Real league teams (strictly separate from Haikyuu schools)
  var TEAMS = {
    alpha: {
      id: 'team-alpha',
      key: 'alpha',
      name: 'Court Alpha',
      label: 'Court Alpha',
      light: { stroke: '#E56324', fill: 'rgba(229, 99, 36, 0.16)' },
      dark: { stroke: '#FF7E2E', fill: 'rgba(255, 126, 46, 0.22)' }
    },
    bravo: {
      id: 'team-bravo',
      key: 'bravo',
      name: 'Court Bravo',
      label: 'Court Bravo',
      light: { stroke: '#2563EB', fill: 'rgba(37, 99, 235, 0.15)' },
      dark: { stroke: '#60A5FA', fill: 'rgba(96, 165, 250, 0.20)' }
    },
    charlie: {
      id: 'team-charlie',
      key: 'charlie',
      name: 'Court Charlie',
      label: 'Court Charlie',
      light: { stroke: '#0D9488', fill: 'rgba(13, 148, 136, 0.15)' },
      dark: { stroke: '#2DD4BF', fill: 'rgba(45, 212, 191, 0.20)' }
    },
    delta: {
      id: 'team-delta',
      key: 'delta',
      name: 'Court Delta',
      label: 'Court Delta',
      light: { stroke: '#7C3AED', fill: 'rgba(124, 58, 237, 0.15)' },
      dark: { stroke: '#A78BFA', fill: 'rgba(167, 139, 250, 0.20)' }
    }
  };

  var TEAM_LIST = [TEAMS.alpha, TEAMS.bravo, TEAMS.charlie, TEAMS.delta];

  function svgUri(svg) {
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  var AVATAR_PRESETS = [
    {
      id: 'av-crow',
      label: 'Crow Strike',
      url: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#181A22"/><rect x="8" y="8" width="104" height="104" fill="none" stroke="#E56324" stroke-width="4"/><polygon points="24,84 60,26 96,84 74,84 60,56 46,84" fill="#E56324"/><rect x="50" y="88" width="20" height="6" fill="#FFFFFF"/></svg>')
    },
    {
      id: 'av-setter',
      label: 'Setter Tempo',
      url: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#123C38"/><rect x="10" y="10" width="100" height="100" fill="none" stroke="#2CE6CF" stroke-width="3"/><circle cx="60" cy="40" r="16" fill="#FFFFFF"/><polygon points="28,88 52,58 58,88" fill="#2CE6CF"/><polygon points="92,88 68,58 62,88" fill="#2CE6CF"/></svg>')
    },
    {
      id: 'av-block',
      label: 'Iron Block',
      url: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#1B2A38"/><line x1="12" y1="68" x2="108" y2="68" stroke="#FFFFFF" stroke-width="4"/><rect x="26" y="24" width="16" height="64" fill="#38BDF8"/><rect x="52" y="18" width="16" height="70" fill="#2DD4BF"/><rect x="78" y="24" width="16" height="64" fill="#38BDF8"/></svg>')
    },
    {
      id: 'av-ace',
      label: 'Baseline Ace',
      url: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#2B1419"/><rect x="16" y="16" width="88" height="88" fill="none" stroke="#FB7185" stroke-width="3"/><polyline points="20,92 58,34 100,92" fill="none" stroke="#FFFFFF" stroke-width="5"/><rect x="48" y="26" width="24" height="10" fill="#D93248"/></svg>')
    },
    {
      id: 'av-guard',
      label: 'Floor Guard',
      url: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#172554"/><polygon points="60,18 96,34 86,86 60,104 34,86 24,34" fill="#2563EB" stroke="#93C5FD" stroke-width="3"/><polygon points="60,34 78,44 72,76 60,88 48,76 42,44" fill="#FFFFFF"/></svg>')
    },
    {
      id: 'av-delta',
      label: 'Delta Crest',
      url: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#271745"/><polygon points="60,20 98,92 22,92" fill="none" stroke="#A78BFA" stroke-width="5"/><polygon points="60,44 78,80 42,80" fill="#FBBF24"/></svg>')
    }
  ];

  var BANNER_PRESETS = [
    {
      id: 'bn-hardwood',
      label: 'Hardwood Court',
      url: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 200"><rect width="800" height="200" fill="#C96A2B"/><rect x="0" y="0" width="800" height="44" fill="#181A22"/><rect x="70" y="64" width="660" height="118" fill="#D97E3C" stroke="#FFFFFF" stroke-width="4"/><line x1="290" y1="64" x2="290" y2="182" stroke="#FFFFFF" stroke-width="4"/><line x1="510" y1="64" x2="510" y2="182" stroke="#FFFFFF" stroke-width="4"/><line x1="400" y1="48" x2="400" y2="194" stroke="#181A22" stroke-width="8"/></svg>')
    },
    {
      id: 'bn-net',
      label: 'Net Mesh',
      url: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 200"><rect width="800" height="200" fill="#161922"/><rect x="0" y="42" width="800" height="10" fill="#FFFFFF"/><rect x="0" y="34" width="800" height="8" fill="#E56324"/><g stroke="#363B4D" stroke-width="2"><line x1="0" y1="76" x2="800" y2="76"/><line x1="0" y1="106" x2="800" y2="106"/><line x1="0" y1="136" x2="800" y2="136"/><line x1="0" y1="166" x2="800" y2="166"/><line x1="80" y1="52" x2="80" y2="200"/><line x1="160" y1="52" x2="160" y2="200"/><line x1="240" y1="52" x2="240" y2="200"/><line x1="320" y1="52" x2="320" y2="200"/><line x1="400" y1="52" x2="400" y2="200"/><line x1="480" y1="52" x2="480" y2="200"/><line x1="560" y1="52" x2="560" y2="200"/><line x1="640" y1="52" x2="640" y2="200"/><line x1="720" y1="52" x2="720" y2="200"/></g></svg>')
    },
    {
      id: 'bn-tactical',
      label: 'Mint Rotation',
      url: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 200"><rect width="800" height="200" fill="#0F5C54"/><rect x="44" y="24" width="712" height="152" fill="none" stroke="#AEE8DF" stroke-width="3"/><line x1="400" y1="24" x2="400" y2="176" stroke="#FFFFFF" stroke-width="4"/><line x1="260" y1="24" x2="260" y2="176" stroke="#2CE6CF" stroke-width="2" stroke-dasharray="8 6"/><line x1="540" y1="24" x2="540" y2="176" stroke="#2CE6CF" stroke-width="2" stroke-dasharray="8 6"/><rect x="116" y="72" width="18" height="18" fill="#FFFFFF"/><rect x="330" y="48" width="18" height="18" fill="#2CE6CF"/><rect x="610" y="114" width="18" height="18" fill="#FFFFFF"/></svg>')
    },
    {
      id: 'bn-violet',
      label: 'Violet Night',
      url: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 200"><rect width="800" height="200" fill="#271745"/><polygon points="120,200 240,20 560,20 680,200" fill="#3B2366" stroke="#A78BFA" stroke-width="3"/><line x1="175" y1="110" x2="625" y2="110" stroke="#FBBF24" stroke-width="3"/><rect x="372" y="46" width="56" height="10" fill="#FFFFFF"/></svg>')
    }
  ];

  var BANNER_SWATCHES = ['', '#181A22', '#E56324', '#2563EB', '#0D9488', '#7C3AED', '#D93248', '#C98A00'];

  var REACTION_LABELS = ['Clutch', 'Nice Read', 'In'];

  var LEAGUE_SCHEDULE = [
    '7:00 PM Ct 1 · Court Alpha (2-0) vs Court Bravo (1-1)',
    '7:00 PM Ct 2 · Court Charlie (0-2) vs Court Delta (1-1)',
    '8:15 PM · Winners Match (Ct 1) & Consolation (Ct 2)'
  ];

  var HAIKYUU_ARCHETYPES = [
    {
      id: 'hinata',
      teamKey: 'karasuno',
      name: 'Shoyo Hinata',
      school: 'Karasuno High #10',
      position: 'MB / OPP',
      tagline: 'Explosive decoy speed, fearless mid-air reads, and relentless growth mindset.',
      physical: { power: 7, jumping: 10, stamina: 9, speed: 10, agility: 10, gameSense: 8 },
      technique: { serve: 7, reception: 8, dig: 9, setting: 7, spike: 9, block: 6 }
    },
    {
      id: 'kageyama',
      teamKey: 'karasuno',
      name: 'Tobio Kageyama',
      school: 'Karasuno High #9',
      position: 'S',
      tagline: 'Razor-sharp tempo setter with lethal jump serves and all-around court precision.',
      physical: { power: 8, jumping: 8, stamina: 9, speed: 8, agility: 8, gameSense: 10 },
      technique: { serve: 10, reception: 7, dig: 8, setting: 10, spike: 8, block: 9 }
    },
    {
      id: 'nishinoya',
      teamKey: 'karasuno',
      name: 'Yu Nishinoya',
      school: 'Karasuno High #4',
      position: 'L',
      tagline: 'Guardian Deity who turns impossible digs into instant transition offense.',
      physical: { power: 4, jumping: 6, stamina: 9, speed: 10, agility: 10, gameSense: 9 },
      technique: { serve: 6, reception: 10, dig: 10, setting: 8, spike: 4, block: 3 }
    },
    {
      id: 'tsukishima',
      teamKey: 'karasuno',
      name: 'Kei Tsukishima',
      school: 'Karasuno High #11',
      position: 'MB',
      tagline: 'Composed read-blocker who wins points through timing, angles, and patience.',
      physical: { power: 6, jumping: 8, stamina: 7, speed: 6, agility: 7, gameSense: 10 },
      technique: { serve: 7, reception: 5, dig: 7, setting: 6, spike: 8, block: 10 }
    },
    {
      id: 'daichi',
      teamKey: 'karasuno',
      name: 'Daichi Sawamura',
      school: 'Karasuno High #1',
      position: 'OPP',
      tagline: 'Iron foundation of receive and steady leadership that keeps every rally alive.',
      physical: { power: 7, jumping: 7, stamina: 9, speed: 8, agility: 8, gameSense: 9 },
      technique: { serve: 7, reception: 10, dig: 9, setting: 7, spike: 7, block: 7 }
    },
    {
      id: 'asahi',
      teamKey: 'karasuno',
      name: 'Asahi Azumane',
      school: 'Karasuno High #3',
      position: 'OH',
      tagline: 'Heavy-hitting ace who punches through double blocks and fires devastating jump serves.',
      physical: { power: 10, jumping: 8, stamina: 8, speed: 6, agility: 6, gameSense: 7 },
      technique: { serve: 9, reception: 7, dig: 7, setting: 5, spike: 10, block: 8 }
    },
    {
      id: 'kenma',
      teamKey: 'nekoma',
      name: 'Kenma Kozume',
      school: 'Nekoma High #5',
      position: 'S',
      tagline: 'Mastermind strategist who dissects defenses and forces opponents into his traps.',
      physical: { power: 4, jumping: 5, stamina: 6, speed: 6, agility: 8, gameSense: 10 },
      technique: { serve: 7, reception: 8, dig: 8, setting: 10, spike: 5, block: 6 }
    },
    {
      id: 'kuroo',
      teamKey: 'nekoma',
      name: 'Tetsuro Kuroo',
      school: 'Nekoma High #1',
      position: 'MB',
      tagline: 'Two-way middle anchor combining elite read-blocking with sneaky floor defense.',
      physical: { power: 8, jumping: 8, stamina: 8, speed: 7, agility: 8, gameSense: 10 },
      technique: { serve: 8, reception: 8, dig: 8, setting: 6, spike: 8, block: 10 }
    },
    {
      id: 'oikawa',
      teamKey: 'aobajohsai',
      name: 'Toru Oikawa',
      school: 'Aoba Johsai #1',
      position: 'S',
      tagline: 'Charismatic playmaker who unlocks 100% of every hitter and drops thunderous serves.',
      physical: { power: 8, jumping: 8, stamina: 9, speed: 8, agility: 8, gameSense: 10 },
      technique: { serve: 10, reception: 7, dig: 8, setting: 10, spike: 8, block: 8 }
    },
    {
      id: 'bokuto',
      teamKey: 'karasuno',
      name: 'Kotaro Bokuto',
      school: 'Fukurodani #4',
      position: 'OH',
      tagline: 'Electric cut-shot specialist with unstoppable momentum and contagious court hype.',
      physical: { power: 10, jumping: 9, stamina: 9, speed: 8, agility: 8, gameSense: 8 },
      technique: { serve: 9, reception: 8, dig: 8, setting: 6, spike: 10, block: 8 }
    }
  ];

  var INITIAL_PLAYERS = [
    {
      id: 'p-ren',
      name: 'Ren Takahashi',
      jersey: 10,
      position: 'OH',
      height: "5'10\"",
      reach: '10\'3"',
      currentGoal: 'Stay patient on out-of-system pipe sets and sharpen float serve zone-1 accuracy.',
      avatarInitials: 'RT',
      selfStats: {
        physical: { power: 7, jumping: 8, stamina: 8, speed: 8, agility: 7, gameSense: 7 },
        technique: { serve: 6, reception: 7, dig: 7, setting: 5, spike: 8, block: 6 }
      },
      rubricAnswers: {},
      peerRatings: [
        {
          raterName: 'Maya Chen',
          physical: { power: 7, jumping: 9, stamina: 8, speed: 9, agility: 8, gameSense: 8 },
          technique: { serve: 5, reception: 6, dig: 8, setting: 6, spike: 8, block: 5 },
          shoutouts: ['Court Energy & Hype', 'Fastest Learner']
        },
        {
          raterName: 'Devon Brooks',
          physical: { power: 8, jumping: 9, stamina: 9, speed: 8, agility: 8, gameSense: 7 },
          technique: { serve: 6, reception: 6, dig: 8, setting: 5, spike: 9, block: 6 },
          shoutouts: ['Clutch Under Pressure', 'Always Covers Hitters']
        },
        {
          raterName: 'Sora Patel',
          physical: { power: 7, jumping: 8, stamina: 8, speed: 9, agility: 8, gameSense: 8 },
          technique: { serve: 5, reception: 7, dig: 8, setting: 6, spike: 8, block: 5 },
          shoutouts: ['Smart Shot Placement', 'Court Energy & Hype']
        },
        {
          raterName: 'Elena Alvarez',
          physical: { power: 7, jumping: 9, stamina: 8, speed: 8, agility: 7, gameSense: 8 },
          technique: { serve: 5, reception: 6, dig: 7, setting: 5, spike: 8, block: 6 },
          shoutouts: ['Fastest Learner']
        }
      ],
      highlights: [
        {
          id: 'h-ren-1',
          title: 'Set 3 Cross-Court Tool off Double Block',
          skill: 'spike',
          platform: 'TikTok',
          url: 'https://www.tiktok.com/search?q=volleyball%20tooling%20the%20block%20highlight',
          summary: 'High contact wipe off outside blocker hands at 22–21 in Tuesday Open Gym.',
          duration: '0:18'
        },
        {
          id: 'h-ren-2',
          title: 'Diving Seam Save to Quick Transition',
          skill: 'dig',
          platform: 'Instagram',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20defensive%20dig%20highlight',
          summary: 'Read the sharp angle tip, sprawled cleanly, and bounced right back to hit.',
          duration: '0:24'
        }
      ]
    },
    {
      id: 'p-maya',
      name: 'Maya Chen',
      jersey: 9,
      position: 'S',
      height: "5'7\"",
      reach: '9\'6"',
      currentGoal: 'Disguise back-sets longer to freeze the opposing middle blocker.',
      avatarInitials: 'MC',
      selfStats: {
        physical: { power: 5, jumping: 6, stamina: 8, speed: 8, agility: 9, gameSense: 9 },
        technique: { serve: 8, reception: 6, dig: 8, setting: 9, spike: 5, block: 6 }
      },
      rubricAnswers: {},
      peerRatings: [
        {
          raterName: 'Ren Takahashi',
          physical: { power: 6, jumping: 7, stamina: 9, speed: 8, agility: 9, gameSense: 10 },
          technique: { serve: 8, reception: 6, dig: 8, setting: 9, spike: 6, block: 6 },
          shoutouts: ['Calm Out-of-System Anchor', 'Clutch Under Pressure']
        },
        {
          raterName: 'Tariq Vance',
          physical: { power: 5, jumping: 6, stamina: 9, speed: 9, agility: 9, gameSense: 9 },
          technique: { serve: 9, reception: 6, dig: 8, setting: 10, spike: 5, block: 6 },
          shoutouts: ['Consistent Float Serve', 'Great Seam Communication']
        },
        {
          raterName: 'Lucas Meyer',
          physical: { power: 6, jumping: 6, stamina: 8, speed: 8, agility: 9, gameSense: 9 },
          technique: { serve: 8, reception: 7, dig: 8, setting: 9, spike: 5, block: 7 },
          shoutouts: ['Calm Out-of-System Anchor']
        }
      ],
      highlights: [
        {
          id: 'h-maya-1',
          title: 'One-Hand Jump Set Back to Opposite',
          skill: 'setting',
          platform: 'Instagram',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20setter%20back%20set',
          summary: 'Turned a tight overpass into a clean 1-on-1 back-row attack.',
          duration: '0:15'
        },
        {
          id: 'h-maya-2',
          title: '3-Point Float Serve Run in Finals',
          skill: 'serve',
          platform: 'YouTube',
          url: 'https://www.youtube.com/results?search_query=volleyball+float+serve+run+highlights',
          summary: 'Deep seam floats forcing out-of-system passes on three straight serves.',
          duration: '0:42'
        }
      ]
    },
    {
      id: 'p-sora',
      name: 'Sora Patel',
      jersey: 4,
      position: 'L',
      height: "5'6\"",
      reach: '9\'2"',
      currentGoal: 'Call seams half a beat earlier and keep platform quiet on fast topspin serves.',
      avatarInitials: 'SP',
      selfStats: {
        physical: { power: 4, jumping: 5, stamina: 9, speed: 9, agility: 9, gameSense: 8 },
        technique: { serve: 6, reception: 9, dig: 9, setting: 7, spike: 3, block: 2 }
      },
      rubricAnswers: {},
      peerRatings: [
        {
          raterName: 'Ren Takahashi',
          physical: { power: 4, jumping: 6, stamina: 9, speed: 10, agility: 10, gameSense: 9 },
          technique: { serve: 6, reception: 9, dig: 10, setting: 8, spike: 3, block: 2 },
          shoutouts: ['Fearless Floor Defense', 'Great Seam Communication']
        },
        {
          raterName: 'Maya Chen',
          physical: { power: 4, jumping: 5, stamina: 9, speed: 9, agility: 9, gameSense: 9 },
          technique: { serve: 6, reception: 10, dig: 9, setting: 8, spike: 4, block: 2 },
          shoutouts: ['Calm Out-of-System Anchor', 'Fearless Floor Defense']
        },
        {
          raterName: 'Elena Alvarez',
          physical: { power: 5, jumping: 5, stamina: 9, speed: 9, agility: 10, gameSense: 9 },
          technique: { serve: 6, reception: 9, dig: 10, setting: 7, spike: 3, block: 2 },
          shoutouts: ['Court Energy & Hype']
        }
      ],
      highlights: [
        {
          id: 'h-sora-1',
          title: 'Pancake Save + Bump Set from Court Corner',
          skill: 'dig',
          platform: 'TikTok',
          url: 'https://www.tiktok.com/search?q=volleyball%20libero%20pancake%20save',
          summary: 'Kept a tipped ball off the hardwood by inches and put up a high playable 2-ball.',
          duration: '0:21'
        },
        {
          id: 'h-sora-2',
          title: 'Perfect 3-Option Serve Receive Streak',
          skill: 'reception',
          platform: 'YouTube',
          url: 'https://www.youtube.com/results?search_query=libero+serve+receive+dimes',
          summary: 'Five consecutive passes right on the setter’s forehead against jump-topspin.',
          duration: '0:36'
        }
      ]
    },
    {
      id: 'p-tariq',
      name: 'Tariq Vance',
      jersey: 11,
      position: 'MB',
      height: "6'3\"",
      reach: '10\'9"',
      currentGoal: 'Close the pin seam faster against fast-tempo outside sets.',
      avatarInitials: 'TV',
      selfStats: {
        physical: { power: 8, jumping: 9, stamina: 7, speed: 7, agility: 7, gameSense: 8 },
        technique: { serve: 7, reception: 4, dig: 5, setting: 5, spike: 8, block: 9 }
      },
      rubricAnswers: {},
      peerRatings: [
        {
          raterName: 'Maya Chen',
          physical: { power: 8, jumping: 9, stamina: 7, speed: 7, agility: 7, gameSense: 9 },
          technique: { serve: 7, reception: 4, dig: 6, setting: 5, spike: 8, block: 10 },
          shoutouts: ['Net Presence', 'Clutch Under Pressure']
        },
        {
          raterName: 'Devon Brooks',
          physical: { power: 9, jumping: 9, stamina: 8, speed: 7, agility: 7, gameSense: 8 },
          technique: { serve: 7, reception: 4, dig: 5, setting: 4, spike: 9, block: 9 },
          shoutouts: ['Net Presence']
        },
        {
          raterName: 'Jules Park',
          physical: { power: 8, jumping: 8, stamina: 7, speed: 8, agility: 7, gameSense: 8 },
          technique: { serve: 7, reception: 5, dig: 6, setting: 5, spike: 8, block: 9 },
          shoutouts: ['Always Covers Hitters', 'Net Presence']
        }
      ],
      highlights: [
        {
          id: 'h-tariq-1',
          title: 'Solo Roof Block Reading Setter Back-Quick',
          skill: 'block',
          platform: 'Instagram',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20middle%20blocker%20roof',
          summary: 'Held middle, read the shoulder dip, and sealed straight down on the 31.',
          duration: '0:14'
        }
      ]
    },
    {
      id: 'p-devon',
      name: 'Devon Brooks',
      jersey: 3,
      position: 'OPP',
      height: "6'1\"",
      reach: '10\'6"',
      currentGoal: 'Add a controlled off-speed roll shot when the double block seals the line.',
      avatarInitials: 'DB',
      selfStats: {
        physical: { power: 9, jumping: 8, stamina: 7, speed: 7, agility: 6, gameSense: 7 },
        technique: { serve: 8, reception: 5, dig: 6, setting: 6, spike: 9, block: 8 }
      },
      rubricAnswers: {},
      peerRatings: [
        {
          raterName: 'Maya Chen',
          physical: { power: 10, jumping: 8, stamina: 7, speed: 7, agility: 6, gameSense: 7 },
          technique: { serve: 9, reception: 5, dig: 6, setting: 6, spike: 9, block: 8 },
          shoutouts: ['Clutch Under Pressure', 'Net Presence']
        },
        {
          raterName: 'Ren Takahashi',
          physical: { power: 9, jumping: 9, stamina: 7, speed: 7, agility: 7, gameSense: 7 },
          technique: { serve: 8, reception: 6, dig: 6, setting: 6, spike: 9, block: 8 },
          shoutouts: ['Court Energy & Hype']
        },
        {
          raterName: 'Tariq Vance',
          physical: { power: 9, jumping: 8, stamina: 8, speed: 7, agility: 6, gameSense: 8 },
          technique: { serve: 8, reception: 5, dig: 7, setting: 5, spike: 9, block: 8 },
          shoutouts: ['Clutch Under Pressure']
        }
      ],
      highlights: [
        {
          id: 'h-devon-1',
          title: 'D-Ball Back-Row Cannon Down the Seam',
          skill: 'spike',
          platform: 'YouTube',
          url: 'https://www.youtube.com/results?search_query=volleyball+opposite+back+row+attack',
          summary: 'Clean 3-step approach from behind the 10ft line splitting both blockers.',
          duration: '0:19'
        },
        {
          id: 'h-devon-2',
          title: 'Topspin Jump Serve Ace on Set Point',
          skill: 'serve',
          platform: 'TikTok',
          url: 'https://www.tiktok.com/search?q=volleyball%20jump%20topspin%20serve',
          summary: 'Heavy dive straight onto the deep zone-5 baseline.',
          duration: '0:12'
        }
      ]
    },
    {
      id: 'p-elena',
      name: 'Elena Alvarez',
      jersey: 1,
      position: 'OH',
      height: "5'9\"",
      reach: '9\'10"',
      currentGoal: 'Increase jump height out of transition and stay aggressive against tall pins.',
      avatarInitials: 'EA',
      selfStats: {
        physical: { power: 6, jumping: 6, stamina: 9, speed: 8, agility: 8, gameSense: 9 },
        technique: { serve: 7, reception: 9, dig: 8, setting: 7, spike: 7, block: 6 }
      },
      rubricAnswers: {},
      peerRatings: [
        {
          raterName: 'Sora Patel',
          physical: { power: 7, jumping: 7, stamina: 9, speed: 8, agility: 8, gameSense: 9 },
          technique: { serve: 8, reception: 9, dig: 9, setting: 7, spike: 8, block: 6 },
          shoutouts: ['Great Seam Communication', 'Calm Out-of-System Anchor']
        },
        {
          raterName: 'Ren Takahashi',
          physical: { power: 6, jumping: 6, stamina: 9, speed: 8, agility: 9, gameSense: 10 },
          technique: { serve: 7, reception: 10, dig: 9, setting: 8, spike: 7, block: 6 },
          shoutouts: ['Smart Shot Placement', 'Always Covers Hitters']
        },
        {
          raterName: 'Maya Chen',
          physical: { power: 7, jumping: 7, stamina: 9, speed: 8, agility: 8, gameSense: 9 },
          technique: { serve: 8, reception: 9, dig: 8, setting: 7, spike: 8, block: 7 },
          shoutouts: ['Consistent Float Serve']
        }
      ],
      highlights: [
        {
          id: 'h-elena-1',
          title: 'Deep Corner Roll Shot Over Tight Double Block',
          skill: 'spike',
          platform: 'Instagram',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20smart%20roll%20shot',
          summary: 'Spotted the setter stuck at the net and dropped a rainbow tip into empty zone 1.',
          duration: '0:16'
        }
      ]
    },
    {
      id: 'p-lucas',
      name: 'Lucas Meyer',
      jersey: 7,
      position: 'S',
      height: "6'0\"",
      reach: '10\'1"',
      currentGoal: 'Speed up defensive pursuit on shanked first balls.',
      avatarInitials: 'LM',
      selfStats: {
        physical: { power: 7, jumping: 7, stamina: 7, speed: 6, agility: 7, gameSense: 8 },
        technique: { serve: 8, reception: 6, dig: 6, setting: 8, spike: 7, block: 8 }
      },
      rubricAnswers: {},
      peerRatings: [
        {
          raterName: 'Maya Chen',
          physical: { power: 7, jumping: 8, stamina: 7, speed: 6, agility: 7, gameSense: 9 },
          technique: { serve: 8, reception: 6, dig: 7, setting: 8, spike: 7, block: 8 },
          shoutouts: ['Net Presence', 'Smart Shot Placement']
        },
        {
          raterName: 'Devon Brooks',
          physical: { power: 7, jumping: 8, stamina: 8, speed: 6, agility: 7, gameSense: 8 },
          technique: { serve: 9, reception: 5, dig: 6, setting: 8, spike: 7, block: 8 },
          shoutouts: ['Consistent Float Serve']
        },
        {
          raterName: 'Tariq Vance',
          physical: { power: 7, jumping: 7, stamina: 7, speed: 6, agility: 7, gameSense: 9 },
          technique: { serve: 8, reception: 6, dig: 6, setting: 9, spike: 7, block: 8 },
          shoutouts: ['Net Presence']
        }
      ],
      highlights: [
        {
          id: 'h-lucas-1',
          title: 'Left-Hand Setter Dump on 2nd Touch',
          skill: 'setting',
          platform: 'TikTok',
          url: 'https://www.tiktok.com/search?q=volleyball%20setter%20dump%20left%20hand',
          summary: 'Baited the middle blocker with eyes on the outside, then tucked it deep.',
          duration: '0:11'
        }
      ]
    },
    {
      id: 'p-jules',
      name: 'Jules Park',
      jersey: 12,
      position: 'MB',
      height: "6'1\"",
      reach: '10\'4"',
      currentGoal: 'Build faster lateral shuffle footwork and stronger serve-receive awareness when stuck in back row.',
      avatarInitials: 'JP',
      avatarUrl: '',
      bannerUrl: BANNER_PRESETS[3].url,
      bannerColor: '',
      selfStats: {
        physical: { power: 6, jumping: 7, stamina: 8, speed: 7, agility: 6, gameSense: 7 },
        technique: { serve: 6, reception: 5, dig: 6, setting: 5, spike: 7, block: 7 }
      },
      rubricAnswers: {},
      peerRatings: [
        {
          raterName: 'Tariq Vance',
          physical: { power: 7, jumping: 8, stamina: 8, speed: 8, agility: 7, gameSense: 8 },
          technique: { serve: 7, reception: 5, dig: 6, setting: 5, spike: 8, block: 8 },
          shoutouts: ['Fastest Learner', 'Always Covers Hitters']
        },
        {
          raterName: 'Elena Alvarez',
          physical: { power: 7, jumping: 8, stamina: 9, speed: 7, agility: 7, gameSense: 7 },
          technique: { serve: 6, reception: 5, dig: 7, setting: 5, spike: 7, block: 8 },
          shoutouts: ['Court Energy & Hype', 'Fastest Learner']
        },
        {
          raterName: 'Sora Patel',
          physical: { power: 6, jumping: 8, stamina: 8, speed: 8, agility: 7, gameSense: 8 },
          technique: { serve: 7, reception: 5, dig: 6, setting: 6, spike: 8, block: 8 },
          shoutouts: ['Fastest Learner', 'Net Presence']
        }
      ],
      highlights: [
        {
          id: 'h-jules-1',
          title: 'First-Tempo Quick Hit Transition',
          skill: 'spike',
          platform: 'YouTube',
          url: 'https://www.youtube.com/results?search_query=volleyball+middle+blocker+quick+attack',
          summary: 'Beat the split block off a low pass with fast 3-step transition.',
          duration: '0:17'
        }
      ]
    }
  ];

  function mkLeaguePlayer(cfg) {
    var phys = {
      power: cfg.p[0], jumping: cfg.p[1], stamina: cfg.p[2],
      speed: cfg.p[3], agility: cfg.p[4], gameSense: cfg.p[5]
    };
    var tech = {
      serve: cfg.t[0], reception: cfg.t[1], dig: cfg.t[2],
      setting: cfg.t[3], spike: cfg.t[4], block: cfg.t[5]
    };
    function bump(obj, d1, d2) {
      var out = {};
      var keys = Object.keys(obj);
      keys.forEach(function (k, idx) {
        var delta = idx % 2 === 0 ? d1 : d2;
        out[k] = Math.max(2, Math.min(10, obj[k] + delta));
      });
      return out;
    }
    return {
      id: cfg.id,
      name: cfg.name,
      jersey: cfg.jersey,
      position: cfg.position,
      height: cfg.height,
      reach: cfg.reach,
      currentGoal: cfg.goal,
      avatarInitials: cfg.name.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2),
      avatarUrl: cfg.avatarUrl || '',
      bannerUrl: cfg.bannerUrl || '',
      bannerColor: cfg.bannerColor || '',
      selfStats: { physical: phys, technique: tech },
      rubricAnswers: {},
      peerRatings: [
        {
          raterName: cfg.raters[0] || 'Ren Takahashi',
          physical: bump(phys, 1, 0),
          technique: bump(tech, 0, 1),
          shoutouts: cfg.shoutouts.slice(0, 2)
        },
        {
          raterName: cfg.raters[1] || 'Maya Chen',
          physical: bump(phys, 0, 1),
          technique: bump(tech, 1, 0),
          shoutouts: [cfg.shoutouts[0] || 'Court Energy & Hype']
        }
      ],
      highlights: [
        {
          id: 'h-' + cfg.id + '-1',
          title: cfg.clipTitle,
          skill: cfg.clipSkill,
          platform: cfg.clipPlatform || 'TikTok',
          url: cfg.clipPlatform === 'Instagram'
            ? 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20highlight'
            : cfg.clipPlatform === 'YouTube'
            ? 'https://www.youtube.com/results?search_query=volleyball+league+highlight'
            : 'https://www.tiktok.com/search?q=volleyball%20highlight',
          summary: cfg.clipSummary,
          duration: cfg.clipDur || '0:18'
        }
      ]
    };
  }

  var EXTRA_TEST_PLAYERS = [
    // Court Alpha additions (completing 6: Ren, Elena, Sora, Noah, Marcus, Hana)
    mkLeaguePlayer({
      id: 'p-noah', name: 'Noah Kim', jersey: 2, position: 'S', height: "5'11\"", reach: '9\'11"',
      goal: 'Keep jump-set tempo steady on 2nd balls off deep serve-receive.',
      p: [6, 7, 8, 8, 8, 9], t: [8, 6, 7, 8, 6, 7],
      raters: ['Ren Takahashi', 'Sora Patel'], shoutouts: ['Calm Out-of-System Anchor', 'Great Seam Communication'],
      clipTitle: 'Tight-Net Reverse Quick Set to #8', clipSkill: 'setting', clipPlatform: 'Instagram',
      clipSummary: 'Baited the opposing middle on an off-pass and dished a one-hand back-1.',
      bannerUrl: BANNER_PRESETS[0].url
    }),
    mkLeaguePlayer({
      id: 'p-marcus', name: 'Marcus Holloway', jersey: 8, position: 'MB', height: "6'4\"", reach: '10\'11"',
      goal: 'Stay loaded on read-block footwork before committing to pins.',
      p: [9, 9, 7, 7, 6, 7], t: [7, 4, 5, 5, 8, 9],
      raters: ['Noah Kim', 'Elena Alvarez'], shoutouts: ['Net Presence', 'Always Covers Hitters'],
      clipTitle: '31 Slide Read Block & Quick Transition Bounce', clipSkill: 'block', clipPlatform: 'TikTok',
      clipSummary: 'Pressed square over the net to shut down a first-tempo middle.',
      bannerColor: '#181A22'
    }),
    mkLeaguePlayer({
      id: 'p-hana', name: 'Hana Mori', jersey: 15, position: 'OPP', height: "5'11\"", reach: '10\'2"',
      goal: 'Tool the outside blocker hands cleanly when tight to the antenna.',
      p: [8, 8, 8, 7, 7, 8], t: [8, 6, 7, 6, 8, 8],
      raters: ['Ren Takahashi', 'Marcus Holloway'], shoutouts: ['Clutch Under Pressure', 'Smart Shot Placement'],
      clipTitle: 'Right-Side Line Shot Past Double Block', clipSkill: 'spike', clipPlatform: 'YouTube',
      clipSummary: 'High arm swing down the right sideline at 21-20.',
      bannerUrl: ''
    }),
    // Court Bravo additions (completing 6: Maya, Devon, Koji, Claire, Caleb, Mina)
    mkLeaguePlayer({
      id: 'p-koji', name: 'Koji Watanabe', jersey: 5, position: 'OH', height: "6'0\"", reach: '10\'4"',
      goal: 'Keep serve-receive platform quiet against short floats.',
      p: [7, 8, 8, 8, 8, 8], t: [7, 8, 8, 6, 8, 7],
      raters: ['Maya Chen', 'Devon Brooks'], shoutouts: ['Fastest Learner', 'Smart Shot Placement'],
      clipTitle: 'Pipe Attack Transition off Free Ball', clipSkill: 'spike', clipPlatform: 'TikTok',
      clipSummary: 'Explosive step-in from back middle off Maya’s tempo bump.',
      bannerUrl: BANNER_PRESETS[1].url
    }),
    mkLeaguePlayer({
      id: 'p-claire', name: 'Claire Bennett', jersey: 14, position: 'OH', height: "5'10\"", reach: '10\'0"',
      goal: 'Drive topspin float serves deep into zone 5 corners.',
      p: [7, 7, 9, 8, 7, 8], t: [8, 8, 8, 6, 7, 6],
      raters: ['Maya Chen', 'Koji Watanabe'], shoutouts: ['Consistent Float Serve', 'Always Covers Hitters'],
      clipTitle: 'Seam Serve-Receive Dime + Cut Shot', clipSkill: 'reception', clipPlatform: 'Instagram',
      clipSummary: 'Picked up a sharp float in zone 6 and terminated off the high hands.',
      bannerColor: '#2563EB'
    }),
    mkLeaguePlayer({
      id: 'p-caleb', name: 'Caleb Okafor', jersey: 16, position: 'MB', height: "6'5\"", reach: '11\'0"',
      goal: 'Sprint off the net faster on defense-to-offense transitions.',
      p: [9, 9, 7, 7, 6, 7], t: [6, 4, 5, 4, 9, 9],
      raters: ['Maya Chen', 'Devon Brooks'], shoutouts: ['Net Presence', 'Court Energy & Hype'],
      clipTitle: 'Double-Block Roof at Match Point', clipSkill: 'block', clipPlatform: 'YouTube',
      clipSummary: 'Closed the pin seam with Devon on a high outside swing.',
      bannerUrl: ''
    }),
    mkLeaguePlayer({
      id: 'p-mina', name: 'Mina Seo', jersey: 6, position: 'L', height: "5'5\"", reach: '9\'0"',
      goal: 'Keep bump-set tempo high and playable off shanked digs.',
      p: [4, 5, 9, 9, 9, 9], t: [6, 9, 9, 8, 3, 2],
      raters: ['Maya Chen', 'Claire Bennett'], shoutouts: ['Fearless Floor Defense', 'Calm Out-of-System Anchor'],
      clipTitle: 'One-Arm Dig Save to Cross-Court Kill', clipSkill: 'dig', clipPlatform: 'TikTok',
      clipSummary: 'Sprawled to dig a sharp cross and bounced straight up to cover.',
      bannerUrl: ''
    }),
    // Court Charlie additions (completing 6: Tariq, Lucas, Nadia, Owen, Victor, Priya)
    mkLeaguePlayer({
      id: 'p-nadia', name: 'Nadia Haddad', jersey: 2, position: 'OH', height: "5'11\"", reach: '10\'2"',
      goal: 'Mix line wipes with deep corner rolls when the middle closes.',
      p: [8, 8, 8, 8, 7, 8], t: [7, 8, 7, 6, 8, 7],
      raters: ['Tariq Vance', 'Lucas Meyer'], shoutouts: ['Clutch Under Pressure', 'Smart Shot Placement'],
      clipTitle: 'High-Hands Wipe off Twin Block', clipSkill: 'spike', clipPlatform: 'Instagram',
      clipSummary: 'Used the outside blocker’s pinky for the point out of bounds.',
      bannerUrl: BANNER_PRESETS[2].url
    }),
    mkLeaguePlayer({
      id: 'p-owen', name: 'Owen Gallagher', jersey: 13, position: 'OH', height: "6'0\"", reach: '10\'3"',
      goal: 'Stay low through serve-receive seams on jump-floats.',
      p: [7, 8, 8, 7, 7, 7], t: [8, 7, 7, 5, 8, 7],
      raters: ['Tariq Vance', 'Nadia Haddad'], shoutouts: ['Court Energy & Hype', 'Consistent Float Serve'],
      clipTitle: 'Zone-1 Ace Run to Force Timeout', clipSkill: 'serve', clipPlatform: 'TikTok',
      clipSummary: 'Two straight deep line floats clipped the tape and dropped cleanly.',
      bannerColor: '#0D9488'
    }),
    mkLeaguePlayer({
      id: 'p-victor', name: 'Victor Reyes', jersey: 18, position: 'OPP', height: "6'2\"", reach: '10\'7"',
      goal: 'Release higher on D-ball approaches from back row.',
      p: [9, 8, 7, 7, 6, 7], t: [8, 5, 6, 6, 9, 8],
      raters: ['Lucas Meyer', 'Tariq Vance'], shoutouts: ['Net Presence', 'Clutch Under Pressure'],
      clipTitle: 'Left-Handed Opposite Bounce off Block', clipSkill: 'spike', clipPlatform: 'YouTube',
      clipSummary: 'Heavy right-side swing off Lucas’s quick back-set.',
      bannerUrl: ''
    }),
    mkLeaguePlayer({
      id: 'p-priya', name: 'Priya Nair', jersey: 5, position: 'L', height: "5'6\"", reach: '9\'1"',
      goal: 'Own deep seam communication with both outside hitters.',
      p: [4, 5, 9, 9, 9, 9], t: [6, 9, 9, 7, 3, 2],
      raters: ['Nadia Haddad', 'Tariq Vance'], shoutouts: ['Great Seam Communication', 'Fearless Floor Defense'],
      clipTitle: 'Back-Row Coverage + Forearm Set', clipSkill: 'dig', clipPlatform: 'Instagram',
      clipSummary: 'Read the blocker’s tip, slid underneath, and popped an in-system 2-ball.',
      bannerUrl: ''
    }),
    // Court Delta additions (completing 6: Jules, Kenji, Zoe, Mateo, Aisha, Leo)
    mkLeaguePlayer({
      id: 'p-kenji', name: 'Kenji Sato', jersey: 1, position: 'S', height: "5'10\"", reach: '9\'10"',
      goal: 'Freeze opposing blockers with faster release on reverse 31s.',
      p: [6, 7, 8, 8, 9, 9], t: [8, 6, 7, 9, 6, 7],
      raters: ['Jules Park', 'Zoe Lindqvist'], shoutouts: ['Calm Out-of-System Anchor', 'Smart Shot Placement'],
      clipTitle: 'Back-Row Jump Set to Right Pin', clipSkill: 'setting', clipPlatform: 'TikTok',
      clipSummary: 'Ran the middle decoy and pushed wide to Aisha for a clean 1-on-1.',
      avatarUrl: AVATAR_PRESETS[5].url
    }),
    mkLeaguePlayer({
      id: 'p-zoe', name: 'Zoe Lindqvist', jersey: 8, position: 'OH', height: "6'0\"", reach: '10\'4"',
      goal: 'Keep wrist snap fast on sharp cross-court cut shots.',
      p: [8, 8, 8, 8, 7, 8], t: [8, 8, 8, 6, 8, 7],
      raters: ['Kenji Sato', 'Jules Park'], shoutouts: ['Clutch Under Pressure', 'Always Covers Hitters'],
      clipTitle: 'Cut Shot Past Middle Seam', clipSkill: 'spike', clipPlatform: 'Instagram',
      clipSummary: 'High contact point turning inside the block toward the 10-foot line.',
      bannerColor: '#7C3AED'
    }),
    mkLeaguePlayer({
      id: 'p-mateo', name: 'Mateo Silva', jersey: 17, position: 'OH', height: "5'11\"", reach: '10\'2"',
      goal: 'Turn emergency digs upward into target zone for Kenji.',
      p: [7, 8, 8, 8, 8, 7], t: [7, 8, 8, 6, 7, 6],
      raters: ['Kenji Sato', 'Zoe Lindqvist'], shoutouts: ['Fastest Learner', 'Great Seam Communication'],
      clipTitle: 'Serve-Receive Streak in Set 2 Comeback', clipSkill: 'reception', clipPlatform: 'YouTube',
      clipSummary: 'Passed four straight jump-serves cleanly inside the 10ft line.',
      bannerUrl: ''
    }),
    mkLeaguePlayer({
      id: 'p-aisha', name: 'Aisha Mensah', jersey: 9, position: 'OPP', height: "6'2\"", reach: '10\'8"',
      goal: 'Seal right-side seams earlier against quick outside shoots.',
      p: [9, 9, 8, 7, 7, 8], t: [8, 5, 6, 6, 9, 8],
      raters: ['Jules Park', 'Kenji Sato'], shoutouts: ['Net Presence', 'Court Energy & Hype'],
      clipTitle: 'Overpass Roof + Transition Kill', clipSkill: 'block', clipPlatform: 'TikTok',
      clipSummary: 'Pressed tight over the tape to stuff a tight overpass.',
      bannerUrl: ''
    }),
    mkLeaguePlayer({
      id: 'p-leo', name: 'Leo Cho', jersey: 3, position: 'L', height: "5'7\"", reach: '9\'3"',
      goal: 'Track opposing opposite shoulder angle earlier from zone 5.',
      p: [4, 5, 9, 9, 9, 8], t: [6, 9, 9, 7, 3, 2],
      raters: ['Jules Park', 'Zoe Lindqvist'], shoutouts: ['Fearless Floor Defense', 'Calm Out-of-System Anchor'],
      clipTitle: 'Chase-Down Save Outside the Antenna', clipSkill: 'dig', clipPlatform: 'Instagram',
      clipSummary: 'Tracked down a wide deflection past the bench and popped it back in play.',
      bannerUrl: ''
    })
  ];

  INITIAL_PLAYERS = INITIAL_PLAYERS.concat(EXTRA_TEST_PLAYERS);

  var INITIAL_CHAT_CHANNELS = [
    {
      id: 'ch-announcements',
      category: 'league',
      name: 'announcements',
      topic: 'Winter Test League · Week 3 court assignments & standings (4 teams · 6v6)'
    },
    {
      id: 'ch-general',
      category: 'league',
      name: 'general-court',
      topic: 'Open league chat for all 24 players across Courts Alpha, Bravo, Charlie & Delta'
    },
    {
      id: 'ch-clips',
      category: 'league',
      name: 'film-and-clips',
      topic: 'Share match clips, rally breakdowns & form checks'
    },
    {
      id: 'ch-subs',
      category: 'league',
      name: 'sub-board',
      topic: 'Open sub requests & extra pickup reps'
    },
    {
      id: 'ch-team-alpha',
      category: 'team',
      teamKey: 'alpha',
      name: 'court-alpha',
      topic: 'Court Alpha locker room · 6-player rotation & match prep'
    },
    {
      id: 'ch-team-bravo',
      category: 'team',
      teamKey: 'bravo',
      name: 'court-bravo',
      topic: 'Court Bravo locker room · 6-player rotation & match prep'
    },
    {
      id: 'ch-team-charlie',
      category: 'team',
      teamKey: 'charlie',
      name: 'court-charlie',
      topic: 'Court Charlie locker room · 6-player rotation & match prep'
    },
    {
      id: 'ch-team-delta',
      category: 'team',
      teamKey: 'delta',
      name: 'court-delta',
      topic: 'Court Delta locker room · 6-player rotation & match prep'
    },
    {
      id: 'dm-p-maya--p-ren',
      category: 'dm',
      participants: ['p-ren', 'p-maya'],
      topic: 'Direct Message'
    },
    {
      id: 'dm-p-noah--p-ren',
      category: 'dm',
      participants: ['p-ren', 'p-noah'],
      topic: 'Direct Message'
    }
  ];

  var INITIAL_CHAT_MESSAGES = {
    'ch-announcements': [
      {
        id: 'm-ann-1',
        authorId: 'p-ren',
        timestamp: 'Today 10:15 AM',
        text: 'Week 3 Test Run schedule is locked! Doors open at 6:30 PM for warmups.\n• 7:00 PM Ct 1: Court Alpha (2-0) vs Court Bravo (1-1)\n• 7:00 PM Ct 2: Court Charlie (0-2) vs Court Delta (1-1)',
        clip: null,
        reactions: { Clutch: ['p-maya', 'p-kenji'], In: ['p-sora', 'p-tariq', 'p-jules'] }
      },
      {
        id: 'm-ann-2',
        authorId: 'p-maya',
        timestamp: 'Today 11:02 AM',
        text: 'Friendly reminder: please drop quick 1–10 ratings for players you scrimmaged last week so captains can check draft parity before playoffs.',
        clip: null,
        reactions: { 'Nice Read': ['p-elena', 'p-zoe'] }
      }
    ],
    'ch-general': [
      {
        id: 'm-gen-1',
        authorId: 'p-devon',
        timestamp: 'Today 12:18 PM',
        text: 'Alpha vs Bravo on Court 1 at 7:00 is going to be loud. @Noah Kim and @Ren Takahashi better bring legs for 3 sets.',
        clip: null,
        reactions: { Clutch: ['p-koji', 'p-hana'] }
      },
      {
        id: 'm-gen-2',
        authorId: 'p-kenji',
        timestamp: 'Today 12:34 PM',
        text: 'Court Delta is running our new violet banner this week — watch out for Aisha on the right pin.',
        clip: null,
        reactions: { 'Nice Read': ['p-zoe', 'p-jules', 'p-leo'] }
      },
      {
        id: 'm-gen-3',
        authorId: 'p-tariq',
        timestamp: 'Today 1:05 PM',
        text: 'Anyone bringing extra ball pumps and court tape tonight? My bag is down to one half-roll.',
        clip: null,
        reactions: { In: ['p-lucas', 'p-priya'] }
      }
    ],
    'ch-clips': [
      {
        id: 'm-clip-1',
        authorId: 'p-sora',
        timestamp: 'Yesterday 9:40 PM',
        text: 'Still hyped on this emergency pancake from Tuesday scrimmage — watch #10 Ren bounce right back up to cover.',
        clip: {
          id: 'h-sora-1',
          title: 'Pancake Save + Bump Set from Court Corner',
          skill: 'dig',
          platform: 'TikTok',
          url: 'https://www.tiktok.com/search?q=volleyball%20libero%20pancake%20save',
          duration: '0:21'
        },
        reactions: { Clutch: ['p-ren', 'p-maya', 'p-mina'], 'Nice Read': ['p-elena'] }
      }
    ],
    'ch-subs': [
      {
        id: 'm-sub-1',
        authorId: 'p-lucas',
        timestamp: 'Today 9:20 AM',
        text: 'Thursday open-gym warmup run at 8:00 PM needs 1 more MB or OPP for full 6v6 — drop In if you want extra touches.',
        clip: null,
        reactions: { In: ['p-marcus', 'p-aisha'] }
      }
    ],
    'ch-team-alpha': [
      {
        id: 'm-alp-1',
        authorId: 'p-noah',
        timestamp: 'Today 1:15 PM',
        text: 'Starting rotation for Ct 1: I start S1, Elena & Ren at pins, Marcus middle, Hana OPP, Sora libero on my back row. Let’s call seams early on Devon.',
        clip: null,
        reactions: { 'Nice Read': ['p-ren', 'p-sora', 'p-hana'] }
      }
    ],
    'ch-team-bravo': [
      {
        id: 'm-brv-1',
        authorId: 'p-maya',
        timestamp: 'Today 1:20 PM',
        text: 'Warmup passes at 6:35 PM sharp. Koji & Claire let’s push quick shoots to keep Marcus honest in the middle.',
        clip: null,
        reactions: { Clutch: ['p-koji', 'p-claire', 'p-caleb'] }
      }
    ],
    'ch-team-charlie': [
      {
        id: 'm-chr-1',
        authorId: 'p-tariq',
        timestamp: 'Today 1:25 PM',
        text: 'Court Charlie gameplan vs Delta: watch Kenji’s back-row dump when he rotates front-right. Victor & Owen stay disciplined on block seal.',
        clip: null,
        reactions: { 'Nice Read': ['p-nadia', 'p-victor', 'p-priya'] }
      }
    ],
    'ch-team-delta': [
      {
        id: 'm-dlt-1',
        authorId: 'p-jules',
        timestamp: 'Today 1:30 PM',
        text: '6-player squad is locked! Leo & Mateo hold serve-receive middle-left while Zoe & Aisha tee off on transition.',
        clip: null,
        reactions: { In: ['p-kenji', 'p-zoe', 'p-aisha', 'p-leo'] }
      }
    ],
    'dm-p-maya--p-ren': [
      {
        id: 'm-dm1-1',
        authorId: 'p-maya',
        timestamp: 'Today 11:45 AM',
        text: 'Good luck at 7:00 — promise not to dump over your block more than twice 😉',
        clip: null,
        reactions: { Clutch: ['p-ren'] }
      }
    ],
    'dm-p-noah--p-ren': [
      {
        id: 'm-dm2-1',
        authorId: 'p-noah',
        timestamp: 'Today 12:50 PM',
        text: 'Want to run 10 extra pipe reps during warmups before Alpha vs Bravo starts?',
        clip: null,
        reactions: { In: ['p-ren'] }
      }
    ]
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function clampStat(val) {
    var num = Number(val);
    if (isNaN(num)) return 5;
    return Math.max(1, Math.min(10, Math.round(num * 10) / 10));
  }

  function sumStats(statBlock) {
    var total = 0;
    Object.keys(statBlock).forEach(function (key) {
      total += Number(statBlock[key]) || 0;
    });
    return Math.round(total * 10) / 10;
  }

  function computePeerAverages(player) {
    var ratings = player.peerRatings || [];
    if (ratings.length === 0) {
      return {
        physical: deepClone(player.selfStats.physical),
        technique: deepClone(player.selfStats.technique),
        count: 0
      };
    }

    var phys = {};
    var tech = {};

    PHYSICAL_AXES.forEach(function (axis) {
      var sum = 0;
      ratings.forEach(function (r) {
        sum += Number(r.physical[axis.key]) || 5;
      });
      phys[axis.key] = Math.round((sum / ratings.length) * 10) / 10;
    });

    TECHNIQUE_AXES.forEach(function (axis) {
      var sum = 0;
      ratings.forEach(function (r) {
        sum += Number(r.technique[axis.key]) || 5;
      });
      tech[axis.key] = Math.round((sum / ratings.length) * 10) / 10;
    });

    return {
      physical: phys,
      technique: tech,
      count: ratings.length
    };
  }

  function computeWeightedScore(physical, technique, positionCode) {
    var weights = POSITION_WEIGHTS[positionCode] || POSITION_WEIGHTS.OH;
    var weightedSum = 0;
    var weightTotal = 0;

    PHYSICAL_AXES.forEach(function (axis) {
      var w = weights[axis.key] || 1;
      weightedSum += (Number(physical[axis.key]) || 5) * w;
      weightTotal += w;
    });
    TECHNIQUE_AXES.forEach(function (axis) {
      var w = weights[axis.key] || 1;
      weightedSum += (Number(technique[axis.key]) || 5) * w;
      weightTotal += w;
    });

    var avg = weightTotal ? weightedSum / weightTotal : 5;
    return Math.round(avg * 10) / 10; // out of 10.0
  }

  function getShoutoutCounts(player) {
    var counts = {};
    (player.peerRatings || []).forEach(function (rating) {
      (rating.shoutouts || []).forEach(function (tag) {
        counts[tag] = (counts[tag] || 0) + 1;
      });
    });
    return Object.keys(counts)
      .map(function (tag) {
        return { tag: tag, count: counts[tag] };
      })
      .sort(function (a, b) {
        return b.count - a.count;
      });
  }

  function findClosestHaikyuuMatch(physical, technique) {
    var best = null;
    var bestDist = Infinity;
    var hq = global.KarasunoHaikyuu;
    var pool = hq && Array.isArray(hq.PLAYERS) && hq.PLAYERS.length ? hq.PLAYERS : HAIKYUU_ARCHETYPES;

    pool.forEach(function (char) {
      var sqDiff = 0;
      PHYSICAL_AXES.forEach(function (axis) {
        var d = (Number(physical[axis.key]) || 5) - char.physical[axis.key];
        sqDiff += d * d;
      });
      TECHNIQUE_AXES.forEach(function (axis) {
        var d = (Number(technique[axis.key]) || 5) - char.technique[axis.key];
        sqDiff += d * d;
      });

      var dist = Math.sqrt(sqDiff / 12);
      if (dist < bestDist) {
        bestDist = dist;
        best = char;
      }
    });

    var matchPct = Math.max(58, Math.min(99, Math.round(100 - bestDist * 10)));
    var schoolName = best.school || (hq ? hq.getSchoolById(best.schoolId).name + ' #' + best.jersey : '');
    return {
      character: {
        id: best.id,
        name: best.name,
        schoolId: best.schoolId || best.teamKey || 'karasuno',
        school: schoolName,
        position: best.position,
        tagline: best.tagline,
        physical: best.physical,
        technique: best.technique
      },
      similarityPct: matchPct
    };
  }

  function getAxisMeta(key) {
    for (var i = 0; i < ALL_AXES.length; i++) {
      if (ALL_AXES[i].key === key) return ALL_AXES[i];
    }
    return null;
  }

  function getTeamPalette(teamKey, theme) {
    var team = TEAMS[teamKey] || TEAMS.alpha;
    return theme === 'dark' ? team.dark : team.light;
  }

  function getLightPaletteAccent(paletteKey, theme) {
    for (var i = 0; i < LIGHT_PALETTES.length; i++) {
      if (LIGHT_PALETTES[i].key === paletteKey) {
        return theme === 'dark' ? LIGHT_PALETTES[i].dark : LIGHT_PALETTES[i].light;
      }
    }
    return theme === 'dark' ? LIGHT_PALETTES[0].dark : LIGHT_PALETTES[0].light;
  }

  function createCanonicalDraftTeams() {
    return [
      {
        id: TEAMS.alpha.id,
        teamKey: 'alpha',
        name: TEAMS.alpha.name,
        captain: 'Ren Takahashi',
        record: '2-0',
        playerIds: ['p-ren', 'p-elena', 'p-sora', 'p-noah', 'p-marcus', 'p-hana']
      },
      {
        id: TEAMS.bravo.id,
        teamKey: 'bravo',
        name: TEAMS.bravo.name,
        captain: 'Maya Chen',
        record: '1-1',
        playerIds: ['p-maya', 'p-devon', 'p-koji', 'p-claire', 'p-caleb', 'p-mina']
      },
      {
        id: TEAMS.charlie.id,
        teamKey: 'charlie',
        name: TEAMS.charlie.name,
        captain: 'Tariq Vance',
        record: '0-2',
        playerIds: ['p-tariq', 'p-lucas', 'p-nadia', 'p-owen', 'p-victor', 'p-priya']
      },
      {
        id: TEAMS.delta.id,
        teamKey: 'delta',
        name: TEAMS.delta.name,
        captain: 'Jules Park',
        record: '1-1',
        playerIds: ['p-jules', 'p-kenji', 'p-zoe', 'p-mateo', 'p-aisha', 'p-leo']
      }
    ];
  }

  function createDefaultState() {
    return {
      schemaVersion: 2,
      theme: 'light', // 'light' | 'dark'
      palette: 'karasuno',
      viewMode: 'player', // 'player' | 'captain'
      activePlayerId: 'p-ren',
      selectedPlayerId: 'p-ren',
      players: deepClone(INITIAL_PLAYERS),
      draftTeams: createCanonicalDraftTeams(),
      completedChecks: {},
      chatChannels: deepClone(INITIAL_CHAT_CHANNELS),
      chatMessages: deepClone(INITIAL_CHAT_MESSAGES)
    };
  }

  function migrateState(parsed) {
    var changed = false;
    if (parsed.theme !== 'light' && parsed.theme !== 'dark') {
      parsed.theme = 'light';
      changed = true;
    }
    var validPalette = LIGHT_PALETTES.some(function (lp) {
      return lp.key === parsed.palette;
    });
    if (!validPalette) {
      parsed.palette = 'karasuno';
      changed = true;
    }
    if (!parsed.completedChecks || typeof parsed.completedChecks !== 'object') {
      parsed.completedChecks = {};
      changed = true;
    }

    var teams = parsed.draftTeams;
    var needsV2Upgrade =
      !parsed.schemaVersion ||
      parsed.schemaVersion < 2 ||
      !Array.isArray(teams) ||
      teams.length !== 4 ||
      teams.some(function (t) {
        return !t || !t.teamKey || !TEAMS[t.teamKey];
      }) ||
      parsed.players.length < INITIAL_PLAYERS.length;

    if (needsV2Upgrade) {
      var existingById = {};
      (parsed.players || []).forEach(function (ep) {
        if (ep && ep.id) existingById[ep.id] = ep;
      });
      var mergedPlayers = deepClone(INITIAL_PLAYERS).map(function (baseP) {
        var prev = existingById[baseP.id];
        if (!prev) return baseP;
        if (prev.avatarUrl) baseP.avatarUrl = prev.avatarUrl;
        if (prev.bannerUrl) baseP.bannerUrl = prev.bannerUrl;
        if (prev.bannerColor) baseP.bannerColor = prev.bannerColor;
        if (prev.currentGoal) baseP.currentGoal = prev.currentGoal;
        if (prev.selfStats) baseP.selfStats = prev.selfStats;
        if (Array.isArray(prev.peerRatings) && prev.peerRatings.length) baseP.peerRatings = prev.peerRatings;
        if (Array.isArray(prev.highlights) && prev.highlights.length) baseP.highlights = prev.highlights;
        return baseP;
      });
      var baseIds = {};
      mergedPlayers.forEach(function (p) { baseIds[p.id] = true; });
      (parsed.players || []).forEach(function (ep) {
        if (ep && ep.id && !baseIds[ep.id]) {
          mergedPlayers.push(ep);
        }
      });
      parsed.players = mergedPlayers;
      parsed.draftTeams = createCanonicalDraftTeams();
      parsed.schemaVersion = 2;
      changed = true;
    }

    (parsed.players || []).forEach(function (p) {
      if (typeof p.avatarUrl !== 'string') { p.avatarUrl = ''; changed = true; }
      if (typeof p.bannerUrl !== 'string') { p.bannerUrl = ''; changed = true; }
      if (typeof p.bannerColor !== 'string') { p.bannerColor = ''; changed = true; }
    });

    if (!Array.isArray(parsed.chatChannels) || !parsed.chatChannels.length) {
      parsed.chatChannels = deepClone(INITIAL_CHAT_CHANNELS);
      changed = true;
    }
    if (!parsed.chatMessages || typeof parsed.chatMessages !== 'object') {
      parsed.chatMessages = deepClone(INITIAL_CHAT_MESSAGES);
      changed = true;
    }

    return { state: parsed, changed: changed };
  }

  function loadLeagueState() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.players) || parsed.players.length === 0) {
        return createDefaultState();
      }
      var migrated = migrateState(parsed);
      if (migrated.changed) {
        saveLeagueState(migrated.state);
      }
      return migrated.state;
    } catch (e) {
      return createDefaultState();
    }
  }

  function saveLeagueState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore storage quota issues for temporary ObjectURLs
    }
  }

  function resetLeagueState() {
    var fresh = createDefaultState();
    saveLeagueState(fresh);
    return fresh;
  }

  global.KarasunoData = {
    PHYSICAL_AXES: PHYSICAL_AXES,
    TECHNIQUE_AXES: TECHNIQUE_AXES,
    ALL_AXES: ALL_AXES,
    POSITIONS: POSITIONS,
    POSITION_WEIGHTS: POSITION_WEIGHTS,
    SHOUTOUT_TAGS: SHOUTOUT_TAGS,
    SELF_ASSESSMENT_RUBRICS: SELF_ASSESSMENT_RUBRICS,
    TEAMS: TEAMS,
    TEAM_LIST: TEAM_LIST,
    LIGHT_PALETTES: LIGHT_PALETTES,
    AVATAR_PRESETS: AVATAR_PRESETS,
    BANNER_PRESETS: BANNER_PRESETS,
    BANNER_SWATCHES: BANNER_SWATCHES,
    REACTION_LABELS: REACTION_LABELS,
    LEAGUE_SCHEDULE: LEAGUE_SCHEDULE,
    HAIKYUU_ARCHETYPES: HAIKYUU_ARCHETYPES,
    INITIAL_PLAYERS: INITIAL_PLAYERS,
    deepClone: deepClone,
    clampStat: clampStat,
    sumStats: sumStats,
    computePeerAverages: computePeerAverages,
    computeWeightedScore: computeWeightedScore,
    getShoutoutCounts: getShoutoutCounts,
    findClosestHaikyuuMatch: findClosestHaikyuuMatch,
    getAxisMeta: getAxisMeta,
    getTeamPalette: getTeamPalette,
    getLightPaletteAccent: getLightPaletteAccent,
    loadLeagueState: loadLeagueState,
    saveLeagueState: saveLeagueState,
    resetLeagueState: resetLeagueState
  };
})(window);
