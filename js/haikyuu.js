(function (global) {
  'use strict';

  var SCHOOLS = [
    {
      id: 'karasuno',
      name: 'Karasuno High',
      prefecture: 'Miyagi',
      motto: 'Fly',
      paletteKey: 'karasuno',
      colors: {
        light: { bg: '#FFF1E8', border: '#F7C7A9', ink: '#C95117', stroke: '#E56324', fill: 'rgba(229, 99, 36, 0.16)' },
        dark: { bg: 'rgba(255, 122, 40, 0.18)', border: 'rgba(255, 138, 66, 0.46)', ink: '#FF944D', stroke: '#FF7E2E', fill: 'rgba(255, 126, 46, 0.22)' }
      }
    },
    {
      id: 'nekoma',
      name: 'Nekoma High',
      prefecture: 'Tokyo',
      motto: 'Connect',
      paletteKey: 'nekoma',
      colors: {
        light: { bg: '#FFEEF1', border: '#F9C2CB', ink: '#C4253B', stroke: '#D93248', fill: 'rgba(217, 50, 72, 0.16)' },
        dark: { bg: 'rgba(255, 79, 102, 0.18)', border: 'rgba(255, 79, 102, 0.46)', ink: '#FF6E82', stroke: '#FF4F66', fill: 'rgba(255, 79, 102, 0.20)' }
      }
    },
    {
      id: 'aobajohsai',
      name: 'Aoba Johsai High',
      prefecture: 'Miyagi',
      motto: 'Rule the Court',
      paletteKey: 'aobajohsai',
      colors: {
        light: { bg: '#E6FAF7', border: '#AEE8DF', ink: '#0F7A6F', stroke: '#138A7E', fill: 'rgba(19, 138, 126, 0.16)' },
        dark: { bg: 'rgba(44, 230, 207, 0.16)', border: 'rgba(44, 230, 207, 0.44)', ink: '#3DF0DA', stroke: '#2CE6CF', fill: 'rgba(44, 230, 207, 0.19)' }
      }
    },
    {
      id: 'shiratorizawa',
      name: 'Shiratorizawa Academy',
      prefecture: 'Miyagi',
      motto: 'Irresistible Force',
      paletteKey: 'shiratorizawa',
      colors: {
        light: { bg: '#F4ECFC', border: '#D7BFF2', ink: '#7030A0', stroke: '#7E3AF2', fill: 'rgba(126, 58, 242, 0.15)' },
        dark: { bg: 'rgba(192, 132, 252, 0.18)', border: 'rgba(192, 132, 252, 0.44)', ink: '#D4A5FF', stroke: '#C084FC', fill: 'rgba(192, 132, 252, 0.20)' }
      }
    },
    {
      id: 'fukurodani',
      name: 'Fukurodani Academy',
      prefecture: 'Tokyo',
      motto: 'One Ball, Heart and Soul',
      paletteKey: 'fukurodani',
      colors: {
        light: { bg: '#FEF6E2', border: '#F2D388', ink: '#946200', stroke: '#C98A00', fill: 'rgba(201, 138, 0, 0.15)' },
        dark: { bg: 'rgba(251, 191, 36, 0.17)', border: 'rgba(251, 191, 36, 0.44)', ink: '#FCD34D', stroke: '#FBBF24', fill: 'rgba(251, 191, 36, 0.20)' }
      }
    },
    {
      id: 'inarizaki',
      name: 'Inarizaki High',
      prefecture: 'Hyogo',
      motto: "We Don't Need Memories",
      paletteKey: 'inarizaki',
      colors: {
        light: { bg: '#FBECEF', border: '#EBBAC4', ink: '#9E1F3A', stroke: '#BE2847', fill: 'rgba(190, 40, 71, 0.15)' },
        dark: { bg: 'rgba(251, 113, 133, 0.17)', border: 'rgba(251, 113, 133, 0.44)', ink: '#FDA4AF', stroke: '#FB7185', fill: 'rgba(251, 113, 133, 0.20)' }
      }
    },
    {
      id: 'datetech',
      name: 'Date Tech High',
      prefecture: 'Miyagi',
      motto: 'Iron Wall of Date',
      paletteKey: 'datetech',
      colors: {
        light: { bg: '#E7F6F5', border: '#A7D8D6', ink: '#146B6A', stroke: '#1B8280', fill: 'rgba(27, 130, 128, 0.15)' },
        dark: { bg: 'rgba(45, 212, 191, 0.17)', border: 'rgba(45, 212, 191, 0.44)', ink: '#5EEAD4', stroke: '#2DD4BF', fill: 'rgba(45, 212, 191, 0.20)' }
      }
    },
    {
      id: 'kamomedai',
      name: 'Kamomedai High',
      prefecture: 'Nagano',
      motto: 'Habit Becomes Second Nature',
      colors: {
        light: { bg: '#EAF2FF', border: '#B4D0FC', ink: '#1D5BBF', stroke: '#2563EB', fill: 'rgba(37, 99, 235, 0.15)' },
        dark: { bg: 'rgba(96, 165, 250, 0.18)', border: 'rgba(96, 165, 250, 0.44)', ink: '#93C5FD', stroke: '#60A5FA', fill: 'rgba(96, 165, 250, 0.20)' }
      }
    },
    {
      id: 'itachiyama',
      name: 'Itachiyama Institute',
      prefecture: 'Tokyo',
      motto: 'Effort',
      colors: {
        light: { bg: '#ECF9E8', border: '#B7E6AB', ink: '#2B7A1E', stroke: '#3A9A2A', fill: 'rgba(58, 154, 42, 0.15)' },
        dark: { bg: 'rgba(134, 239, 172, 0.16)', border: 'rgba(134, 239, 172, 0.42)', ink: '#86EFAC', stroke: '#4ADE80', fill: 'rgba(74, 222, 128, 0.20)' }
      }
    },
    {
      id: 'mujinazaka',
      name: 'Mujinazaka High',
      prefecture: 'Oita',
      motto: 'Unwavering Resolve',
      colors: {
        light: { bg: '#EBF5F0', border: '#B5DBCA', ink: '#1F6E4F', stroke: '#2A8762', fill: 'rgba(42, 135, 98, 0.15)' },
        dark: { bg: 'rgba(52, 211, 153, 0.16)', border: 'rgba(52, 211, 153, 0.42)', ink: '#6EE7B7', stroke: '#34D399', fill: 'rgba(52, 211, 153, 0.20)' }
      }
    },
    {
      id: 'nohebi',
      name: 'Nohebi Academy',
      prefecture: 'Tokyo',
      motto: 'Fair and Square',
      colors: {
        light: { bg: '#ECF7EC', border: '#B6DFB7', ink: '#236E28', stroke: '#2E8B34', fill: 'rgba(46, 139, 52, 0.15)' },
        dark: { bg: 'rgba(74, 222, 128, 0.16)', border: 'rgba(74, 222, 128, 0.42)', ink: '#86EFAC', stroke: '#4ADE80', fill: 'rgba(74, 222, 128, 0.20)' }
      }
    },
    {
      id: 'johzenji',
      name: 'Johzenji High',
      prefecture: 'Miyagi',
      motto: 'Simplicity and Fortitude',
      colors: {
        light: { bg: '#FFF7DF', border: '#F3D682', ink: '#8F6400', stroke: '#D99B00', fill: 'rgba(217, 155, 0, 0.16)' },
        dark: { bg: 'rgba(250, 204, 21, 0.17)', border: 'rgba(250, 204, 21, 0.44)', ink: '#FDE047', stroke: '#FACC15', fill: 'rgba(250, 204, 21, 0.20)' }
      }
    },
    {
      id: 'wakunan',
      name: 'Wakutani Minami High',
      prefecture: 'Miyagi',
      motto: 'Show Your Tenacity',
      colors: {
        light: { bg: '#FFF0F3', border: '#F7C2CE', ink: '#B83254', stroke: '#DB446B', fill: 'rgba(219, 68, 107, 0.15)' },
        dark: { bg: 'rgba(244, 114, 182, 0.17)', border: 'rgba(244, 114, 182, 0.44)', ink: '#F9A8D4', stroke: '#F472B6', fill: 'rgba(244, 114, 182, 0.20)' }
      }
    },
    {
      id: 'tsubakihara',
      name: 'Tsubakihara Academy',
      prefecture: 'Kanagawa',
      motto: 'One Big Play',
      colors: {
        light: { bg: '#FCEEEF', border: '#F0BAC0', ink: '#B02A37', stroke: '#D63848', fill: 'rgba(214, 56, 72, 0.15)' },
        dark: { bg: 'rgba(248, 113, 113, 0.17)', border: 'rgba(248, 113, 113, 0.44)', ink: '#FCA5A5', stroke: '#F87171', fill: 'rgba(248, 113, 113, 0.20)' }
      }
    },
    {
      id: 'sarukawa',
      name: 'Sarukawa Tech High',
      prefecture: 'Ishikawa',
      motto: 'Outlast',
      colors: {
        light: { bg: '#EDF2F9', border: '#BDD0EA', ink: '#33598E', stroke: '#4572B2', fill: 'rgba(69, 114, 178, 0.15)' },
        dark: { bg: 'rgba(125, 211, 252, 0.16)', border: 'rgba(125, 211, 252, 0.42)', ink: '#7DD3FC', stroke: '#38BDF8', fill: 'rgba(56, 189, 248, 0.20)' }
      }
    },
    {
      id: 'kakugawa',
      name: 'Kakugawa High',
      prefecture: 'Miyagi',
      motto: 'Reach High',
      colors: {
        light: { bg: '#EEF0FB', border: '#C2C8F2', ink: '#3B48A8', stroke: '#4F5BD5', fill: 'rgba(79, 91, 213, 0.15)' },
        dark: { bg: 'rgba(129, 140, 248, 0.17)', border: 'rgba(129, 140, 248, 0.44)', ink: '#A5B4FC', stroke: '#818CF8', fill: 'rgba(129, 140, 248, 0.20)' }
      }
    },
    {
      id: 'shinzen',
      name: 'Shinzen High',
      prefecture: 'Saitama',
      motto: 'Synchronized Combo',
      colors: {
        light: { bg: '#ECF7F1', border: '#B4DFC9', ink: '#22724B', stroke: '#2E8F60', fill: 'rgba(46, 143, 96, 0.15)' },
        dark: { bg: 'rgba(110, 231, 183, 0.16)', border: 'rgba(110, 231, 183, 0.42)', ink: '#6EE7B7', stroke: '#34D399', fill: 'rgba(52, 211, 153, 0.20)' }
      }
    },
    {
      id: 'ubugawa',
      name: 'Ubugawa High',
      prefecture: 'Kanagawa',
      motto: 'Serve & Block',
      colors: {
        light: { bg: '#EAF1FC', border: '#B5CCF5', ink: '#2452B0', stroke: '#3267D6', fill: 'rgba(50, 103, 214, 0.15)' },
        dark: { bg: 'rgba(96, 165, 250, 0.17)', border: 'rgba(96, 165, 250, 0.44)', ink: '#93C5FD', stroke: '#60A5FA', fill: 'rgba(96, 165, 250, 0.20)' }
      }
    },
    {
      id: 'ohgiminami',
      name: 'Ohgiminami High',
      prefecture: 'Miyagi',
      motto: 'Fight to the Last Ball',
      colors: {
        light: { bg: '#EBF6FC', border: '#B4DDF5', ink: '#14689E', stroke: '#1E82C4', fill: 'rgba(30, 130, 196, 0.15)' },
        dark: { bg: 'rgba(56, 189, 248, 0.17)', border: 'rgba(56, 189, 248, 0.44)', ink: '#7DD3FC', stroke: '#38BDF8', fill: 'rgba(56, 189, 248, 0.20)' }
      }
    },
    {
      id: 'tokonami',
      name: 'Tokonami High',
      prefecture: 'Miyagi',
      motto: 'Never Quit',
      colors: {
        light: { bg: '#EFF3F7', border: '#C4D2E0', ink: '#3F5670', stroke: '#527091', fill: 'rgba(82, 112, 145, 0.15)' },
        dark: { bg: 'rgba(148, 163, 184, 0.18)', border: 'rgba(148, 163, 184, 0.42)', ink: '#CBD5E1', stroke: '#94A3B8', fill: 'rgba(148, 163, 184, 0.20)' }
      }
    }
  ];

  var SCHOOL_MAP = {};
  SCHOOLS.forEach(function (s) {
    SCHOOL_MAP[s.id] = s;
  });

  function mkPlayer(id, schoolId, name, jersey, position, year, height, statSource, tagline, pArr, tArr) {
    return {
      id: id,
      schoolId: schoolId,
      name: name,
      jersey: jersey,
      position: position,
      year: year,
      height: height,
      statSource: statSource, // 'Canon Adapted' | 'Position Estimated'
      tagline: tagline,
      physical: {
        power: pArr[0],
        jumping: pArr[1],
        stamina: pArr[2],
        speed: pArr[3],
        agility: pArr[4],
        gameSense: pArr[5]
      },
      technique: {
        serve: tArr[0],
        reception: tArr[1],
        dig: tArr[2],
        setting: tArr[3],
        spike: tArr[4],
        block: tArr[5]
      }
    };
  }

  // [Power, Jumping, Stamina, Speed, Agility, GameSense], [Serve, Reception, Dig, Setting, Spike, Block]
  var PLAYERS = [
    // 1. KARASUNO HIGH (12)
    mkPlayer('hq-daichi', 'karasuno', 'Daichi Sawamura', 1, 'OPP', '3rd Year', '176.8 cm', 'Canon Adapted', 'Captain and defensive anchor whose steady serve-receive frees the wings.', [7, 7, 9, 8, 8, 9], [7, 10, 9, 7, 7, 7]),
    mkPlayer('hq-sugawara', 'karasuno', 'Koshi Sugawara', 2, 'S', '3rd Year', '174.3 cm', 'Canon Adapted', 'Composed vice-captain who slows the tempo and orchestrates combo plays.', [5, 5, 7, 7, 7, 9], [7, 7, 8, 9, 5, 6]),
    mkPlayer('hq-asahi', 'karasuno', 'Asahi Azumane', 3, 'OH', '3rd Year', '184.7 cm', 'Canon Adapted', 'Powerhouse ace capable of blasting through triple blocks and firing jump serves.', [10, 8, 8, 6, 6, 7], [9, 7, 7, 5, 10, 8]),
    mkPlayer('hq-nishinoya', 'karasuno', 'Yu Nishinoya', 4, 'L', '2nd Year', '159.3 cm', 'Canon Adapted', 'Guardian Deity with fearless reflexes, rolling saves, and libero jump tosses.', [4, 7, 10, 10, 10, 9], [5, 10, 10, 8, 4, 2]),
    mkPlayer('hq-tanaka', 'karasuno', 'Ryunosuke Tanaka', 5, 'OH', '2nd Year', '177.2 cm', 'Canon Adapted', 'Fearless second-year wing famous for sharp cross-court cuts and line shots.', [8, 7, 8, 7, 7, 6], [7, 7, 7, 5, 9, 7]),
    mkPlayer('hq-ennoshita', 'karasuno', 'Chikara Ennoshita', 6, 'OH', '2nd Year', '175.4 cm', 'Canon Adapted', 'Steady all-rounder who stabilizes serve-receive under high-stakes pressure.', [6, 6, 7, 7, 7, 8], [6, 8, 7, 6, 7, 6]),
    mkPlayer('hq-kinoshita', 'karasuno', 'Hisashi Kinoshita', 7, 'OH', '2nd Year', '174.7 cm', 'Position Estimated', 'Pinch-serve specialist trained in disciplined jump float placement.', [6, 6, 7, 6, 7, 7], [8, 7, 7, 5, 6, 6]),
    mkPlayer('hq-narita', 'karasuno', 'Kazuhito Narita', 8, 'MB', '2nd Year', '180.2 cm', 'Position Estimated', 'Reliable backup middle blocker who blends cleanly into quick attacks.', [7, 7, 7, 6, 6, 7], [6, 5, 6, 4, 7, 7]),
    mkPlayer('hq-kageyama', 'karasuno', 'Tobio Kageyama', 9, 'S', '1st Year', '180.6 cm', 'Canon Adapted', 'Prodigy setter pairing pinpoint quick tempo with lethal jump serves and blocking.', [8, 8, 9, 8, 8, 10], [10, 7, 8, 10, 8, 9]),
    mkPlayer('hq-hinata', 'karasuno', 'Shoyo Hinata', 10, 'MB', '1st Year', '162.8 cm', 'Canon Adapted', 'Explosive decoy speed, aerial hangtime, and rapid Nationals floor-defense growth.', [6, 10, 10, 10, 10, 8], [6, 7, 8, 6, 9, 6]),
    mkPlayer('hq-tsukishima', 'karasuno', 'Kei Tsukishima', 11, 'MB', '1st Year', '188.3 cm', 'Canon Adapted', 'Calculated read-blocker who funnels hitters and anchors the middle net.', [6, 8, 7, 6, 7, 10], [7, 5, 7, 6, 8, 10]),
    mkPlayer('hq-yamaguchi', 'karasuno', 'Tadashi Yamaguchi', 12, 'MB', '1st Year', '179.5 cm', 'Canon Adapted', 'Clutch jump-float pinch server built for long momentum-swinging runs.', [5, 6, 7, 6, 6, 8], [9, 6, 6, 5, 6, 6]),

    // 2. NEKOMA HIGH (10)
    mkPlayer('hq-kuroo', 'nekoma', 'Tetsuro Kuroo', 1, 'MB', '3rd Year', '187.7 cm', 'Canon Adapted', 'Two-way middle captain combining elite read-blocking with smooth floor defense.', [8, 8, 8, 7, 8, 10], [8, 8, 8, 6, 8, 10]),
    mkPlayer('hq-kai', 'nekoma', 'Nobuyuki Kai', 2, 'OPP', '3rd Year', '176.5 cm', 'Canon Adapted', 'Quiet vice-captain whose calm passing and cover touches never crack.', [6, 6, 8, 7, 8, 9], [7, 9, 9, 7, 7, 7]),
    mkPlayer('hq-yaku', 'nekoma', 'Morisuke Yaku', 3, 'L', '3rd Year', '165.2 cm', 'Canon Adapted', 'Elite libero whose positioning turns cannon spikes into effortless passes.', [4, 7, 9, 9, 10, 10], [6, 10, 10, 8, 4, 2]),
    mkPlayer('hq-yamamoto', 'nekoma', 'Taketora Yamamoto', 4, 'OH', '2nd Year', '176.7 cm', 'Canon Adapted', 'Fiery ace who swings aggressively while matching Nekoma’s defensive standards.', [8, 7, 9, 7, 7, 7], [7, 8, 8, 5, 8, 7]),
    mkPlayer('hq-kenma', 'nekoma', 'Kenma Kozume', 5, 'S', '2nd Year', '169.2 cm', 'Canon Adapted', 'Tactical mastermind who dissects opposing offenses and sets deceptive traps.', [4, 5, 6, 6, 8, 10], [7, 8, 8, 10, 5, 6]),
    mkPlayer('hq-fukunaga', 'nekoma', 'Shohei Fukunaga', 6, 'OH', '2nd Year', '178.3 cm', 'Canon Adapted', 'Unflappable wing spiker with uncanny angle control and soft-touch saves.', [7, 7, 8, 7, 8, 8], [7, 8, 9, 6, 8, 7]),
    mkPlayer('hq-inuoka', 'nekoma', 'So Inuoka', 7, 'OPP', '1st Year', '185.3 cm', 'Canon Adapted', 'Rapid-transition middle turned opposite built to chase down quick decoys.', [7, 8, 8, 9, 8, 6], [6, 7, 7, 5, 7, 8]),
    mkPlayer('hq-teshiro', 'nekoma', 'Tamahiko Teshiro', 8, 'S', '1st Year', '172.2 cm', 'Position Estimated', 'Composed backup setter and pinch server keeping rallies alive.', [5, 6, 7, 7, 7, 8], [7, 7, 7, 8, 5, 6]),
    mkPlayer('hq-lev', 'nekoma', 'Lev Haiba', 11, 'MB', '1st Year', '194.3 cm', 'Canon Adapted', 'Towering whip-armed middle blocker learning disciplined read timing.', [8, 9, 7, 8, 7, 6], [6, 5, 6, 4, 8, 9]),
    mkPlayer('hq-shibayama', 'nekoma', 'Yuki Shibayama', 12, 'L', '1st Year', '162.5 cm', 'Position Estimated', 'Gritty understudy libero stepping up into Nekoma’s back-row standard.', [4, 6, 8, 8, 8, 8], [5, 8, 8, 7, 3, 2]),

    // 3. AOBA JOHSAI HIGH (9)
    mkPlayer('hq-oikawa', 'aobajohsai', 'Toru Oikawa', 1, 'S', '3rd Year', '184.3 cm', 'Canon Adapted', 'Playmaker who draws 100% out of every hitter and drops thunderous serves.', [8, 8, 9, 8, 8, 10], [10, 7, 8, 10, 8, 8]),
    mkPlayer('hq-matsukawa', 'aobajohsai', 'Issei Matsukawa', 2, 'MB', '3rd Year', '187.9 cm', 'Canon Adapted', 'Disciplined funnel-blocker who shuts down cross-court lanes for his libero.', [7, 7, 7, 7, 7, 8], [7, 6, 7, 5, 7, 9]),
    mkPlayer('hq-hanamaki', 'aobajohsai', 'Takahiro Hanamaki', 3, 'OH', '3rd Year', '184.7 cm', 'Canon Adapted', 'Versatile utility wing comfortable emergency-setting and passing tough serves.', [7, 7, 7, 7, 8, 8], [7, 8, 8, 8, 8, 7]),
    mkPlayer('hq-iwaizumi', 'aobajohsai', 'Hajime Iwaizumi', 4, 'OH', '3rd Year', '179.3 cm', 'Canon Adapted', 'Explosive ace whose heavy swings and clutch digs anchor Aoba Johsai.', [9, 8, 8, 7, 8, 8], [8, 8, 9, 6, 9, 8]),
    mkPlayer('hq-yahaba', 'aobajohsai', 'Shigeru Yahaba', 6, 'S', '2nd Year', '181.9 cm', 'Position Estimated', 'Aggressive backup setter and pinch server stepping into Oikawa’s shoes.', [6, 7, 7, 7, 7, 8], [8, 6, 7, 8, 6, 7]),
    mkPlayer('hq-watari', 'aobajohsai', 'Shinji Watari', 7, 'L', '2nd Year', '171.2 cm', 'Position Estimated', 'Former setter turned libero known for athletic back-row jump sets.', [5, 7, 8, 8, 9, 8], [5, 8, 9, 9, 4, 2]),
    mkPlayer('hq-kindaichi', 'aobajohsai', 'Yutaro Kindaichi', 12, 'MB', '1st Year', '189.2 cm', 'Canon Adapted', 'High-reaching middle who punishes seams off Oikawa’s high C-quicks.', [8, 8, 7, 7, 6, 6], [6, 5, 6, 4, 8, 8]),
    mkPlayer('hq-kunimi', 'aobajohsai', 'Akira Kunimi', 13, 'OPP', '1st Year', '182.8 cm', 'Canon Adapted', 'Energy-conserving tactician who turns fresh Set 3 legs into late-match points.', [6, 6, 6, 7, 8, 9], [7, 7, 8, 7, 8, 7]),
    mkPlayer('hq-kyotani', 'aobajohsai', 'Kentaro Kyotani', 16, 'OPP', '2nd Year', '178.8 cm', 'Canon Adapted', 'Wild "Mad Dog" opposite firing ferocious inner-cross angles and jump serves.', [10, 9, 8, 8, 8, 6], [9, 6, 7, 5, 9, 7]),

    // 4. SHIRATORIZAWA ACADEMY (10)
    mkPlayer('hq-ushijima', 'shiratorizawa', 'Wakatoshi Ushijima', 1, 'OPP', '3rd Year', '189.5 cm', 'Canon Adapted', 'Top-3 national left-handed cannon whose spin overpowers blocks and platforms.', [10, 9, 10, 7, 7, 8], [10, 7, 8, 6, 10, 8]),
    mkPlayer('hq-soekawa', 'shiratorizawa', 'Jin Soekawa', 2, 'S', '3rd Year', '181.5 cm', 'Position Estimated', 'Steady vice-captain setter offering tactical composure off the bench.', [6, 6, 7, 7, 7, 8], [7, 7, 7, 8, 6, 7]),
    mkPlayer('hq-semi', 'shiratorizawa', 'Eita Semi', 3, 'S', '3rd Year', '179.5 cm', 'Canon Adapted', 'Powerful jump-serving setter who forces opponents out of system immediately.', [8, 7, 7, 7, 7, 8], [9, 6, 7, 8, 7, 7]),
    mkPlayer('hq-ohira', 'shiratorizawa', 'Reon Ohira', 4, 'OH', '3rd Year', '182.7 cm', 'Canon Adapted', 'Balanced power wing providing heavy spikes alongside veteran serve-receive.', [9, 7, 8, 7, 7, 8], [8, 9, 8, 6, 9, 8]),
    mkPlayer('hq-tendo', 'shiratorizawa', 'Satori Tendo', 5, 'MB', '3rd Year', '187.7 cm', 'Canon Adapted', 'Unorthodox Guess Monster whose instincts and reach produce solo stuff blocks.', [7, 8, 7, 8, 9, 9], [7, 5, 6, 5, 8, 10]),
    mkPlayer('hq-yunohama', 'shiratorizawa', 'Yamato Yunohama', 7, 'OH', '3rd Year', '177.8 cm', 'Position Estimated', 'Pinch server with sharp line placement under Washijo’s fundamentals.', [7, 7, 7, 7, 7, 7], [8, 7, 7, 5, 7, 7]),
    mkPlayer('hq-goshiki', 'shiratorizawa', 'Tsutomu Goshiki', 8, 'OH', '1st Year', '181.5 cm', 'Canon Adapted', 'Next-ace prodigy famous for razor-sharp line shots and relentless ambition.', [8, 8, 8, 8, 7, 7], [8, 7, 7, 5, 9, 7]),
    mkPlayer('hq-shirabu', 'shiratorizawa', 'Kenjiro Shirabu', 10, 'S', '2nd Year', '174.8 cm', 'Canon Adapted', 'Selfless conductor who delivers high, stable sets to maximize Ushijima.', [6, 6, 8, 7, 8, 8], [7, 7, 7, 9, 6, 7]),
    mkPlayer('hq-kawanishi', 'shiratorizawa', 'Taichi Kawanishi', 12, 'MB', '2nd Year', '188.3 cm', 'Position Estimated', 'Disciplined read-blocker who stabilizes the net opposite Tendo’s gambles.', [7, 8, 7, 7, 7, 8], [7, 5, 6, 5, 7, 9]),
    mkPlayer('hq-yamagata', 'shiratorizawa', 'Hayato Yamagata', 14, 'L', '3rd Year', '174.3 cm', 'Canon Adapted', 'Athletic libero trusted to cover wide court seams against aggressive serves.', [5, 7, 8, 9, 9, 8], [5, 9, 9, 7, 4, 2]),

    // 5. FUKURODANI ACADEMY (7)
    mkPlayer('hq-washio', 'fukurodani', 'Tatsuki Washio', 2, 'MB', '3rd Year', '187.8 cm', 'Position Estimated', 'Quiet powerhouse middle dropping heavy jump serves and airtight net defense.', [9, 8, 8, 7, 7, 8], [8, 6, 6, 5, 8, 9]),
    mkPlayer('hq-sarukui', 'fukurodani', 'Yamato Sarukui', 3, 'OH', '3rd Year', '181.5 cm', 'Position Estimated', 'Dependable two-way outside hitter balancing Fukurodani’s serve-receive.', [7, 7, 8, 7, 8, 8], [7, 8, 8, 6, 8, 7]),
    mkPlayer('hq-bokuto', 'fukurodani', 'Kotaro Bokuto', 4, 'OH', '3rd Year', '185.3 cm', 'Canon Adapted', 'Top-5 ace with unstoppable inner crosses, razor line shots, and electric hype.', [10, 9, 9, 8, 8, 8], [9, 8, 8, 6, 10, 8]),
    mkPlayer('hq-akaashi', 'fukurodani', 'Keiji Akaashi', 5, 'S', '2nd Year', '182.3 cm', 'Canon Adapted', 'Ice-calm vice-captain who reads the match flow and manages Bokuto’s rhythm.', [6, 7, 8, 7, 8, 9], [8, 7, 8, 9, 7, 8]),
    mkPlayer('hq-konoha', 'fukurodani', 'Akinori Konoha', 7, 'OPP', '3rd Year', '178.8 cm', 'Canon Adapted', 'Mr. Dexterity—fluent in emergency setting, passing, and smart tooling shots.', [7, 7, 8, 8, 8, 9], [7, 8, 8, 8, 8, 7]),
    mkPlayer('hq-komi', 'fukurodani', 'Haruki Komi', 11, 'L', '3rd Year', '170.0 cm', 'Position Estimated', 'Vocal, springy libero who keeps Fukurodani relaxed in long rallies.', [5, 7, 9, 9, 9, 8], [5, 9, 9, 7, 4, 2]),
    mkPlayer('hq-onaga', 'fukurodani', 'Wataru Onaga', 12, 'MB', '1st Year', '191.3 cm', 'Position Estimated', 'Tall first-year middle anchoring block height alongside Washio.', [7, 8, 7, 7, 6, 7], [6, 5, 6, 4, 7, 8]),

    // 6. INARIZAKI HIGH (9)
    mkPlayer('hq-kita', 'inarizaki', 'Shinsuke Kita', 1, 'OH', '3rd Year', '175.2 cm', 'Canon Adapted', 'Captain of consistency whose mechanical precision calms the entire court.', [5, 6, 8, 7, 8, 9], [7, 10, 9, 7, 6, 6]),
    mkPlayer('hq-omimi', 'inarizaki', 'Ren Omimi', 2, 'MB', '3rd Year', '191.5 cm', 'Position Estimated', 'Disciplined tall middle blocker anchoring Inarizaki’s front-row wall.', [8, 8, 8, 7, 7, 8], [7, 5, 6, 4, 8, 9]),
    mkPlayer('hq-aran', 'inarizaki', 'Aran Ojiro', 4, 'OH', '3rd Year', '184.7 cm', 'Canon Adapted', 'Top-5 national ace with soaring reach that clears double blocks cleanly.', [10, 9, 8, 7, 7, 8], [9, 8, 7, 6, 10, 8]),
    mkPlayer('hq-ginjima', 'inarizaki', 'Hitoshi Ginjima', 5, 'OH', '2nd Year', '180.3 cm', 'Position Estimated', 'High-motor wing hitter thriving on fast out-of-system transition swings.', [8, 8, 8, 8, 7, 7], [8, 8, 8, 5, 8, 7]),
    mkPlayer('hq-atsumu', 'inarizaki', 'Atsumu Miya', 7, 'S', '2nd Year', '183.6 cm', 'Canon Adapted', 'No. 1 high school setter wielding dual jump/float serves and fearless tempo.', [8, 8, 9, 8, 9, 10], [10, 8, 8, 10, 8, 8]),
    mkPlayer('hq-riseki', 'inarizaki', 'Heisuke Riseki', 9, 'OH', '1st Year', '185.2 cm', 'Position Estimated', 'Promising first-year pinch server learning poise on the Nationals stage.', [7, 8, 7, 7, 7, 7], [8, 6, 6, 5, 7, 7]),
    mkPlayer('hq-suna', 'inarizaki', 'Rintaro Suna', 10, 'MB', '2nd Year', '185.7 cm', 'Canon Adapted', 'Core-twisting middle who bends mid-air around blockers to hit wide seams.', [7, 8, 7, 7, 9, 9], [7, 6, 7, 5, 9, 9]),
    mkPlayer('hq-osamu', 'inarizaki', 'Osamu Miya', 11, 'OPP', '2nd Year', '183.8 cm', 'Canon Adapted', 'Twin opposite matching Atsumu’s quick sets and pulling off minus-tempo tosses.', [8, 8, 8, 8, 8, 9], [8, 8, 8, 9, 9, 8]),
    mkPlayer('hq-akagi', 'inarizaki', 'Michinari Akagi', 15, 'L', '3rd Year', '174.2 cm', 'Position Estimated', 'Acrobatic libero who pulls off mid-air kick saves and keeps chaotic plays alive.', [5, 7, 9, 9, 10, 9], [5, 9, 10, 8, 4, 2]),

    // 7. DATE TECH HIGH (9)
    mkPlayer('hq-aone', 'datetech', 'Takanobu Aone', 1, 'MB', '2nd Year', '191.8 cm', 'Canon Adapted', 'Pillar of the Iron Wall with daunting block reach and newfound jump serves.', [10, 9, 8, 8, 7, 8], [8, 5, 6, 4, 8, 10]),
    mkPlayer('hq-futakuchi', 'datetech', 'Kenji Futakuchi', 2, 'OH', '2nd Year', '184.2 cm', 'Canon Adapted', 'Spring High captain combining sharp read-blocking with heavy outside swings.', [8, 8, 8, 7, 8, 8], [8, 7, 7, 6, 8, 9]),
    mkPlayer('hq-obara', 'datetech', 'Yutaka Obara', 3, 'OH', '2nd Year', '186.2 cm', 'Position Estimated', 'Steady blocking wing reinforcing Date Tech’s three-man front wall.', [7, 8, 8, 7, 7, 7], [7, 7, 7, 5, 7, 8]),
    mkPlayer('hq-koganegawa', 'datetech', 'Kanji Koganegawa', 7, 'S', '1st Year', '191.5 cm', 'Canon Adapted', 'Giant first-year setter adding huge block height and raw rapid growth.', [8, 8, 8, 7, 6, 6], [6, 5, 6, 7, 7, 9]),
    mkPlayer('hq-onagawa', 'datetech', 'Taro Onagawa', 11, 'OPP', '2nd Year', '175.2 cm', 'Position Estimated', 'Agile opposite supporting Date Tech’s block coverage and back-row defense.', [6, 7, 8, 8, 8, 7], [7, 7, 8, 6, 7, 7]),
    mkPlayer('hq-fukiage', 'datetech', 'Jingo Fukiage', 12, 'MB', '1st Year', '186.3 cm', 'Position Estimated', 'Tall first-year middle learning Date Tech’s synchronized bunch-read system.', [7, 8, 7, 7, 6, 7], [6, 5, 6, 4, 7, 8]),
    mkPlayer('hq-sakunami', 'datetech', 'Kosuke Sakunami', 13, 'L', '1st Year', '164.1 cm', 'Position Estimated', 'Nimble young libero trusting the Iron Wall to funnel attacks straight to him.', [4, 6, 8, 9, 9, 8], [5, 8, 9, 7, 3, 2]),
    mkPlayer('hq-moniwa', 'datetech', 'Kaname Moniwa', 2, 'S', '3rd Year', '176.3 cm', 'Position Estimated', 'Interhigh captain whose calm leadership bound Date Tech’s third-year core.', [6, 6, 8, 7, 8, 8], [7, 7, 8, 8, 6, 7]),
    mkPlayer('hq-kamasaki', 'datetech', 'Yasushi Kamasaki', 1, 'MB', '3rd Year', '186.8 cm', 'Position Estimated', 'Fierce Interhigh middle anchor and jump-serving veteran.', [9, 8, 8, 7, 7, 7], [8, 5, 6, 4, 8, 9]),

    // 8. KAMOMEDAI HIGH (7)
    mkPlayer('hq-suwa', 'kamomedai', 'Aikichi Suwa', 1, 'S', '3rd Year', '177.8 cm', 'Position Estimated', 'Cool-headed captain setter executing Kamomedai’s disciplined bunch-read system.', [7, 7, 8, 7, 8, 9], [8, 7, 8, 9, 7, 8]),
    mkPlayer('hq-nozawa', 'kamomedai', 'Izuru Nozawa', 4, 'OH', '3rd Year', '181.8 cm', 'Position Estimated', 'Steady two-way wing spiker holding seams and delivering crisp passes.', [7, 7, 8, 7, 8, 8], [8, 9, 8, 6, 8, 8]),
    mkPlayer('hq-hoshiumi', 'kamomedai', 'Korai Hoshiumi', 5, 'OH', '2nd Year', '169.2 cm', 'Canon Adapted', 'Modern Little Giant—elite vertical leap, block wipes, jump setting, and serves.', [8, 10, 9, 9, 9, 9], [9, 9, 9, 8, 10, 7]),
    mkPlayer('hq-bessho', 'kamomedai', 'Kazuyoshi Bessho', 8, 'MB', '1st Year', '186.7 cm', 'Position Estimated', 'Sharp-reading first-year middle executing Kamomedai’s synchronized blocks.', [7, 8, 8, 7, 7, 8], [7, 5, 6, 5, 7, 9]),
    mkPlayer('hq-hakuba', 'kamomedai', 'Gao Hakuba', 10, 'OPP', '1st Year', '203.0 cm', 'Position Estimated', 'Two-meter-plus opposite towering over pin blockers at the net.', [9, 8, 7, 6, 6, 7], [7, 5, 6, 4, 9, 9]),
    mkPlayer('hq-kanbayashi', 'kamomedai', 'Keiichiro Kanbayashi', 13, 'L', '3rd Year', '173.8 cm', 'Position Estimated', 'Composed Nationals libero reading around Kamomedai’s impenetrable wall.', [5, 7, 9, 9, 9, 9], [5, 9, 9, 7, 4, 2]),
    mkPlayer('hq-hirugami', 'kamomedai', 'Sachiro Hirugami', 15, 'MB', '2nd Year', '190.4 cm', 'Canon Adapted', 'Immovable blocker famous for patient late-read timing and zero wasted jumps.', [8, 8, 8, 7, 8, 10], [8, 6, 7, 5, 8, 10]),

    // 9. ITACHIYAMA INSTITUTE (3)
    mkPlayer('hq-iizuna', 'itachiyama', 'Tsukasa Iizuna', 1, 'S', '3rd Year', '181.2 cm', 'Position Estimated', 'National-champion captain and junior-high best setter orchestrating Tokyo’s #1.', [7, 8, 9, 8, 9, 10], [9, 8, 8, 10, 7, 8]),
    mkPlayer('hq-sakusa', 'itachiyama', 'Kiyoomi Sakusa', 10, 'OH', '2nd Year', '189.0 cm', 'Canon Adapted', 'Top-3 ace using hyper-flexible wrists for wicked spin, line shots, and serve-receive.', [8, 9, 8, 8, 9, 9], [9, 10, 9, 7, 10, 8]),
    mkPlayer('hq-komori', 'itachiyama', 'Motoya Komori', 13, 'L', '2nd Year', '180.0 cm', 'Canon Adapted', 'No. 1 high school libero blending tall range with elite emergency setting.', [5, 8, 9, 9, 10, 10], [6, 10, 10, 9, 5, 3]),

    // 10. MUJINAZAKA HIGH (7)
    mkPlayer('hq-kiryu', 'mujinazaka', 'Wakatsu Kiryu', 1, 'OH', '3rd Year', '188.3 cm', 'Canon Adapted', 'Top-3 ace who crushes imperfect out-of-system sets from any position.', [10, 9, 9, 7, 8, 8], [9, 8, 8, 6, 10, 8]),
    mkPlayer('hq-mami', 'mujinazaka', 'Nozomu Mami', 2, 'MB', '3rd Year', '190.4 cm', 'Position Estimated', 'Formidable twin-tower middle shutting down quick attacks through the center.', [8, 8, 8, 7, 7, 8], [7, 5, 6, 4, 8, 9]),
    mkPlayer('hq-unnan', 'mujinazaka', 'Keisuke Unnan', 4, 'MB', '3rd Year', '190.3 cm', 'Position Estimated', 'Partner twin-tower middle matching Mami’s height and synchronized seams.', [8, 8, 8, 7, 7, 8], [7, 5, 6, 4, 8, 9]),
    mkPlayer('hq-ezota', 'mujinazaka', 'Naoharu Ezota', 7, 'OPP', '2nd Year', '182.2 cm', 'Position Estimated', 'Solid right-side attacker supporting Kiryu and blocking pin hitters.', [7, 7, 8, 7, 7, 7], [7, 7, 7, 6, 8, 7]),
    mkPlayer('hq-usuri', 'mujinazaka', 'Michiru Usuri', 9, 'S', '2nd Year', '182.2 cm', 'Position Estimated', 'Observant tactical setter who targets opposing weaknesses with sly placement.', [6, 7, 8, 7, 8, 9], [8, 7, 7, 9, 7, 7]),
    mkPlayer('hq-hondo', 'mujinazaka', 'Subaru Hondo', 10, 'OH', '2nd Year', '179.2 cm', 'Position Estimated', 'Reliable secondary wing hitter handling serve-receive and cover plays.', [7, 7, 8, 7, 7, 8], [7, 8, 8, 6, 7, 7]),
    mkPlayer('hq-bishin', 'mujinazaka', 'Haruma Bishin', 13, 'L', '2nd Year', '172.0 cm', 'Position Estimated', 'Fearless libero patrolling the backcourt behind Mujinazaka’s twin towers.', [5, 7, 9, 9, 9, 8], [5, 9, 9, 7, 4, 2]),

    // 11. NOHEBI ACADEMY (8)
    mkPlayer('hq-daisho', 'nohebi', 'Suguru Daisho', 1, 'OH', '3rd Year', '178.6 cm', 'Canon Adapted', 'Clever Tokyo captain specializing in smart block-outs, feints, and court IQ.', [6, 7, 8, 7, 8, 9], [8, 8, 8, 7, 8, 7]),
    mkPlayer('hq-takachiho', 'nohebi', 'Yoshiya Takachiho', 2, 'OPP', '3rd Year', '175.2 cm', 'Position Estimated', 'Crafty opposite supporting Nohebi’s persistent defensive net coverage.', [6, 7, 8, 7, 8, 8], [7, 7, 8, 6, 7, 7]),
    mkPlayer('hq-numai', 'nohebi', 'Kazuma Numai', 4, 'OH', '3rd Year', '178.8 cm', 'Position Estimated', 'Heavy-hitting ace and fierce jump server returning at full strength.', [8, 8, 8, 7, 7, 7], [9, 7, 7, 5, 8, 7]),
    mkPlayer('hq-hiroo', 'nohebi', 'Koji Hiroo', 5, 'MB', '3rd Year', '185.5 cm', 'Position Estimated', 'Persistent middle blocker closing seams and annoying opposing setters.', [7, 8, 8, 7, 7, 8], [7, 5, 6, 5, 7, 8]),
    mkPlayer('hq-sakishima', 'nohebi', 'Isumi Sakishima', 7, 'S', '3rd Year', '174.3 cm', 'Position Estimated', 'Calm setter orchestrating sly deceptive dumps and smart pin releases.', [6, 6, 8, 7, 8, 8], [7, 7, 7, 8, 6, 7]),
    mkPlayer('hq-akama', 'nohebi', 'So Akama', 8, 'L', '2nd Year', '172.3 cm', 'Position Estimated', 'Slippery libero extending long defensive rallies against Tokyo rivals.', [4, 7, 9, 8, 9, 8], [5, 8, 9, 7, 4, 2]),
    mkPlayer('hq-seguro', 'nohebi', 'Akihiko Seguro', 10, 'MB', '2nd Year', '186.7 cm', 'Position Estimated', 'Tall middle blocker pairing with Hiroo to contest center quicks.', [7, 8, 7, 7, 7, 7], [6, 5, 6, 4, 7, 8]),
    mkPlayer('hq-kuguri', 'nohebi', 'Naoyasu Kuguri', 12, 'OH', '1st Year', '180.6 cm', 'Canon Adapted', 'Deceptive rookie wing whose uniform swing hides sharp cut-back spikes.', [7, 7, 8, 7, 8, 8], [7, 8, 8, 6, 8, 7]),

    // 12. JOHZENJI HIGH (7)
    mkPlayer('hq-terushima', 'johzenji', 'Yuji Terushima', 1, 'OH', '2nd Year', '177.2 cm', 'Canon Adapted', 'Wild, acrobatic captain turning chaotic scrambled balls into surprise attacks.', [7, 8, 9, 8, 9, 7], [8, 7, 7, 7, 8, 7]),
    mkPlayer('hq-bobata', 'johzenji', 'Kazuma Bobata', 2, 'MB', '2nd Year', '185.9 cm', 'Position Estimated', 'Athletic middle thriving on spontaneous synchronized attacks from anywhere.', [7, 8, 8, 7, 7, 6], [6, 6, 6, 5, 7, 8]),
    mkPlayer('hq-futamata', 'johzenji', 'Takeharu Futamata', 3, 'S', '2nd Year', '178.5 cm', 'Position Estimated', 'Playful setter fearless about diving into improvised five-man attacks.', [6, 7, 8, 8, 8, 7], [7, 7, 8, 8, 6, 7]),
    mkPlayer('hq-higashiyama', 'johzenji', 'Katsumichi Higashiyama', 4, 'OH', '2nd Year', '175.5 cm', 'Position Estimated', 'Energetic wing spiker comfortable swinging out of wild transition setups.', [7, 7, 8, 8, 8, 6], [7, 7, 7, 6, 7, 6]),
    mkPlayer('hq-numajiri', 'johzenji', 'Rintaro Numajiri', 7, 'OPP', '2nd Year', '176.8 cm', 'Position Estimated', 'Freewheeling right-side attacker joining Johzenji’s back-row blitzes.', [7, 7, 8, 7, 7, 6], [7, 6, 7, 6, 7, 7]),
    mkPlayer('hq-izaka', 'johzenji', 'Nobuyoshi Izaka', 9, 'MB', '2nd Year', '186.2 cm', 'Position Estimated', 'Long-limbed middle contributing chaotic energy at the net.', [7, 8, 8, 7, 7, 6], [6, 5, 6, 4, 7, 8]),
    mkPlayer('hq-tsuchiyu', 'johzenji', 'Arata Tsuchiyu', 11, 'L', '2nd Year', '168.5 cm', 'Position Estimated', 'Scrappy libero keeping impossible ricochets alive during Johzenji scrambles.', [4, 7, 8, 8, 9, 7], [5, 7, 8, 7, 4, 2]),

    // 13. WAKUTANI MINAMI HIGH (7)
    mkPlayer('hq-nakashima', 'wakunan', 'Takeru Nakashima', 1, 'OH', '3rd Year', '173.4 cm', 'Canon Adapted', 'Master of tooling the block—Miyagi’s closest heir to the original Little Giant.', [6, 8, 8, 8, 9, 9], [8, 8, 8, 7, 9, 6]),
    mkPlayer('hq-kawatabi', 'wakunan', 'Shunki Kawatabi', 2, 'OPP', '3rd Year', '174.2 cm', 'Position Estimated', 'Springy right-side spiker backing up Nakashima’s high-tempo offense.', [7, 8, 8, 8, 8, 7], [7, 7, 8, 6, 8, 7]),
    mkPlayer('hq-shiroishi', 'wakunan', 'Yuki Shiroishi', 4, 'OH', '3rd Year', '177.2 cm', 'Position Estimated', 'Steady passing wing anchored in Wakunan’s tenacious floor defense.', [7, 7, 8, 7, 7, 8], [7, 8, 8, 6, 7, 7]),
    mkPlayer('hq-hanayama', 'wakunan', 'Kazumasa Hanayama', 5, 'S', '3rd Year', '176.6 cm', 'Position Estimated', 'Reliable setter keeping Wakunan’s balanced multi-hitter tempo crisp.', [6, 6, 8, 7, 8, 8], [7, 7, 8, 8, 6, 7]),
    mkPlayer('hq-naruko', 'wakunan', 'Teppei Naruko', 8, 'MB', '3rd Year', '184.7 cm', 'Position Estimated', 'Hardworking middle blocker holding down the center wall.', [7, 7, 8, 7, 7, 7], [6, 5, 6, 4, 7, 8]),
    mkPlayer('hq-matsushima', 'wakunan', 'Toru Matsushima', 10, 'MB', '1st Year', '186.2 cm', 'Position Estimated', 'Tall first-year middle offering fresh vertical presence at the net.', [7, 8, 7, 7, 6, 6], [6, 5, 6, 4, 7, 8]),
    mkPlayer('hq-akiu', 'wakunan', 'Kazuki Akiu', 11, 'L', '2nd Year', '172.5 cm', 'Position Estimated', 'Tenacious libero extending long defensive rallies against Miyagi elites.', [4, 7, 9, 8, 9, 8], [5, 8, 9, 7, 4, 2]),

    // 14. TSUBAKIHARA ACADEMY (7)
    mkPlayer('hq-maruyama', 'tsubakihara', 'Kazuki Maruyama', 1, 'OH', '3rd Year', '177.8 cm', 'Position Estimated', 'Balanced wing spiker trusted for serve-receive and clean shot variety.', [7, 7, 8, 7, 8, 8], [7, 8, 8, 6, 8, 7]),
    mkPlayer('hq-echigo', 'tsubakihara', 'Sakae Echigo', 2, 'S', '3rd Year', '183.2 cm', 'Position Estimated', 'Tall captain setter keeping Nationals poise across tight opening sets.', [7, 7, 8, 7, 8, 8], [8, 7, 7, 8, 7, 8]),
    mkPlayer('hq-tsukioka', 'tsubakihara', 'Chiharu Tsukioka', 3, 'OH', '3rd Year', '179.4 cm', 'Position Estimated', 'Steady outside hitter rounding out Tsubakihara’s disciplined defense.', [7, 7, 8, 7, 7, 7], [7, 8, 8, 6, 7, 7]),
    mkPlayer('hq-teradomari', 'tsubakihara', 'Motoki Teradomari', 4, 'OH', '3rd Year', '190.5 cm', 'Canon Adapted', 'Towering Nationals ace firing heavy high-angle swings over blockers.', [9, 8, 8, 7, 7, 7], [8, 7, 7, 5, 9, 8]),
    mkPlayer('hq-iwamuro', 'tsubakihara', 'Daiki Iwamuro', 6, 'MB', '2nd Year', '185.8 cm', 'Position Estimated', 'Disciplined middle blocker contesting center quicks at Nationals.', [7, 8, 7, 7, 7, 7], [6, 5, 6, 4, 7, 8]),
    mkPlayer('hq-himekawa', 'tsubakihara', 'Aoi Himekawa', 8, 'OH', '1st Year', '173.2 cm', 'Canon Adapted', 'Specialist ceiling-serve pinch server breaking opposing receive rhythms.', [5, 6, 7, 7, 8, 8], [9, 7, 7, 6, 6, 6]),
    mkPlayer('hq-atema', 'tsubakihara', 'Yoshitomo Atema', 12, 'L', '2nd Year', '169.8 cm', 'Position Estimated', 'Composed Nationals libero handling high-velocity jump serves.', [4, 7, 8, 8, 9, 8], [5, 8, 9, 7, 4, 2]),

    // 15. SARUKAWA TECH HIGH (7)
    mkPlayer('hq-shiramine', 'sarukawa', 'Itaru Shiramine', 1, 'S', '3rd Year', '175.4 cm', 'Position Estimated', 'Gritty captain setter trained in exhausting Nekoma-style ball retention.', [6, 6, 9, 8, 8, 9], [7, 7, 8, 8, 6, 7]),
    mkPlayer('hq-wakura', 'sarukawa', 'Hisahiko Wakura', 3, 'MB', '3rd Year', '185.2 cm', 'Position Estimated', 'Tough middle blocker guiding attacks straight into Sarukawa’s floor traps.', [7, 7, 9, 7, 7, 8], [7, 6, 7, 5, 7, 8]),
    mkPlayer('hq-kanazawa', 'sarukawa', 'Iori Kanazawa', 4, 'OH', '3rd Year', '180.5 cm', 'Position Estimated', 'Relentless wing spiker built for marathon 30-second rallies.', [7, 7, 9, 7, 8, 8], [7, 8, 9, 6, 8, 7]),
    mkPlayer('hq-shiga', 'sarukawa', 'Tomonari Shiga', 8, 'MB', '2nd Year', '183.7 cm', 'Position Estimated', 'Persistent middle supporting Sarukawa’s disciplined cover system.', [7, 7, 8, 7, 7, 7], [6, 6, 7, 4, 7, 8]),
    mkPlayer('hq-wajima', 'sarukawa', 'Tomokazu Wajima', 9, 'OPP', '2nd Year', '177.8 cm', 'Position Estimated', 'Durable opposite keeping ball-control standards high in long sets.', [7, 7, 9, 7, 8, 8], [7, 8, 8, 6, 7, 7]),
    mkPlayer('hq-fukatani', 'sarukawa', 'Kenro Fukatani', 10, 'OH', '2nd Year', '178.0 cm', 'Position Estimated', 'Hardworking wing focused on sharp tip coverage and error-free swings.', [7, 7, 9, 7, 7, 7], [7, 8, 8, 6, 7, 7]),
    mkPlayer('hq-yamashiro', 'sarukawa', 'Soji Yamashiro', 12, 'L', '2nd Year', '169.5 cm', 'Position Estimated', 'Tireless libero anchoring Sarukawa’s floor-defense philosophy.', [4, 7, 9, 8, 9, 8], [5, 9, 9, 7, 4, 2]),

    // 16. KAKUGAWA HIGH (7)
    mkPlayer('hq-nurukawa', 'kakugawa', 'Yoshiaki Nurukawa', 1, 'MB', '2nd Year', '182.3 cm', 'Position Estimated', 'Disciplined captain middle anchoring Kakugawa around their two-meter ace.', [7, 7, 8, 7, 7, 7], [7, 5, 6, 5, 7, 8]),
    mkPlayer('hq-makado', 'kakugawa', 'Eiji Makado', 3, 'MB', '2nd Year', '180.1 cm', 'Position Estimated', 'Hardworking middle covering seams and supporting Hyakuzawa.', [7, 7, 7, 7, 7, 7], [6, 5, 6, 4, 7, 7]),
    mkPlayer('hq-asamushi', 'kakugawa', 'Kaito Asamushi', 4, 'OH', '2nd Year', '178.2 cm', 'Position Estimated', 'Steady passing wing taking on heavy serve-receive load.', [6, 7, 8, 7, 7, 7], [7, 8, 7, 6, 7, 7]),
    mkPlayer('hq-komaki-y', 'kakugawa', 'Yuzuru Komaki', 5, 'S', '2nd Year', '172.3 cm', 'Position Estimated', 'Captain-minded setter feeding high, hittable balls to Hyakuzawa.', [5, 6, 8, 7, 7, 8], [7, 7, 7, 8, 6, 6]),
    mkPlayer('hq-inagaki', 'kakugawa', 'Isao Inagaki', 7, 'OPP', '2nd Year', '176.4 cm', 'Position Estimated', 'Supportive right-side hitter focused on defense and transition cover.', [6, 6, 7, 7, 7, 7], [6, 7, 7, 6, 7, 7]),
    mkPlayer('hq-hyakuzawa', 'kakugawa', 'Yudai Hyakuzawa', 9, 'OH', '1st Year', '201.2 cm', 'Canon Adapted', '201 cm first-year tower hitting over blocks on pure height alone.', [9, 8, 7, 6, 5, 6], [6, 4, 5, 4, 9, 9]),
    mkPlayer('hq-minamida', 'kakugawa', 'Taishi Minamida', 12, 'L', '2nd Year', '161.8 cm', 'Position Estimated', 'Agile libero picking up tips dropped underneath Kakugawa’s tall wall.', [4, 6, 8, 8, 8, 7], [5, 8, 8, 7, 3, 2]),

    // 17. SHINZEN HIGH (6)
    mkPlayer('hq-ogano', 'shinzen', 'Daiki Ogano', 1, 'OH', '3rd Year', '179.5 cm', 'Position Estimated', 'Captain leading Shinzen’s multi-hitter synchronized combination attacks.', [7, 7, 8, 7, 8, 8], [7, 8, 8, 6, 8, 7]),
    mkPlayer('hq-naguri', 'shinzen', 'Shota Naguri', 3, 'S', '3rd Year', '176.2 cm', 'Position Estimated', 'Tempo setter orchestrating Shinzen’s deceptive four-person approaches.', [6, 6, 8, 7, 8, 8], [7, 7, 7, 8, 6, 7]),
    mkPlayer('hq-shimafu', 'shinzen', 'Noriaki Shimafu', 6, 'OH', '2nd Year', '178.1 cm', 'Position Estimated', 'Fast-approaching wing blending cleanly into synchronized combo plays.', [7, 7, 7, 8, 7, 7], [7, 7, 7, 6, 7, 7]),
    mkPlayer('hq-chigaya', 'shinzen', 'Eikichi Chigaya', 7, 'MB', '1st Year', '193.2 cm', 'Position Estimated', 'Left-handed 193 cm National Youth Camp middle blocker.', [8, 8, 8, 7, 7, 8], [7, 5, 6, 5, 8, 9]),
    mkPlayer('hq-kodama', 'shinzen', 'Masaru Kodama', 8, 'OPP', '2nd Year', '177.4 cm', 'Position Estimated', 'Quick-hitting opposite creating traffic for blockers in transition.', [7, 7, 7, 7, 7, 7], [7, 7, 7, 6, 7, 7]),
    mkPlayer('hq-yoshikawa', 'shinzen', 'Kazutaka Yoshikawa', 12, 'L', '2nd Year', '169.0 cm', 'Position Estimated', 'Steady camp libero feeding fast first balls into Shinzen’s combos.', [4, 7, 8, 8, 8, 8], [5, 8, 8, 7, 4, 2]),

    // 18. UBUGAWA HIGH (6)
    mkPlayer('hq-gora', 'ubugawa', 'Masaki Gora', 1, 'OH', '3rd Year', '185.4 cm', 'Position Estimated', 'Captain leading Ubugawa’s aggressive jump-serve and high-block identity.', [9, 8, 8, 7, 7, 7], [9, 7, 7, 5, 8, 8]),
    mkPlayer('hq-ashiya', 'ubugawa', 'Yohei Ashiya', 2, 'MB', '3rd Year', '186.1 cm', 'Position Estimated', 'Powerful middle blocker anchoring Ubugawa’s front-row press.', [8, 8, 7, 7, 7, 7], [7, 5, 6, 4, 8, 8]),
    mkPlayer('hq-nanasawa', 'ubugawa', 'Kengo Nanasawa', 4, 'OPP', '3rd Year', '181.2 cm', 'Position Estimated', 'Aggressive right-side server and heavy swing option.', [8, 7, 7, 7, 7, 7], [8, 6, 7, 5, 8, 7]),
    mkPlayer('hq-sengoku', 'ubugawa', 'Shingo Sengoku', 5, 'S', '2nd Year', '177.0 cm', 'Position Estimated', 'Setter coordinating high-ball pins after Ubugawa’s serve pressure.', [6, 7, 7, 7, 7, 7], [7, 7, 7, 8, 6, 7]),
    mkPlayer('hq-isehara', 'ubugawa', 'Yuji Isehara', 7, 'OH', '2nd Year', '179.0 cm', 'Position Estimated', 'Hard-swinging wing supporting Ubugawa’s serve-first mentality.', [7, 7, 7, 7, 7, 7], [8, 7, 7, 5, 7, 7]),
    mkPlayer('hq-nakagawa', 'ubugawa', 'Toshimi Nakagawa', 12, 'L', '2nd Year', '170.5 cm', 'Position Estimated', 'Reliable camp libero anchoring back-row coverage.', [4, 7, 8, 8, 8, 8], [5, 8, 8, 7, 4, 2]),

    // 19. OHGIMINAMI HIGH (7)
    mkPlayer('hq-towada', 'ohgiminami', 'Yoshiki Towada', 1, 'OH', '2nd Year', '182.1 cm', 'Position Estimated', 'Hot-blooded captain rallying Ohgiminami to fight through every set.', [7, 7, 7, 7, 7, 6], [7, 7, 7, 5, 7, 7]),
    mkPlayer('hq-karamatsu', 'ohgiminami', 'Takumi Karamatsu', 2, 'OPP', '2nd Year', '176.2 cm', 'Position Estimated', 'Persistent right-side hitter keeping rallies alive.', [7, 7, 7, 7, 7, 6], [6, 6, 7, 5, 7, 6]),
    mkPlayer('hq-tazawa', 'ohgiminami', 'Yuki Tazawa', 4, 'OH', '2nd Year', '178.4 cm', 'Position Estimated', 'Energetic wing spiker bringing grit to Ohgiminami’s offense.', [7, 7, 7, 7, 7, 6], [6, 7, 7, 5, 7, 6]),
    mkPlayer('hq-moritake', 'ohgiminami', 'Ayumu Moritake', 5, 'MB', '2nd Year', '185.0 cm', 'Position Estimated', 'Center blocker stepping up into starting varsity duties.', [7, 7, 7, 6, 6, 6], [6, 5, 6, 4, 7, 7]),
    mkPlayer('hq-oyasu', 'ohgiminami', 'Soma Oyasu', 7, 'MB', '2nd Year', '183.4 cm', 'Position Estimated', 'Middle blocker hustling laterally to contest pin swings.', [6, 7, 7, 6, 6, 6], [6, 5, 6, 4, 6, 7]),
    mkPlayer('hq-natsuse', 'ohgiminami', 'Ibuki Natsuse', 11, 'S', '1st Year', '174.1 cm', 'Position Estimated', 'First-year setter gaining fast match composure.', [5, 6, 7, 7, 7, 7], [6, 6, 7, 7, 5, 6]),
    mkPlayer('hq-yokote', 'ohgiminami', 'Shun Yokote', 12, 'L', '2nd Year', '166.4 cm', 'Position Estimated', 'Determined libero fighting to keep every shank off the floor.', [4, 6, 8, 8, 8, 7], [5, 7, 8, 7, 3, 2]),

    // 20. TOKONAMI HIGH (6)
    mkPlayer('hq-komaki-h', 'tokonami', 'Hikaru Komaki', 1, 'MB', '3rd Year', '181.5 cm', 'Position Estimated', 'Captain holding Tokonami together with unwavering determination.', [7, 7, 7, 6, 6, 7], [6, 5, 6, 4, 7, 7]),
    mkPlayer('hq-ikejiri', 'tokonami', 'Hayato Ikejiri', 2, 'OH', '3rd Year', '177.2 cm', 'Canon Adapted', 'Heart-and-soul wing fighting for every last point in his final tournament.', [6, 6, 8, 7, 7, 7], [6, 7, 7, 6, 7, 6]),
    mkPlayer('hq-chaya', 'tokonami', 'Kazuma Chaya', 3, 'MB', '3rd Year', '180.4 cm', 'Position Estimated', 'Third-year middle contesting net plays with pure hustle.', [6, 7, 7, 6, 6, 6], [6, 5, 6, 4, 6, 7]),
    mkPlayer('hq-tamagawa', 'tokonami', 'Hiroki Tamagawa', 4, 'OPP', '3rd Year', '175.8 cm', 'Position Estimated', 'Opposite hitter pushing Tokonami through tough Miyagi qualifiers.', [6, 6, 7, 6, 7, 6], [6, 6, 7, 5, 7, 6]),
    mkPlayer('hq-haga', 'tokonami', 'Yoshiharu Haga', 5, 'S', '2nd Year', '173.4 cm', 'Position Estimated', 'Setter feeding steady high sets for Tokonami’s third-year seniors.', [5, 6, 7, 7, 7, 7], [6, 6, 7, 7, 5, 6]),
    mkPlayer('hq-shibuya', 'tokonami', 'Rikuto Shibuya', 12, 'L', '2nd Year', '167.2 cm', 'Position Estimated', 'Scrappy libero diving for everything in Tokonami’s back row.', [4, 6, 8, 7, 8, 7], [5, 7, 8, 6, 3, 2])
  ];

  var PLAYER_MAP = {};
  PLAYERS.forEach(function (p) {
    PLAYER_MAP[p.id] = p;
  });

  function getSchoolById(id) {
    return SCHOOL_MAP[id] || SCHOOLS[0];
  }

  function getPlayersBySchool(schoolId) {
    if (!schoolId || schoolId === 'ALL') return PLAYERS.slice();
    return PLAYERS.filter(function (p) {
      return p.schoolId === schoolId;
    });
  }

  function getPlayerById(id) {
    return PLAYER_MAP[id] || PLAYERS[0];
  }

  function getSchoolPalette(schoolId, theme) {
    var school = getSchoolById(schoolId);
    return theme === 'dark' ? school.colors.dark : school.colors.light;
  }

  global.KarasunoHaikyuu = {
    SCHOOLS: SCHOOLS,
    PLAYERS: PLAYERS,
    getSchoolById: getSchoolById,
    getPlayersBySchool: getPlayersBySchool,
    getPlayerById: getPlayerById,
    getSchoolPalette: getSchoolPalette
  };
})(window);
