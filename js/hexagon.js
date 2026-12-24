(function (global) {
  'use strict';

  function polarPoint(cx, cy, radius, index, total) {
    var angle = (-Math.PI / 2) + (index * (2 * Math.PI)) / total;
    return {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
      angle: angle
    };
  }

  function pointsString(points) {
    return points
      .map(function (pt) {
        return pt.x.toFixed(1) + ',' + pt.y.toFixed(1);
      })
      .join(' ');
  }

  function formatScore(num) {
    var n = Math.round(Number(num) * 10) / 10;
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }

  function getEncouragingRank(totalOutOf60) {
    if (totalOutOf60 >= 51) return { letter: 'S', label: 'Top Tier' };
    if (totalOutOf60 >= 45) return { letter: 'A', label: 'All-Around' };
    if (totalOutOf60 >= 38) return { letter: 'B+', label: 'Strong Core' };
    if (totalOutOf60 >= 30) return { letter: 'B', label: 'Steady' };
    return { letter: 'R', label: 'Developing' };
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Renders a theme-aware, team-palette-aware 6-axis Hexagon SVG on a 1–10 scale (no gradients or glow filters).
   */
  function renderHexagonSVG(options) {
    var axes = options.axes || [];
    var primaryStats = options.primaryStats || {};
    var primaryColor = options.primaryColor || 'var(--team-karasuno-ink)';
    var primaryFill = options.primaryFill || 'rgba(217, 107, 56, 0.15)';
    var secondaryStats = options.secondaryStats || null;
    var secondaryColor = options.secondaryColor || 'var(--team-aobajohsai-ink)';
    var secondaryFill = options.secondaryFill || 'rgba(36, 138, 128, 0.14)';
    var growthKeys = options.growthKeys || [];
    var compact = Boolean(options.compact);

    var width = compact ? 380 : 450;
    var height = compact ? 316 : 356;
    var cx = width / 2;
    var cy = height / 2 + 2;
    var maxR = compact ? 84 : 104;

    var rings = [2, 4, 6, 8, 10];
    var ringSvg = rings
      .map(function (rVal) {
        var r = (rVal / 10) * maxR;
        var pts = axes.map(function (_, idx) {
          return polarPoint(cx, cy, r, idx, 6);
        });
        var isOuter = rVal === 10;
        var stroke = isOuter ? 'var(--hex-ring-outer)' : 'var(--hex-ring-inner)';
        var fill = isOuter ? 'var(--hex-outer-fill)' : 'none';
        return (
          '<polygon points="' +
          pointsString(pts) +
          '" fill="' +
          fill +
          '" stroke="' +
          stroke +
          '" stroke-width="' +
          (isOuter ? '1.2' : '1') +
          '" />'
        );
      })
      .join('');

    var ringTicksSvg = [2, 4, 6, 8, 10]
      .map(function (rVal) {
        var y = cy - (rVal / 10) * maxR + 3;
        return (
          '<text x="' +
          (cx + 5).toFixed(1) +
          '" y="' +
          y.toFixed(1) +
          '" fill="var(--hex-tick)" font-size="10" font-weight="500" font-family="-apple-system, BlinkMacSystemFont, sans-serif">' +
          rVal +
          '</text>'
        );
      })
      .join('');

    var spokesSvg = axes
      .map(function (_, idx) {
        var outer = polarPoint(cx, cy, maxR, idx, 6);
        return (
          '<line x1="' +
          cx +
          '" y1="' +
          cy +
          '" x2="' +
          outer.x.toFixed(1) +
          '" y2="' +
          outer.y.toFixed(1) +
          '" stroke="var(--hex-ring-inner)" stroke-width="1" />'
        );
      })
      .join('');

    var secondarySvg = '';
    if (secondaryStats) {
      var secPts = axes.map(function (axis, idx) {
        var v = Math.max(0, Math.min(10, Number(secondaryStats[axis.key]) || 0));
        return polarPoint(cx, cy, (v / 10) * maxR, idx, 6);
      });
      secondarySvg =
        '<polygon points="' +
        pointsString(secPts) +
        '" fill="' +
        secondaryFill +
        '" stroke="' +
        secondaryColor +
        '" stroke-width="2" stroke-dasharray="4 3" stroke-linejoin="miter" />' +
        secPts
          .map(function (pt) {
            return (
              '<rect x="' +
              (pt.x - 2.5).toFixed(1) +
              '" y="' +
              (pt.y - 2.5).toFixed(1) +
              '" width="5" height="5" fill="' +
              secondaryColor +
              '" />'
            );
          })
          .join('');
    }

    var priPts = axes.map(function (axis, idx) {
      var v = Math.max(0, Math.min(10, Number(primaryStats[axis.key]) || 0));
      return polarPoint(cx, cy, (v / 10) * maxR, idx, 6);
    });

    var primarySvg =
      '<polygon points="' +
      pointsString(priPts) +
      '" fill="' +
      primaryFill +
      '" stroke="' +
      primaryColor +
      '" stroke-width="2.25" stroke-linejoin="miter" />' +
      priPts
        .map(function (pt, idx) {
          var isGrowth = growthKeys.indexOf(axes[idx].key) !== -1;
          var dotFill = isGrowth ? 'var(--accent-sky)' : primaryColor;
          return (
            '<rect x="' +
            (pt.x - 3).toFixed(1) +
            '" y="' +
            (pt.y - 3).toFixed(1) +
            '" width="6" height="6" fill="' +
            dotFill +
            '" stroke="var(--bg-card)" stroke-width="1.25" />'
          );
        })
        .join('');

    var labelOffset = compact ? 22 : 27;
    var labelsSvg = axes
      .map(function (axis, idx) {
        var pt = polarPoint(cx, cy, maxR + labelOffset, idx, 6);
        var val = Number(primaryStats[axis.key]) || 0;
        var secVal = secondaryStats ? Number(secondaryStats[axis.key]) || 0 : null;
        var isGrowth = growthKeys.indexOf(axis.key) !== -1;

        var anchor = 'middle';
        if (Math.cos(pt.angle) > 0.25) anchor = 'start';
        if (Math.cos(pt.angle) < -0.25) anchor = 'end';

        var yShift = 0;
        if (idx === 0) yShift = -6;
        if (idx === 3) yShift = 8;

        var labelColor = isGrowth ? 'var(--accent-sky)' : 'var(--text-primary)';
        var scoreColor = isGrowth ? 'var(--accent-sky)' : primaryColor;

        var secBadge =
          secVal !== null
            ? ' <tspan fill="' +
              secondaryColor +
              '" font-size="11.5" font-weight="500">/ ' +
              formatScore(secVal) +
              '</tspan>'
            : '';

        return (
          '<g class="hex-vertex-label">' +
          '<text x="' +
          pt.x.toFixed(1) +
          '" y="' +
          (pt.y + yShift - 4).toFixed(1) +
          '" text-anchor="' +
          anchor +
          '" fill="' +
          labelColor +
          '" font-size="' +
          (compact ? '12' : '13') +
          '" font-weight="600" font-family="-apple-system, BlinkMacSystemFont, sans-serif">' +
          escapeXml(axis.label) +
          '</text>' +
          '<text x="' +
          pt.x.toFixed(1) +
          '" y="' +
          (pt.y + yShift + 13).toFixed(1) +
          '" text-anchor="' +
          anchor +
          '" fill="' +
          scoreColor +
          '" font-size="' +
          (compact ? '12.5' : '13.5') +
          '" font-weight="600" font-family="-apple-system, BlinkMacSystemFont, sans-serif">' +
          formatScore(val) +
          secBadge +
          '</text>' +
          '</g>'
        );
      })
      .join('');

    return (
      '<svg class="eyecatch-hex-svg" viewBox="0 0 ' +
      width +
      ' ' +
      height +
      '" role="img" aria-label="1 to 10 skill hexagon">' +
      ringSvg +
      spokesSvg +
      ringTicksSvg +
      secondarySvg +
      primarySvg +
      labelsSvg +
      '</svg>'
    );
  }

  global.KarasunoHexagon = {
    renderHexagonSVG: renderHexagonSVG,
    getEncouragingRank: getEncouragingRank,
    formatScore: formatScore
  };
})(window);
