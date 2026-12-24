// Run via JavaScriptCore after loading haikyuu.js, data.js, and coaching.js
(function () {
  var state = window.KarasunoData.loadLeagueState();
  var D = window.KarasunoData;
  var HQ = window.KarasunoHaikyuu;
  var C = window.KarasunoCoaching;

  var payload = {
    haikyuu: {
      schools: HQ.SCHOOLS,
      players: HQ.PLAYERS
    },
    coaching: C.COACHING_LIBRARY,
    defaultLeague: {
      defaultState: state,
      teams: D.TEAM_LIST,
      lightPalettes: D.LIGHT_PALETTES,
      positions: D.POSITIONS,
      positionWeights: D.POSITION_WEIGHTS,
      rubrics: D.SELF_ASSESSMENT_RUBRICS,
      shoutoutTags: D.SHOUTOUT_TAGS,
      avatarPresets: D.AVATAR_PRESETS,
      bannerPresets: D.BANNER_PRESETS,
      bannerSwatches: D.BANNER_SWATCHES,
      reactionLabels: D.REACTION_LABELS,
      leagueSchedule: D.LEAGUE_SCHEDULE,
      physicalAxes: D.PHYSICAL_AXES,
      techniqueAxes: D.TECHNIQUE_AXES
    }
  };

  print(JSON.stringify(payload));
})();
