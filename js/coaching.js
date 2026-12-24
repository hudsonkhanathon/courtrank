(function (global) {
  'use strict';

  var COACHING_LIBRARY = {
    power: {
      focusTitle: 'Rotational Whip & Heavy Contact',
      encouragement: 'Power in volleyball isn’t brute muscle—like Hinata and Asahi learning shoulder separation, your hips and core create effortless whip speed.',
      coachingTips: [
        'Lead with your hip-to-shoulder torque: open your chest toward the setter before snapping forward.',
        'Keep your hitting elbow high and loose during the draw so your forearm whips like a towel.',
        'Contact slightly in front of your hitting shoulder and wrap your wrist over the top half of the ball.'
      ],
      microDrill: 'Wall Spike Snap: Stand 10 feet from a wall, toss high, open hips/shoulders, and drive topspin contact into the floor so it rebounds cleanly off the wall.',
      videos: [
        {
          platform: 'YouTube',
          creator: 'Elevate Yourself (Coach Donny)',
          title: 'How to Hit Harder Without Killing Your Shoulder',
          duration: '8:14',
          url: 'https://www.youtube.com/results?search_query=Elevate+Yourself+hit+harder+arm+swing+mechanics'
        },
        {
          platform: 'Instagram',
          creator: '@outofsystem',
          title: 'Hip-Shoulder Separation Cue for Heavy Swings',
          duration: '0:45',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20arm%20swing%20mechanics%20hip%20rotation'
        },
        {
          platform: 'TikTok',
          creator: '@coachdonny',
          title: '30-Second Wrist Snap & Torque Fix',
          duration: '0:34',
          url: 'https://www.tiktok.com/search?q=volleyball%20spike%20power%20torque%20tips'
        }
      ]
    },
    jumping: {
      focusTitle: 'Explosive Penultimate & Block Lift',
      encouragement: 'Every extra inch starts on the ground! Clean approach mechanics add real vertical reach long before raw leg strength catches up.',
      coachingTips: [
        'Lengthen your penultimate (second-to-last) step and drop your hips low before punching the floor.',
        'Swing both arms back violently on the penultimate stride so momentum pulls you upward on plant.',
        'Keep your block-step jump vertical—avoid drifting forward into the net tape.'
      ],
      microDrill: '3x6 Penultimate Approach Bounds: Practice 3-step approaches without a ball, freezing on your toe-heel plant to feel max upward rebound.',
      videos: [
        {
          platform: 'YouTube',
          creator: 'Project Pure Athlete',
          title: 'Fix Your 3-Step & 4-Step Volleyball Approach Vertical',
          duration: '9:30',
          url: 'https://www.youtube.com/results?search_query=volleyball+penultimate+step+vertical+jump+tutorial'
        },
        {
          platform: 'TikTok',
          creator: '@volleyballjump',
          title: 'Arm Swing Timing for Instant +3 Inch Touch',
          duration: '0:29',
          url: 'https://www.tiktok.com/search?q=volleyball%20approach%20arm%20swing%20jump%20higher'
        },
        {
          platform: 'Instagram',
          creator: '@reid.hall',
          title: 'Quick Ankle Stiffness & Plyo Warmup Before League',
          duration: '0:52',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20vertical%20jump%20plyometrics'
        }
      ]
    },
    stamina: {
      focusTitle: '3-Set Rally Engine & Recovery Breathing',
      encouragement: 'Like Karasuno running relentless synchronized attacks in Set 3, pacing your breath between points keeps your legs crisp when others fade.',
      coachingTips: [
        'Drop into a relaxed upright stance between whistles and take 2 slow nasal inhales to lower heart rate.',
        'Stay efficient in transition: take crisp direct lines back to base rather than jogging wide arcs.',
        'Use short 30-second court-sprint intervals after open gym to mirror real rally-rest ratios.'
      ],
      microDrill: '15-Second Rally Shuttles: Touch attack line, baseline, and net block jump for 20s on / 15s nasal-breathing recovery for 6 rounds.',
      videos: [
        {
          platform: 'YouTube',
          creator: 'Coach Chijo / Volleyball Conditioning',
          title: 'Match Stamina Conditioning That Mirrors Real Rallies',
          duration: '7:05',
          url: 'https://www.youtube.com/results?search_query=volleyball+stamina+conditioning+workout+drills'
        },
        {
          platform: 'Instagram',
          creator: '@volleyscience',
          title: 'Between-Point Breathing Reset for Set 3 Legs',
          duration: '0:38',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20conditioning%20stamina%20drills'
        },
        {
          platform: 'TikTok',
          creator: '@athletevolley',
          title: 'Stop Getting Winded Late in League Night',
          duration: '0:41',
          url: 'https://www.tiktok.com/search?q=volleyball%20endurance%20conditioning%20tips'
        }
      ]
    },
    speed: {
      focusTitle: 'First-Step Burst & Transition Peel',
      encouragement: 'Speed on the volleyball court is all about reading the first half-second and exploding out of a low athletic split-step.',
      coachingTips: [
        'Keep weight slightly on the balls of your feet—never flat-footed on your heels when a hitter loads.',
        'Turn and run with a genuine sprint stride when chasing deep tips instead of shuffling sideways.',
        'Peel off the net immediately after landing from a block so you’re ready to approach in tempo.'
      ],
      microDrill: 'Mirror Split-Step Reactions: Have a partner point left, right, short, or deep every 3 seconds and burst 3 hard steps out of your split-step.',
      videos: [
        {
          platform: 'YouTube',
          creator: 'Volleyball1on1',
          title: 'First-Step Acceleration & Transition Speed Drills',
          duration: '6:40',
          url: 'https://www.youtube.com/results?search_query=volleyball+first+step+speed+transition+drills'
        },
        {
          platform: 'TikTok',
          creator: '@libero.lab',
          title: 'Run Instead of Shuffle for Tips & Shanks',
          duration: '0:27',
          url: 'https://www.tiktok.com/search?q=volleyball%20speed%20first%20step%20split%20step'
        },
        {
          platform: 'Instagram',
          creator: '@todaysvolleyball',
          title: 'Explosive Pin Transition Footwork Breakdown',
          duration: '0:44',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20transition%20footwork%20speed'
        }
      ]
    },
    agility: {
      focusTitle: 'Micro-Step Adjustment & Body Control',
      encouragement: 'Great defenders and setters look smooth because they take tiny adjustment steps early instead of lunging late.',
      coachingTips: [
        'Use 2–3 quick chatter steps to get behind the ball before contacting a pass or set.',
        'Practice low-to-high hip control when rolling or sprawling so you bounce right back into play.',
        'Keep your head level while moving laterally—your eyes track the ball much cleaner.'
      ],
      microDrill: '4-Cone Star Touches: Shuffle/crossover to 4 cones around a center ball, always stopping balanced with shoulders square before moving to the next.',
      videos: [
        {
          platform: 'YouTube',
          creator: 'Coach Donny (Elevate Yourself)',
          title: 'Footwork & Agility Drills Every Volleyball Player Needs',
          duration: '8:55',
          url: 'https://www.youtube.com/results?search_query=volleyball+agility+footwork+drills+solo'
        },
        {
          platform: 'Instagram',
          creator: '@dustinwatten',
          title: 'Quiet Eyes & Micro-Adjustments Before Contact',
          duration: '0:49',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20footwork%20agility%20drills'
        },
        {
          platform: 'TikTok',
          creator: '@volleycoach',
          title: 'Smooth Roll & Instant Recovery Mechanics',
          duration: '0:33',
          url: 'https://www.tiktok.com/search?q=volleyball%20agility%20recovery%20roll%20drill'
        }
      ]
    },
    gameSense: {
      focusTitle: 'Court Vision, Reading & Seam IQ',
      encouragement: 'Kenma and Tsukishima prove you never need to be the loudest athlete to control a rally—seeing one beat ahead changes everything.',
      coachingTips: [
        'Watch the ball -> setter -> hitter in rhythm (Ball-Setter-Ball-Hitter), never locking onto the ball in mid-air only.',
        'Scan the opponent’s defense during warmups and while on the bench to spot shallow wings or slow transitions.',
        'Call out "Short!", "Deep!", "1-on-1!", or "Open line!" early so your teammates play faster.'
      ],
      microDrill: 'Bench Film / Open-Gym Callout: While waiting off-court, track only the opposing setter’s shoulders and whisper where the set goes before contact.',
      videos: [
        {
          platform: 'YouTube',
          creator: 'Gold Medal Squared / Coach Bryan',
          title: 'How to Read Hitters & Play Smarter Volleyball IQ',
          duration: '10:12',
          url: 'https://www.youtube.com/results?search_query=how+to+read+hitters+volleyball+court+iq'
        },
        {
          platform: 'TikTok',
          creator: '@volleyballiq',
          title: '3 Cues That Give Away Where the Setter Is Going',
          duration: '0:39',
          url: 'https://www.tiktok.com/search?q=volleyball%20how%20to%20read%20the%20setter'
        },
        {
          platform: 'Instagram',
          creator: '@betteratbeach',
          title: 'Reading Hitter Shoulder Angles Before the Swing',
          duration: '0:55',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20court%20iq%20reading%20hitters'
        }
      ]
    },
    serve: {
      focusTitle: 'Consistent Toss & Target Float/Topspin',
      encouragement: 'Yamaguchi’s pinch-serve arc says it all: a disciplined pre-serve routine and repeatable toss turn serving into your team’s best weapon.',
      coachingTips: [
        'Master one consistent toss height and spot in front of your hitting shoulder before adding velocity.',
        'For float serves, strike cleanly through the center valve with a stiff palm and stop your hand immediately.',
        'Aim for seams between two passers or deep corners rather than chasing highlight-reel speed every time.'
      ],
      microDrill: '10-Ball Target Ladder: Pick a mat or corner cone—must hit 4 in zone 1, then 4 in zone 5, before trying 2 aggressive short floats.',
      videos: [
        {
          platform: 'YouTube',
          creator: 'Elevate Yourself',
          title: 'How to Hit a Nasty Jump Float Serve Consistently',
          duration: '9:18',
          url: 'https://www.youtube.com/results?search_query=volleyball+jump+float+serve+tutorial+consistent'
        },
        {
          platform: 'TikTok',
          creator: '@servingspecialist',
          title: 'Fix Your Float Serve Toss in 20 Seconds',
          duration: '0:25',
          url: 'https://www.tiktok.com/search?q=volleyball%20float%20serve%20toss%20tips'
        },
        {
          platform: 'Instagram',
          creator: '@outofsystem',
          title: 'Serving Seams vs. Deep Corners Strategy',
          duration: '0:46',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20float%20serve%20mechanics'
        }
      ]
    },
    reception: {
      focusTitle: 'Quiet Platform & Early Angle Setup',
      encouragement: 'Serve-receive is the heartbeat of every offense. Even Daichi built his team’s freedom by mastering calm, repeatable angles.',
      coachingTips: [
        'Get your feet behind the ball early, then drop your hips and angle your platform toward target BEFORE contact.',
        'Avoid swinging your arms upward—let a steady, firm platform absorb fast serves or gently push slow floats.',
        'Face your chest toward the server while tilting only your shoulders/platform to direct the pass.'
      ],
      microDrill: 'Wall Angle & Target Cushion: Partner tosses or serves from 20ft; call "Short!" or "Deep!" aloud, form platform early, and pass into a target hoop.',
      videos: [
        {
          platform: 'YouTube',
          creator: 'Dustin Watten / No Easy Balls',
          title: 'Serve Receive Fundamentals: Angles, Feet & Quiet Arms',
          duration: '11:04',
          url: 'https://www.youtube.com/results?search_query=Dustin+Watten+serve+receive+volleyball+tips'
        },
        {
          platform: 'Instagram',
          creator: '@dustinwatten',
          title: 'Why Dropping Your Shoulders Fixes Shank Passes',
          duration: '0:48',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20serve%20receive%20platform%20angle'
        },
        {
          platform: 'TikTok',
          creator: '@liberomentality',
          title: 'Stop Swinging Your Platform on Float Serves',
          duration: '0:31',
          url: 'https://www.tiktok.com/search?q=volleyball%20serve%20receive%20tips%20platform'
        }
      ]
    },
    dig: {
      focusTitle: 'Stopped Balanced Base & High Defensive Arc',
      encouragement: 'Nishinoya’s secret isn’t reckless diving—it’s arriving early, stopping low, and popping the ball high enough for your team to reset.',
      coachingTips: [
        'Time your split-step so both feet are planted and wide the split-second the hitter swings.',
        'Keep your hands out in front of your knees so you can dig hard-driven spikes or pop up tips quickly.',
        'Aim your emergency digs high into the middle of the court (15–20ft apex) to buy your setter time.'
      ],
      microDrill: 'Pepper with Freeze-Split: During 2-person pepper, freeze low for half a beat right before your partner hits—focus on digging high to the center.',
      videos: [
        {
          platform: 'YouTube',
          creator: 'Elevate Yourself',
          title: 'How to Dig Hard-Driven Spikes Like a Libero',
          duration: '8:45',
          url: 'https://www.youtube.com/results?search_query=how+to+dig+hard+driven+spikes+volleyball'
        },
        {
          platform: 'TikTok',
          creator: '@liberolife',
          title: 'Split-Step Timing That Doubles Your Digs',
          duration: '0:28',
          url: 'https://www.tiktok.com/search?q=volleyball%20digging%20split%20step%20timing'
        },
        {
          platform: 'Instagram',
          creator: '@erikshoji',
          title: 'Hand Posture & High-Apex Emergency Saves',
          duration: '0:50',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20libero%20digging%20technique'
        }
      ]
    },
    setting: {
      focusTitle: 'Neutral Triangle Hands & Clean Tempo',
      encouragement: 'Great setting feels calm and repeatable. Whether you’re the main setter or covering an out-of-system 2-ball, clean hands help every hitter shine.',
      coachingTips: [
        'Beat the ball to the spot and square your hips/shoulders toward the left pin before releasing.',
        'Shape your hands like you’re holding a 2-liter bottle above your forehead—thumbs pointing back toward your eyes.',
        'Extend evenly through wrists and elbows on every set, even back-sets, so blockers can’t read you early.'
      ],
      microDrill: '50-Touch Wall Tempo: Rapid short wall sets followed by 1 high-arc set, keeping your wrists loose and zero spin on the release.',
      videos: [
        {
          platform: 'YouTube',
          creator: 'Setter Academy / Coach Donny',
          title: 'Hand Placement, Release & Zero-Spin Setting Mechanics',
          duration: '10:02',
          url: 'https://www.youtube.com/results?search_query=volleyball+setting+hand+position+clean+release+tutorial'
        },
        {
          platform: 'Instagram',
          creator: '@setterschool',
          title: 'Square Your Feet Before Every Back-Set',
          duration: '0:42',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20setting%20footwork%20backset'
        },
        {
          platform: 'TikTok',
          creator: '@settertips',
          title: 'How to Stop Getting Called for Double Contacts',
          duration: '0:35',
          url: 'https://www.tiktok.com/search?q=volleyball%20setting%20no%20spin%20double%20contact%20fix'
        }
      ]
    },
    spike: {
      focusTitle: 'Approach Patience, High Contact & Smart Shots',
      encouragement: 'You don’t have to bounce every ball straight down to score! Timing your approach late-and-fast lets you see the block and own the court.',
      coachingTips: [
        'Wait for the set to peak or show its trajectory before exploding—start slow, finish fast.',
        'Keep the ball slightly in front of your body so you can swing cross, down the line, or wipe high off hands.',
        'Always carry two shots in your pocket: your primary power swing and a calm deep corner roll/tip.'
      ],
      microDrill: 'Wait-Explode Self-Toss: Toss high like an out-of-system set, pause 1 full beat with knees bent, then explode through a fast 3-step approach.',
      videos: [
        {
          platform: 'YouTube',
          creator: 'Elevate Yourself',
          title: 'Hitting Timing & How to Tool / Wipe the Block',
          duration: '9:40',
          url: 'https://www.youtube.com/results?search_query=volleyball+hitting+timing+tooling+the+block'
        },
        {
          platform: 'TikTok',
          creator: '@hitteriq',
          title: 'Start Slow, Finish Fast: Fix Being Under the Ball',
          duration: '0:32',
          url: 'https://www.tiktok.com/search?q=volleyball%20spiking%20timing%20under%20the%20ball'
        },
        {
          platform: 'Instagram',
          creator: '@outofsystem',
          title: 'High Hands Wipe & Smart Roll Shot Placements',
          duration: '0:47',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20spiking%20smart%20shots%20wipe'
        }
      ]
    },
    block: {
      focusTitle: 'Eye-Sequence Read Blocking & Pressing Over',
      encouragement: 'Tsukishima’s whole glow-up was realizing a disciplined "soft block" and closing seams wins just as many rallies as a monster roof.',
      coachingTips: [
        'Follow Ball -> Setter -> Ball -> Hitter so you don’t jump early on middle fakes.',
        'Shrug your shoulders up toward your ears and press both hands aggressively OVER the net plane.',
        'Angle your outside hand slightly back into the court so pin hitters can’t easily tool off your pinky.'
      ],
      microDrill: 'Swing-Block Footwork Against Tape: Practice crossover + plant along the net without jumping into it, punching hands straight over a partner’s toss.',
      videos: [
        {
          platform: 'YouTube',
          creator: 'Volleyball Explained / Coach Donny',
          title: 'Read Blocking Footwork & How to Press Over the Net',
          duration: '8:30',
          url: 'https://www.youtube.com/results?search_query=volleyball+read+blocking+footwork+press+hands'
        },
        {
          platform: 'Instagram',
          creator: '@middleblockerlab',
          title: 'Stop Getting Tooled: Outside Hand Angle Cue',
          duration: '0:39',
          url: 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20blocking%20technique%20press%20over'
        },
        {
          platform: 'TikTok',
          creator: '@blockpartyvb',
          title: '3-Step Crossover to Close the Pin Seam Fast',
          duration: '0:29',
          url: 'https://www.tiktok.com/search?q=volleyball%20blocking%20crossover%20footwork'
        }
      ]
    }
  };

  function getPlayerGrowthPlan(player) {
    var Data = global.KarasunoData;
    var peer = Data.computePeerAverages(player);
    var weights = Data.POSITION_WEIGHTS[player.position] || Data.POSITION_WEIGHTS.OH;

    var allStats = [];
    Data.ALL_AXES.forEach(function (axis) {
      var group = Data.PHYSICAL_AXES.some(function (a) { return a.key === axis.key; }) ? 'physical' : 'technique';
      var selfVal = Number(player.selfStats[group][axis.key]) || 5;
      var peerVal = Number(peer[group][axis.key]) || selfVal;
      var weight = weights[axis.key] || 1;
      var delta = Math.round((peerVal - selfVal) * 10) / 10;

      // Priority prioritizes lower peer scores that matter for the player's position or general court floor
      var growthPriority = (10 - peerVal) * (0.65 + weight * 0.35);

      allStats.push({
        axis: axis,
        group: group,
        selfVal: selfVal,
        peerVal: peerVal,
        delta: delta,
        weight: weight,
        growthPriority: growthPriority,
        coaching: COACHING_LIBRARY[axis.key]
      });
    });

    var growthZones = allStats
      .slice()
      .sort(function (a, b) {
        return b.growthPriority - a.growthPriority;
      })
      .slice(0, 3);

    var hiddenWings = allStats
      .filter(function (item) {
        return item.delta >= 0.7;
      })
      .sort(function (a, b) {
        return b.delta - a.delta;
      });

    var topStrengths = allStats
      .slice()
      .sort(function (a, b) {
        return b.peerVal - a.peerVal;
      })
      .slice(0, 3);

    return {
      peer: peer,
      growthZones: growthZones,
      hiddenWings: hiddenWings,
      topStrengths: topStrengths,
      allStats: allStats
    };
  }

  global.KarasunoCoaching = {
    COACHING_LIBRARY: COACHING_LIBRARY,
    getPlayerGrowthPlan: getPlayerGrowthPlan
  };
})(window);
