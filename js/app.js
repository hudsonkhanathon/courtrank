(function (global) {
  'use strict';

  var boot = null;
  var localVideoUrls = {};
  var prevTabForAnim = null;

  var liveState = {
    lastStateRev: 0,
    connectedServerId: '',
    liveConnected: false,
    source: null,
    syncInFlight: false,
    pendingExternalSync: false
  };

  var ui = {
    activeTab: 'analysis', // 'analysis' | 'assess' | 'growth' | 'finance' | 'roster' | 'chat' | 'draft' | 'haikyuu'
    rosterFilterPos: 'ALL',
    rosterFilterTeam: 'ALL',
    rosterSearch: '',
    profileSection: 'overview', // 'overview' | 'clips' | 'focus'
    activeChannelId: 'ch-general',
    chatDraftClipId: '',
    hqSchoolFilter: 'karasuno',
    hqPosFilter: 'ALL',
    hqSearch: '',
    hqSection: 'overview', // 'overview' | 'breakdown'
    selectedHqPlayerId: 'hq-hinata',
    hqCompareEnabled: false,
    hqCompareTargetId: 'hq-hoshiumi',
    showTeamOverlay: true,
    showHaikyuuOverlay: false,
    showFocusHighlights: true,
    clipSkillFilter: 'all',
    assessGroup: 'physical', // 'physical' | 'technique'
    expandedRubricKey: 'power',
    growthPlatformFilter: 'All',
    growthFocusKey: null,
    draftFilterPos: 'ALL',
    draftSortBy: 'weighted',
    h2hLeftId: 'p-ren',
    h2hRightId: 'hq-oikawa',
    analysisData: null,
    analysisReport: null,
    analysisTier: '720p',
    analysisFocusSkill: 'all',
    analysisStudentName: 'Student Demo',
    analysisShowWireframe: true,
    analysisShowBalls: true,
    analysisShowAngles: true,
    analysisRubricCat: 'ALL',
    analysisLoading: false,
    analysisLocalVideoUrl: '',
    modal: null
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatScore(num) {
    var n = Math.round(Number(num) * 10) / 10;
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }

  function toHandle(name) {
    return (
      '@' +
      String(name || 'player')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '')
    );
  }

  function renderCheckSvg() {
    return '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.2 6.2L4.8 8.8L9.8 3.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  function renderSwitchButton(id, label, checked, extraClass, dataAttr) {
    return (
      '<button type="button"' +
      (id ? ' id="' + escapeHtml(id) + '"' : '') +
      ' class="ios-switch-btn ' +
      escapeHtml(extraClass || '') +
      '" role="switch" aria-checked="' +
      (checked ? 'true' : 'false') +
      '" ' +
      (dataAttr || '') +
      '>' +
      (label ? '<span class="ios-switch-label">' + escapeHtml(label) + '</span>' : '') +
      '<span class="ios-switch-track"><span class="ios-switch-thumb"></span></span>' +
      '</button>'
    );
  }

  function showToast(msg) {
    var root = document.getElementById('toastRoot');
    root.innerHTML = '<div class="toast">' + escapeHtml(msg) + '</div>';
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      root.innerHTML = '';
    }, 2800);
  }

  function api(method, path, body) {
    var opts = {
      method: method,
      headers: { 'Content-Type': 'application/json' }
    };
    if (body !== undefined && body !== null) {
      opts.body = JSON.stringify(body);
    }
    return global.fetch(path, opts).then(function (res) {
      return res.json().then(function (json) {
        if (!res.ok) {
          throw new Error(json && json.error ? json.error : 'Request failed');
        }
        if (json && json.state && boot) {
          boot.state = json.state;
        }
        if (json && json.stateRev != null) {
          liveState.lastStateRev = Math.max(liveState.lastStateRev, Number(json.stateRev) || 0);
        }
        if (json && json.live && json.live.serverId) {
          liveState.connectedServerId = String(json.live.serverId);
        }
        if (json && json.metrics && boot) {
          boot.metrics = json.metrics;
          updateMetricsBadge();
        }
        return json;
      });
    });
  }

  function updateMetricsBadge() {
    var el = document.getElementById('rustMetricsBadge');
    if (el && boot && boot.metrics) {
      var rss = Number(boot.metrics.rssMb || 0);
      var statusLabel = liveState.liveConnected ? 'Live' : 'Syncing';
      el.textContent = (rss > 0 ? 'Rust · ' + rss.toFixed(1) + ' MB' : 'Rust Core') + ' · ' + statusLabel;
      el.classList.toggle('is-live', liveState.liveConnected);
      el.classList.toggle('is-reconnecting', !liveState.liveConnected);
      el.title = 'Click to sync state with Rust Core';
    }
  }

  function saveLiveUiSnapshot() {
    try {
      global.sessionStorage.setItem(
        'courtrank_live_ui',
        JSON.stringify({
          activeTab: ui.activeTab,
          activeChannelId: ui.activeChannelId,
          selectedHqPlayerId: ui.selectedHqPlayerId,
          profileSection: ui.profileSection,
          hqSchoolFilter: ui.hqSchoolFilter
        })
      );
    } catch (e) {}
  }

  function restoreLiveUiSnapshot() {
    try {
      var raw = global.sessionStorage.getItem('courtrank_live_ui');
      if (!raw) return;
      global.sessionStorage.removeItem('courtrank_live_ui');
      var snap = JSON.parse(raw);
      if (!snap || typeof snap !== 'object') return;
      if (snap.activeTab) ui.activeTab = snap.activeTab;
      if (snap.activeChannelId) ui.activeChannelId = snap.activeChannelId;
      if (snap.selectedHqPlayerId) ui.selectedHqPlayerId = snap.selectedHqPlayerId;
      if (snap.profileSection) ui.profileSection = snap.profileSection;
      if (snap.hqSchoolFilter) ui.hqSchoolFilter = snap.hqSchoolFilter;
    } catch (e) {}
  }

  function captureFocusedInputState() {
    var active = document.activeElement;
    if (!active || !active.id) return null;
    if (
      active.id === 'chatMessageInput' ||
      active.id === 'rosterSearchInput' ||
      active.id === 'hqSearchInput'
    ) {
      return {
        id: active.id,
        value: active.value,
        start: typeof active.selectionStart === 'number' ? active.selectionStart : active.value.length,
        end: typeof active.selectionEnd === 'number' ? active.selectionEnd : active.value.length
      };
    }
    return null;
  }

  function restoreFocusedInputState(saved) {
    if (!saved) return;
    var el = document.getElementById(saved.id);
    if (!el) return;
    el.value = saved.value;
    try {
      el.focus({ preventScroll: true });
      el.setSelectionRange(saved.start, saved.end);
    } catch (e) {}
  }

  function syncStateFromServer(manual, sourceHint) {
    if (liveState.syncInFlight) {
      liveState.pendingExternalSync = true;
      return Promise.resolve();
    }
    liveState.syncInFlight = true;
    return api('GET', '/api/state')
      .then(function () {
        var focused = captureFocusedInputState();
        renderChrome();
        return renderMain().then(function () {
          restoreFocusedInputState(focused);
          if (manual) {
            showToast('Synced with Rust Core');
          } else if (sourceHint === 'disk') {
            showToast('Live synced external file edit');
          }
        });
      })
      .catch(function () {})
      .then(function () {
        liveState.syncInFlight = false;
        if (liveState.pendingExternalSync) {
          liveState.pendingExternalSync = false;
          syncStateFromServer(false, sourceHint);
        }
      });
  }

  function hotReloadStylesheet(rev) {
    var links = document.querySelectorAll('link[rel="stylesheet"]');
    for (var i = 0; i < links.length; i++) {
      var rawHref = links[i].getAttribute('href') || '';
      if (rawHref.indexOf('css/styles.css') !== -1) {
        links[i].setAttribute('href', 'css/styles.css?v=' + encodeURIComponent(String(rev || Date.now())));
      }
    }
    showToast('CSS live updated');
  }

  function connectLiveUpdater() {
    if (typeof global.EventSource !== 'function') return;
    if (liveState.source) {
      try {
        liveState.source.close();
      } catch (e) {}
    }

    var es = new global.EventSource('/api/events');
    liveState.source = es;

    es.addEventListener('hello', function (event) {
      var data = {};
      try {
        data = JSON.parse(event.data || '{}');
      } catch (e) {}

      if (
        liveState.connectedServerId &&
        data.serverId &&
        String(data.serverId) !== liveState.connectedServerId
      ) {
        saveLiveUiSnapshot();
        global.location.reload();
        return;
      }

      if (data.serverId) {
        liveState.connectedServerId = String(data.serverId);
      }
      liveState.liveConnected = true;
      updateMetricsBadge();

      if (data.stateRev != null && Number(data.stateRev) > liveState.lastStateRev) {
        syncStateFromServer(false, 'reconnect');
      }
    });

    es.addEventListener('state', function (event) {
      var data = {};
      try {
        data = JSON.parse(event.data || '{}');
      } catch (e) {}
      var nextRev = Number(data.rev || 0);
      if (nextRev > liveState.lastStateRev) {
        syncStateFromServer(false, data.source || 'api');
      }
    });

    es.addEventListener('asset', function (event) {
      var data = {};
      try {
        data = JSON.parse(event.data || '{}');
      } catch (e) {}
      if (data.kind === 'css') {
        hotReloadStylesheet(data.rev);
      } else if (data.kind === 'reload') {
        saveLiveUiSnapshot();
        global.location.reload();
      }
    });

    es.onerror = function () {
      liveState.liveConnected = false;
      updateMetricsBadge();
    };
  }

  function getPlayerById(id) {
    var list = (boot && boot.state && boot.state.players) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return list[0] || null;
  }

  function getActivePlayer() {
    return getPlayerById(boot.state.activePlayerId);
  }

  function getSelectedPlayer() {
    return getPlayerById(boot.state.selectedPlayerId);
  }

  function getPlayerTeam(playerId) {
    var teams = (boot && boot.state && boot.state.draftTeams) || [];
    for (var i = 0; i < teams.length; i++) {
      if ((teams[i].playerIds || []).indexOf(playerId) !== -1) {
        return teams[i];
      }
    }
    return null;
  }

  function getTeamPalette(teamKey) {
    var teams = boot.staticData.teams || [];
    var mode = boot.state.theme === 'dark' ? 'dark' : 'light';
    for (var i = 0; i < teams.length; i++) {
      if (teams[i].key === teamKey) return teams[i][mode];
    }
    return teams[0] ? teams[0][mode] : { stroke: '#E56324', fill: 'rgba(229,99,36,0.16)' };
  }

  function getActiveAccentPalette() {
    var pals = boot.staticData.lightPalettes || [];
    var key = boot.state.palette || 'karasuno';
    var mode = boot.state.theme === 'dark' ? 'dark' : 'light';
    for (var i = 0; i < pals.length; i++) {
      if (pals[i].key === key) return pals[i][mode];
    }
    return pals[0] ? pals[0][mode] : { stroke: '#E56324', fill: 'rgba(229,99,36,0.16)' };
  }

  function getAxisMeta(key) {
    var all = (boot.staticData.physicalAxes || []).concat(boot.staticData.techniqueAxes || []);
    for (var i = 0; i < all.length; i++) {
      if (all[i].key === key) return all[i];
    }
    return null;
  }

  function renderTeamPill(team) {
    if (!team) {
      return '<span class="team-pill team-pill-free">Free Agent</span>';
    }
    var key = team.teamKey || 'alpha';
    return (
      '<span class="team-pill team-pill-' +
      escapeHtml(key) +
      '"><span class="team-dot team-dot-' +
      escapeHtml(key) +
      '"></span>' +
      escapeHtml(team.name) +
      '</span>'
    );
  }

  function renderPlayerAvatarHtml(player, cls, inlineStyle, showHashPrefix) {
    var styleAttr = inlineStyle ? ' style="' + inlineStyle + '"' : '';
    if (player && player.avatarUrl) {
      return (
        '<div class="' +
        cls +
        ' avatar-has-img"' +
        styleAttr +
        '><img class="avatar-img" loading="lazy" decoding="async" src="' +
        escapeHtml(player.avatarUrl) +
        '" alt="' +
        escapeHtml(player.name) +
        '" /></div>'
      );
    }
    var txt = (showHashPrefix ? '#' : '') + (player ? player.jersey : '?');
    return '<div class="' + cls + ' tabular-nums"' + styleAttr + '>' + escapeHtml(txt) + '</div>';
  }

  function getPlayerBannerCss(player, fallbackColor) {
    if (player && player.bannerUrl) {
      return (
        'background-color:' +
        fallbackColor +
        ";background-image:url('" +
        escapeHtml(player.bannerUrl) +
        "');background-size:cover;background-position:center;"
      );
    }
    if (player && player.bannerColor) {
      return 'background-color:' + escapeHtml(player.bannerColor) + ';';
    }
    return 'background-color:' + fallbackColor + ';';
  }

  function compressImageFile(file, maxW, maxH, callback) {
    var reader = new global.FileReader();
    reader.onload = function (ev) {
      var img = new global.Image();
      img.onload = function () {
        var canvas = document.createElement('canvas');
        canvas.width = maxW;
        canvas.height = maxH;
        var ctx = canvas.getContext('2d');
        var scale = Math.max(maxW / img.width, maxH / img.height);
        var sw = img.width * scale;
        var sh = img.height * scale;
        var sx = (maxW - sw) / 2;
        var sy = (maxH - sh) / 2;
        ctx.fillStyle = '#181A22';
        ctx.fillRect(0, 0, maxW, maxH);
        ctx.drawImage(img, sx, sy, sw, sh);
        callback(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function applyTheme() {
    var theme = boot.state.theme === 'dark' ? 'dark' : 'light';
    var palette = boot.state.palette || 'karasuno';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-palette', palette);
    var themeSwitch = document.getElementById('themeSwitch');
    if (themeSwitch) {
      themeSwitch.setAttribute('aria-checked', theme === 'dark' ? 'true' : 'false');
    }
  }

  function closeMobileDrawer() {
    var rail = document.getElementById('leftRail');
    var bd = document.getElementById('mobileSettingsBackdrop');
    var btn = document.getElementById('mobileSettingsBtn');
    if (rail) rail.classList.remove('mobile-drawer-open');
    if (bd) bd.classList.remove('open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function renderChrome() {
    applyTheme();
    updateMetricsBadge();

    var select = document.getElementById('activePlayerSelect');
    if (select) {
      select.innerHTML = (boot.state.players || [])
        .map(function (p) {
          var sel = p.id === boot.state.activePlayerId ? ' selected' : '';
          return (
            '<option value="' +
            escapeHtml(p.id) +
            '"' +
            sel +
            '>#' +
            escapeHtml(p.jersey) +
            ' ' +
            escapeHtml(p.name) +
            ' (' +
            escapeHtml(p.position) +
            ')</option>'
          );
        })
        .join('');
    }

    var palSelect = document.getElementById('paletteSelect');
    if (palSelect) {
      palSelect.innerHTML = (boot.staticData.lightPalettes || [])
        .map(function (lp) {
          var sel = lp.key === (boot.state.palette || 'karasuno') ? ' selected' : '';
          return '<option value="' + escapeHtml(lp.key) + '"' + sel + '>' + escapeHtml(lp.label) + '</option>';
        })
        .join('');
    }

    var active = getActivePlayer();
    var dockJersey = document.getElementById('activeDockJersey');
    if (dockJersey && active) {
      if (active.avatarUrl) {
        dockJersey.classList.add('avatar-has-img');
        dockJersey.innerHTML =
          '<img class="avatar-img" src="' + escapeHtml(active.avatarUrl) + '" alt="' + escapeHtml(active.name) + '" />';
      } else {
        dockJersey.classList.remove('avatar-has-img');
        dockJersey.textContent = '#' + active.jersey;
      }
    }

    var captainSwitch = document.getElementById('captainSwitch');
    if (captainSwitch) {
      captainSwitch.setAttribute('aria-checked', boot.state.viewMode === 'captain' ? 'true' : 'false');
    }

    var tabBtns = document.querySelectorAll('.rail-nav-btn');
    for (var i = 0; i < tabBtns.length; i++) {
      var btn = tabBtns[i];
      btn.classList.toggle('active', btn.getAttribute('data-tab') === ui.activeTab);
    }
  }

  function captureScrollState() {
    var dir = document.querySelector('.directory-list');
    var chat = document.getElementById('chatFeedScroll');
    return {
      winY: global.scrollY || 0,
      dirTop: dir ? dir.scrollTop : 0,
      chatTop: chat ? chat.scrollTop : null
    };
  }

  function restoreScrollState(snap, scrollChatBottom) {
    if (!snap) return;
    var dir = document.querySelector('.directory-list');
    if (dir && snap.dirTop) dir.scrollTop = snap.dirTop;
    var chat = document.getElementById('chatFeedScroll');
    if (chat) {
      if (scrollChatBottom) {
        chat.scrollTop = chat.scrollHeight;
      } else if (snap.chatTop !== null) {
        chat.scrollTop = snap.chatTop;
      }
    }
    if (snap.winY) global.scrollTo(0, snap.winY);
  }

  function renderMain(options) {
    var opts = options || {};
    var root = document.getElementById('appRoot');
    var tabChanged = prevTabForAnim !== ui.activeTab;
    prevTabForAnim = ui.activeTab;
    var snap = captureScrollState();

    var p;
    if (ui.activeTab === 'roster') {
      p = renderRosterView().then(function () {
        restoreScrollState(snap, false);
      });
    } else if (ui.activeTab === 'chat') {
      root.innerHTML = renderChatView();
      bindChatEvents();
      restoreScrollState(snap, Boolean(opts.scrollChatBottom || tabChanged));
      p = Promise.resolve();
    } else if (ui.activeTab === 'haikyuu') {
      p = renderHaikyuuView().then(function () {
        restoreScrollState(snap, false);
      });
    } else if (ui.activeTab === 'assess') {
      root.innerHTML = renderAssessView();
      bindAssessEvents();
      restoreScrollState(snap, false);
      p = Promise.resolve();
    } else if (ui.activeTab === 'growth') {
      p = renderGrowthView().then(function () {
        restoreScrollState(snap, false);
      });
    } else if (ui.activeTab === 'draft') {
      p = renderDraftView().then(function () {
        restoreScrollState(snap, false);
      });
    } else if (ui.activeTab === 'analysis') {
      p = renderAnalysisView().then(function () {
        restoreScrollState(snap, false);
      });
    } else if (ui.activeTab === 'finance') {
      p = renderFinanceView().then(function () {
        restoreScrollState(snap, false);
      });
    } else {
      p = Promise.resolve();
    }

    if (tabChanged && root) {
      root.classList.remove('ios-view-enter');
      void root.offsetWidth;
      root.classList.add('ios-view-enter');
    }
    return p;
  }

  // =========================================================
  // SHARED COACHING CARD RENDERER & CHECKLIST EVENTS
  // =========================================================
  function renderGrowthCardHtml(item) {
    var c = item.coaching || {};
    var vids = (c.videos || []).filter(function (v) {
      return ui.growthPlatformFilter === 'All' || v.platform === ui.growthPlatformFilter;
    });
    var cueItems = (c.coachingTips || []).map(function (tip, idx) {
      return {
        id: item.axis.key + '-cue-' + idx,
        text: tip
      };
    });
    cueItems.push({
      id: item.axis.key + '-drill',
      text: 'Open Gym Drill: ' + (c.microDrill || '')
    });

    var checks = boot.state.completedChecks || {};
    var doneCount = cueItems.filter(function (ci) {
      return Boolean(checks[ci.id]);
    }).length;

    return (
      '<div class="growth-card">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">' +
      '<div>' +
      '<div style="font-size:16px;font-weight:700;letter-spacing:-0.015em;color:var(--text-primary);">' +
      escapeHtml(item.axis.label) +
      '</div>' +
      '<div style="font-size:12px;color:var(--text-muted);font-weight:500;">' +
      escapeHtml(c.focusTitle || '') +
      '</div>' +
      '</div>' +
      '<span class="rank-chip tabular-nums">' +
      formatScore(item.peerVal) +
      '/10 · ' +
      doneCount +
      '/' +
      cueItems.length +
      ' done</span>' +
      '</div>' +
      '<p style="margin:0;font-size:13px;color:var(--text-secondary);">' +
      escapeHtml(c.encouragement || '') +
      '</p>' +
      '<div class="check-list">' +
      cueItems
        .map(function (ci) {
          var isDone = Boolean(checks[ci.id]);
          return (
            '<button class="apple-check-item ' +
            (isDone ? 'is-checked' : '') +
            '" data-toggle-check="' +
            escapeHtml(ci.id) +
            '" type="button" role="checkbox" aria-checked="' +
            (isDone ? 'true' : 'false') +
            '">' +
            '<span class="apple-checkbox-box">' +
            (isDone ? renderCheckSvg() : '') +
            '</span>' +
            '<span class="' +
            (isDone ? 'apple-check-text-done' : '') +
            '">' +
            escapeHtml(ci.text) +
            '</span>' +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="field-label" style="margin-top:4px;">Video Drills</div>' +
      '<div class="video-link-list">' +
      (vids.length
        ? vids
            .map(function (v) {
              return (
                '<a class="video-link-card" href="' +
                escapeHtml(v.url) +
                '" target="_blank" rel="noopener noreferrer">' +
                '<div style="min-width:0;">' +
                '<div style="font-size:13px;font-weight:600;color:var(--text-primary);">' +
                escapeHtml(v.title) +
                '</div>' +
                '<div style="font-size:11.5px;color:var(--text-muted);">' +
                escapeHtml(v.creator) +
                ' · ' +
                escapeHtml(v.duration) +
                '</div>' +
                '</div>' +
                '<span class="platform-badge platform-' +
                escapeHtml(v.platform) +
                '">' +
                escapeHtml(v.platform) +
                '</span>' +
                '</a>'
              );
            })
            .join('')
        : '<div style="font-size:12.5px;color:var(--text-muted);">No videos under this platform filter.</div>') +
      '</div>' +
      '</div>'
    );
  }

  function bindChecklistEvents() {
    var btns = document.querySelectorAll('[data-toggle-check]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        var btn = this;
        var cid = btn.getAttribute('data-toggle-check');
        if (!boot.state.completedChecks) boot.state.completedChecks = {};
        var next = !boot.state.completedChecks[cid];
        boot.state.completedChecks[cid] = next;

        // Instant optimistic spring checkbox feedback (no full-page jump)
        btn.classList.toggle('is-checked', next);
        btn.setAttribute('aria-checked', next ? 'true' : 'false');
        var box = btn.querySelector('.apple-checkbox-box');
        if (box) box.innerHTML = next ? renderCheckSvg() : '';
        var txtSpan = btn.children[1];
        if (txtSpan) txtSpan.classList.toggle('apple-check-text-done', next);

        api('POST', '/api/checks/toggle', { checkId: cid }).catch(function (err) {
          showToast(err.message);
        });
      });
    }
  }

  // =========================================================
  // TAB 1: LEAGUE PLAYERS (RUST-COMPUTED ANALYTICS + SVG)
  // =========================================================
  function renderRosterDirectoryHtml(groups) {
    if (!groups || !groups.length) {
      return '<div style="padding:16px 12px;color:var(--text-muted);font-size:12.5px;">No players match this filter.</div>';
    }
    return groups
      .map(function (grp) {
        return (
          '<div class="discord-group-header">' +
          '<span>' +
          escapeHtml(grp.title) +
          '</span>' +
          '<span class="tabular-nums">' +
          grp.count +
          '</span>' +
          '</div>' +
          (grp.members || [])
            .map(function (m) {
              return (
                '<button class="member-row ' +
                (m.isSelected ? 'selected' : '') +
                '" data-select-player="' +
                escapeHtml(m.id) +
                '" type="button">' +
                '<div class="member-row-left">' +
                renderPlayerAvatarHtml(m, 'jersey-chip', '', false) +
                '<div style="min-width:0;flex:1;">' +
                '<div class="member-name">' +
                escapeHtml(m.name) +
                '</div>' +
                '<div class="member-sub">' +
                escapeHtml(m.position) +
                (m.isMe ? ' · You' : '') +
                '</div>' +
                '</div>' +
                '</div>' +
                '<div class="member-score tabular-nums">' +
                escapeHtml(m.scoreTag) +
                '</div>' +
                '</button>'
              );
            })
            .join('')
        );
      })
      .join('');
  }

  function fetchRosterData() {
    return api('POST', '/api/compute/roster', {
      filterTeam: ui.rosterFilterTeam,
      filterPos: ui.rosterFilterPos,
      search: ui.rosterSearch,
      showTeamOverlay: ui.showTeamOverlay,
      showHaikyuuOverlay: ui.showHaikyuuOverlay,
      showFocusHighlights: ui.showFocusHighlights,
      selectedPlayerId: boot.state.selectedPlayerId
    });
  }

  function renderRosterView() {
    return fetchRosterData().then(function (data) {
      if (ui.activeTab !== 'roster') return;
      var selected = data.selected;
      var isOwnProfile = Boolean(data.isOwnProfile);
      var showPeer = Boolean(data.showPeer);
      var selectedTeam = data.selectedTeam;
      var haikyuuMatch = data.haikyuuMatch || {};
      var hqChar = haikyuuMatch.character || {};
      var shoutouts = data.shoutouts || [];
      var growthPlan = data.growthPlan || { growthZones: [], hiddenWings: [] };
      var allClips = selected.highlights || [];
      var filteredClips = allClips.filter(function (c) {
        return ui.clipSkillFilter === 'all' || c.skill === ui.clipSkillFilter;
      });

      var activeSection = ui.profileSection || 'overview';
      if (activeSection === 'focus' && !isOwnProfile) {
        activeSection = 'overview';
      }

      var teams = boot.staticData.teams || [];
      var sidebarHtml =
        '<aside class="directory-pane">' +
        '<div class="directory-head">' +
        '<div class="directory-title-row">' +
        '<span class="directory-title">League Players</span>' +
        '<span class="directory-count tabular-nums" id="rosterFilteredCount">' +
        data.filteredCount +
        '</span>' +
        '</div>' +
        '<input id="rosterSearchInput" class="search-input" type="text" placeholder="Search name, #, position" value="' +
        escapeHtml(ui.rosterSearch) +
        '" />' +
        '<div class="filter-pills">' +
        '<button class="pill-btn ' +
        (ui.rosterFilterTeam === 'ALL' ? 'active' : '') +
        '" data-team-filter="ALL" type="button">All</button>' +
        teams
          .map(function (t) {
            var cls = ui.rosterFilterTeam === t.key ? 'pill-btn active' : 'pill-btn';
            return (
              '<button class="' +
              cls +
              '" data-team-filter="' +
              escapeHtml(t.key) +
              '" type="button">' +
              (ui.rosterFilterTeam === t.key
                ? ''
                : '<span class="team-dot team-dot-' + escapeHtml(t.key) + '" style="margin-right:5px;"></span>') +
              escapeHtml(t.name.replace('Court ', '')) +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="filter-pills">' +
        ['ALL', 'S', 'OH', 'OPP', 'MB', 'L']
          .map(function (pos) {
            var cls = ui.rosterFilterPos === pos ? 'pill-btn active' : 'pill-btn';
            return (
              '<button class="' +
              cls +
              '" data-pos-filter="' +
              pos +
              '" type="button">' +
              (pos === 'ALL' ? 'All Pos' : pos) +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '</div>' +
        '<div class="directory-list" id="rosterDirectoryList">' +
        renderRosterDirectoryHtml(data.groups) +
        '</div>' +
        '</aside>';

      var shoutoutHtml = shoutouts.length
        ? shoutouts
            .map(function (s) {
              return '<span class="shoutout-pill">' + escapeHtml(s.tag) + ' · ' + s.count + '</span>';
            })
            .join('')
        : '<span style="color:var(--text-muted);font-size:13px;">No endorsements yet.</span>';

      var hiddenWingsHtml = '';
      if (showPeer && (growthPlan.hiddenWings || []).length > 0) {
        hiddenWingsHtml =
          '<div style="margin-top:12px;">' +
          '<div class="field-label" style="margin-bottom:6px;color:var(--accent-sage);">Recognized Strengths · Rated higher by teammates</div>' +
          '<div class="tag-cloud" style="margin-top:0;">' +
          growthPlan.hiddenWings
            .map(function (hw) {
              return (
                '<span class="hidden-wing-pill">' +
                escapeHtml(hw.axis.label) +
                ': Self ' +
                formatScore(hw.selfVal) +
                ' / Team ' +
                formatScore(hw.peerVal) +
                '</span>'
              );
            })
            .join('') +
          '</div>' +
          '</div>';
      }

      var hqCompareShort = (hqChar.name || 'Match').split(' ').slice(-1)[0];
      var overviewSectionHtml =
        '<div class="overlay-toolbar">' +
        '<div class="legend-row">' +
        '<span><span class="legend-dot" style="background:' +
        escapeHtml(data.primaryColor) +
        ';"></span>' +
        escapeHtml(data.primaryLabel) +
        '</span>' +
        (data.hasSecondary
          ? '<span><span class="legend-dot" style="background:' +
            escapeHtml(data.secondaryColor) +
            ';"></span>' +
            escapeHtml(data.secondaryLabel) +
            '</span>'
          : '') +
        (data.hasGrowthHighlights
          ? '<span><span class="legend-dot" style="background:var(--accent-sky);"></span>Focus area</span>'
          : '') +
        '</div>' +
        '<div class="filter-pills">' +
        (showPeer
          ? renderSwitchButton(
              null,
              boot.state.viewMode === 'captain' ? 'Self Overlay' : 'Team Overlay',
              ui.showTeamOverlay,
              'ios-switch-teal',
              'data-toggle-overlay="team"'
            )
          : '') +
        renderSwitchButton(
          null,
          'Compare ' + hqCompareShort,
          ui.showHaikyuuOverlay,
          'ios-switch-teal',
          'data-toggle-overlay="haikyuu"'
        ) +
        (showPeer
          ? renderSwitchButton(
              null,
              'Focus Areas',
              ui.showFocusHighlights,
              'ios-switch-sky',
              'data-toggle-overlay="focus"'
            )
          : '') +
        '</div>' +
        '</div>' +
        '<div class="dual-hex-grid">' +
        '<div class="hex-panel">' +
        '<div class="hex-panel-header">' +
        '<div><div class="hex-panel-title">Physical</div><div class="hex-panel-sub">Athletic &amp; court movement · 1–10</div></div>' +
        '<div class="rank-chip tabular-nums">' +
        escapeHtml(data.physRank.letter) +
        ' · ' +
        formatScore(data.physTotal) +
        '/60</div>' +
        '</div>' +
        data.physSvg +
        '</div>' +
        '<div class="hex-panel">' +
        '<div class="hex-panel-header">' +
        '<div><div class="hex-panel-title">Technique</div><div class="hex-panel-sub">On-ball skill execution · 1–10</div></div>' +
        '<div class="rank-chip tabular-nums">' +
        escapeHtml(data.techRank.letter) +
        ' · ' +
        formatScore(data.techTotal) +
        '/60</div>' +
        '</div>' +
        data.techSvg +
        '</div>' +
        '</div>' +
        '<div class="split-grid">' +
        '<div class="sub-panel">' +
        '<div class="field-label">Closest Haikyuu!! Match</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:6px;">' +
        '<div style="font-size:16px;font-weight:700;letter-spacing:-0.015em;">' +
        escapeHtml(hqChar.name || '') +
        '</div>' +
        '<span class="pos-badge tabular-nums">' +
        escapeHtml(haikyuuMatch.similarityPct) +
        '% match</span>' +
        '</div>' +
        '<div style="font-size:12px;color:var(--accent-coral);font-weight:600;margin-top:2px;">' +
        escapeHtml(hqChar.school || '') +
        ' · ' +
        escapeHtml(hqChar.position || '') +
        '</div>' +
        '<p style="margin:6px 0 0;font-size:12.5px;color:var(--text-secondary);">' +
        escapeHtml(hqChar.tagline || '') +
        '</p>' +
        '</div>' +
        '<div class="sub-panel">' +
        '<div class="field-label">Teammate Endorsements</div>' +
        '<div class="tag-cloud">' +
        shoutoutHtml +
        '</div>' +
        hiddenWingsHtml +
        '</div>' +
        '</div>';

      var clipsSectionHtml =
        '<div>' +
        '<div class="section-head" style="margin-bottom:10px;">' +
        '<select id="clipSkillFilterSelect" class="select-apple" style="width:auto;" aria-label="Filter clips by skill">' +
        '<option value="all"' +
        (ui.clipSkillFilter === 'all' ? ' selected' : '') +
        '>All skills (' +
        allClips.length +
        ')</option>' +
        (boot.staticData.techniqueAxes || [])
          .map(function (ax) {
            return (
              '<option value="' +
              escapeHtml(ax.key) +
              '"' +
              (ui.clipSkillFilter === ax.key ? ' selected' : '') +
              '>' +
              escapeHtml(ax.label) +
              '</option>'
            );
          })
          .join('') +
        '</select>' +
        (isOwnProfile || boot.state.viewMode === 'captain'
          ? '<button class="btn btn-sm btn-primary" id="openAddClipBtn" type="button">+ Add Clip</button>'
          : '') +
        '</div>' +
        '<div class="ig-clips-grid">' +
        (filteredClips.length
          ? filteredClips
              .map(function (clip) {
                var sm = getAxisMeta(clip.skill);
                var isLocal = clip.platform === 'Local';
                return (
                  '<div class="ig-clip-tile">' +
                  '<div class="ig-clip-top">' +
                  '<span class="platform-badge platform-' +
                  escapeHtml(clip.platform) +
                  '">' +
                  escapeHtml(clip.platform) +
                  '</span>' +
                  '<span class="pos-badge">' +
                  escapeHtml(sm ? sm.label : clip.skill) +
                  '</span>' +
                  '</div>' +
                  '<div class="ig-clip-body">' +
                  '<div class="ig-clip-title">' +
                  escapeHtml(clip.title) +
                  '</div>' +
                  '<div class="ig-clip-note">' +
                  escapeHtml(clip.summary) +
                  '</div>' +
                  '</div>' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid var(--border-hairline);">' +
                  '<span class="tabular-nums" style="font-size:11.5px;color:var(--text-muted);">' +
                  escapeHtml(clip.duration || '0:20') +
                  '</span>' +
                  (isLocal
                    ? '<button class="btn btn-sm btn-sky" data-watch-local-clip="' +
                      escapeHtml(clip.id) +
                      '" type="button">Watch</button>'
                    : '<a class="btn btn-sm" href="' +
                      escapeHtml(clip.url) +
                      '" target="_blank" rel="noopener noreferrer">Open</a>') +
                  '</div>' +
                  '</div>'
                );
              })
              .join('')
          : '<div class="ig-clip-tile" style="justify-content:center;align-items:center;color:var(--text-muted);">No clips tagged under this skill.</div>') +
        (isOwnProfile || boot.state.viewMode === 'captain'
          ? '<button class="ig-clip-add-tile" id="addClipTileBtn" type="button">+ Upload or Link Clip</button>'
          : '') +
        '</div>' +
        '</div>';

      var focusSectionHtml = isOwnProfile
        ? '<div>' +
          '<div class="section-head" style="margin-bottom:10px;">' +
          '<span class="field-label">FOCUS AREAS FROM RECENT REVIEWS</span>' +
          '<button class="btn btn-sm btn-sky" id="goGrowthTabBtn" type="button">All 12 Skills</button>' +
          '</div>' +
          '<div class="growth-grid">' +
          (growthPlan.growthZones || []).map(renderGrowthCardHtml).join('') +
          '</div>' +
          '</div>'
        : '';

      var posInfo = (boot.staticData.positions || {})[selected.position] || { name: selected.position };
      var roleChipsHtml =
        '<div class="discord-roles-row">' +
        (selectedTeam
          ? '<span class="discord-role-chip"><span class="role-swatch" style="background:' +
            escapeHtml(getTeamPalette(selectedTeam.teamKey).stroke) +
            ';"></span>' +
            escapeHtml(selectedTeam.name) +
            '</span>'
          : '<span class="discord-role-chip"><span class="role-swatch" style="background:var(--text-muted);"></span>Free Agent</span>') +
        '<span class="discord-role-chip"><span class="role-swatch" style="background:var(--accent-lavender);"></span>' +
        escapeHtml(posInfo.name) +
        ' (' +
        escapeHtml(selected.position) +
        ')</span>' +
        '<span class="discord-role-chip"><span class="role-swatch" style="background:var(--accent-coral);"></span>Match: ' +
        escapeHtml(hqChar.name || '') +
        '</span>' +
        shoutouts
          .slice(0, 2)
          .map(function (s) {
            return (
              '<span class="discord-role-chip"><span class="role-swatch" style="background:var(--accent-sage);"></span>' +
              escapeHtml(s.tag) +
              ' (' +
              s.count +
              ')</span>'
            );
          })
          .join('') +
        '</div>';

      var canCustomize = isOwnProfile || boot.state.viewMode === 'captain';
      var bannerStyleStr = getPlayerBannerCss(selected, data.bannerFallback);

      var inspectorHtml =
        '<section class="profile-stage">' +
        '<div class="discord-banner" style="' +
        bannerStyleStr +
        '">' +
        (canCustomize
          ? '<button class="banner-edit-btn" id="openCustomizeBannerBtn" type="button">Edit Picture &amp; Background</button>'
          : '') +
        '<span class="discord-banner-tag">' +
        escapeHtml(selectedTeam ? selectedTeam.name.toUpperCase() : 'FREE AGENT') +
        (boot.state.viewMode === 'captain' ? ' · CAPTAIN VIEW' : '') +
        '</span>' +
        '</div>' +
        '<div class="profile-stage-inner">' +
        '<div class="discord-identity-bar">' +
        '<div class="discord-avatar-wrap">' +
        renderPlayerAvatarHtml(selected, 'discord-avatar-sq', '', true) +
        '<div>' +
        '<h1 class="profile-name">' +
        escapeHtml(selected.name) +
        (isOwnProfile ? ' <span class="you-badge" style="vertical-align:middle;margin-left:4px;">YOU</span>' : '') +
        '</h1>' +
        '<div class="profile-handle-line">' +
        escapeHtml(toHandle(selected.name)) +
        ' · Height ' +
        escapeHtml(selected.height) +
        ' · Reach ' +
        escapeHtml(selected.reach) +
        '</div>' +
        '</div>' +
        '</div>' +
        '<div class="action-bar">' +
        (!isOwnProfile
          ? '<button class="btn btn-primary" id="openPeerModalTopBtn" type="button">Rate Teammate</button>' +
            '<button class="btn" id="messageTeammateBtn" type="button">Message</button>'
          : '<button class="btn btn-primary" id="editMyAssessmentBtn" type="button">Edit Self-Check</button>' +
            '<button class="btn" id="openCustomizeProfileBtn" type="button">Customize Profile</button>' +
            '<button class="btn btn-sky" id="openMyGrowthLabBtn" type="button">Open Coaching</button>') +
        (boot.state.viewMode === 'captain' && !isOwnProfile
          ? '<button class="btn" id="openCustomizeProfileBtn" type="button">Customize Profile</button>'
          : '') +
        (boot.state.viewMode === 'captain'
          ? '<button class="btn" id="sendToH2HBtn" type="button">Compare</button>' +
            '<button class="btn btn-peach" id="jumpDraftFromCardBtn" type="button">Draft Room</button>'
          : '') +
        '</div>' +
        '</div>' +
        '<div class="ig-stats-bar">' +
        '<div class="ig-stat-item"><strong class="tabular-nums">' +
        formatScore(data.combinedTotal) +
        '/120</strong> Combined (' +
        escapeHtml(data.primaryLabel) +
        ')</div>' +
        '<div class="ig-stat-item"><strong class="tabular-nums" style="color:var(--accent-coral);">' +
        formatScore(data.roleFit) +
        '/10</strong> Fit</div>' +
        '<div class="ig-stat-item"><strong class="tabular-nums">' +
        formatScore(data.physTotal) +
        '/60</strong> Physical (' +
        escapeHtml(data.physRank.letter) +
        ')</div>' +
        '<div class="ig-stat-item"><strong class="tabular-nums">' +
        formatScore(data.techTotal) +
        '/60</strong> Technique (' +
        escapeHtml(data.techRank.letter) +
        ')</div>' +
        '<div class="ig-stat-item"><strong class="tabular-nums">' +
        data.peerCount +
        '</strong> Reviews</div>' +
        '<div class="ig-stat-item"><strong class="tabular-nums">' +
        allClips.length +
        '</strong> Clips</div>' +
        '</div>' +
        roleChipsHtml +
        '<div class="goal-callout"><strong>Focus</strong>' +
        escapeHtml(selected.currentGoal) +
        '</div>' +
        '<div class="ig-tab-strip" role="tablist">' +
        '<button type="button" class="ig-tab-btn ' +
        (activeSection === 'overview' ? 'active' : '') +
        '" data-profile-section="overview">Overview</button>' +
        '<button type="button" class="ig-tab-btn ' +
        (activeSection === 'clips' ? 'active' : '') +
        '" data-profile-section="clips">Clips (' +
        allClips.length +
        ')</button>' +
        (isOwnProfile
          ? '<button type="button" class="ig-tab-btn ' +
            (activeSection === 'focus' ? 'active' : '') +
            '" data-profile-section="focus">Focus (' +
            (growthPlan.growthZones || []).length +
            ')</button>'
          : '') +
        '</div>' +
        (activeSection === 'clips'
          ? clipsSectionHtml
          : activeSection === 'focus'
          ? focusSectionHtml
          : overviewSectionHtml) +
        '</div>' +
        '</section>';

      document.getElementById('appRoot').innerHTML =
        '<div class="social-split">' + sidebarHtml + inspectorHtml + '</div>';
      bindRosterEvents();
    });
  }

  function bindRosterSelectionRows() {
    var selectBtns = document.querySelectorAll('[data-select-player]');
    for (var j = 0; j < selectBtns.length; j++) {
      selectBtns[j].addEventListener('click', function () {
        var pid = this.getAttribute('data-select-player');
        boot.state.selectedPlayerId = pid;
        api('POST', '/api/state/settings', { selectedPlayerId: pid })
          .then(function () {
            renderMain();
          })
          .catch(function (err) {
            showToast(err.message);
          });
      });
    }
  }

  function bindRosterEvents() {
    var search = document.getElementById('rosterSearchInput');
    if (search) {
      search.addEventListener('input', function (e) {
        ui.rosterSearch = e.target.value;
        clearTimeout(bindRosterEvents._searchTimer);
        bindRosterEvents._searchTimer = setTimeout(function () {
          fetchRosterData().then(function (data) {
            var listEl = document.getElementById('rosterDirectoryList');
            var countEl = document.getElementById('rosterFilteredCount');
            if (listEl) {
              listEl.innerHTML = renderRosterDirectoryHtml(data.groups);
              bindRosterSelectionRows();
            }
            if (countEl) countEl.textContent = String(data.filteredCount);
          });
        }, 120);
      });
    }

    var teamBtns = document.querySelectorAll('[data-team-filter]');
    for (var t = 0; t < teamBtns.length; t++) {
      teamBtns[t].addEventListener('click', function () {
        ui.rosterFilterTeam = this.getAttribute('data-team-filter');
        renderMain();
      });
    }

    var posBtns = document.querySelectorAll('[data-pos-filter]');
    for (var i = 0; i < posBtns.length; i++) {
      posBtns[i].addEventListener('click', function () {
        ui.rosterFilterPos = this.getAttribute('data-pos-filter');
        renderMain();
      });
    }

    bindRosterSelectionRows();

    var overlaySwitches = document.querySelectorAll('[data-toggle-overlay]');
    for (var k = 0; k < overlaySwitches.length; k++) {
      overlaySwitches[k].addEventListener('click', function () {
        var which = this.getAttribute('data-toggle-overlay');
        if (which === 'team') {
          ui.showTeamOverlay = !ui.showTeamOverlay;
          if (ui.showTeamOverlay) ui.showHaikyuuOverlay = false;
        } else if (which === 'haikyuu') {
          ui.showHaikyuuOverlay = !ui.showHaikyuuOverlay;
          if (ui.showHaikyuuOverlay) ui.showTeamOverlay = false;
        } else if (which === 'focus') {
          ui.showFocusHighlights = !ui.showFocusHighlights;
        }
        renderMain();
      });
    }

    bindChecklistEvents();

    var peerBtnTop = document.getElementById('openPeerModalTopBtn');
    if (peerBtnTop) {
      peerBtnTop.addEventListener('click', function () {
        ui.modal = { type: 'peer', targetId: boot.state.selectedPlayerId };
        renderModal();
      });
    }

    var editBtn = document.getElementById('editMyAssessmentBtn');
    if (editBtn) {
      editBtn.addEventListener('click', function () {
        ui.activeTab = 'assess';
        renderChrome();
        renderMain();
      });
    }

    var growthBtn1 = document.getElementById('openMyGrowthLabBtn');
    var growthBtn2 = document.getElementById('goGrowthTabBtn');
    [growthBtn1, growthBtn2].forEach(function (btn) {
      if (btn) {
        btn.addEventListener('click', function () {
          ui.activeTab = 'growth';
          renderChrome();
          renderMain();
        });
      }
    });

    var jumpDraft = document.getElementById('jumpDraftFromCardBtn');
    if (jumpDraft) {
      jumpDraft.addEventListener('click', function () {
        ui.activeTab = 'draft';
        renderChrome();
        renderMain();
      });
    }

    var h2hBtn = document.getElementById('sendToH2HBtn');
    if (h2hBtn) {
      h2hBtn.addEventListener('click', function () {
        ui.h2hLeftId = boot.state.selectedPlayerId;
        ui.activeTab = 'draft';
        renderChrome();
        renderMain();
      });
    }

    var clipFilter = document.getElementById('clipSkillFilterSelect');
    if (clipFilter) {
      clipFilter.addEventListener('change', function (e) {
        ui.clipSkillFilter = e.target.value;
        renderMain();
      });
    }

    var addClipBtn = document.getElementById('openAddClipBtn');
    var addClipTileBtn = document.getElementById('addClipTileBtn');
    [addClipBtn, addClipTileBtn].forEach(function (btn) {
      if (btn) {
        btn.addEventListener('click', function () {
          ui.modal = { type: 'clip', targetId: boot.state.selectedPlayerId };
          renderModal();
        });
      }
    });

    var sectionBtns = document.querySelectorAll('[data-profile-section]');
    for (var ps = 0; ps < sectionBtns.length; ps++) {
      sectionBtns[ps].addEventListener('click', function () {
        ui.profileSection = this.getAttribute('data-profile-section');
        renderMain();
      });
    }

    var localClipBtns = document.querySelectorAll('[data-watch-local-clip]');
    for (var m = 0; m < localClipBtns.length; m++) {
      localClipBtns[m].addEventListener('click', function () {
        var cid = this.getAttribute('data-watch-local-clip');
        var sel = getSelectedPlayer();
        var found = (sel.highlights || []).filter(function (c) {
          return c.id === cid;
        })[0];
        if (found) {
          ui.modal = { type: 'video', clip: found };
          renderModal();
        }
      });
    }

    var custBannerBtn = document.getElementById('openCustomizeBannerBtn');
    var custProfBtn = document.getElementById('openCustomizeProfileBtn');
    [custBannerBtn, custProfBtn].forEach(function (btn) {
      if (btn) {
        btn.addEventListener('click', function () {
          ui.modal = { type: 'customize', targetId: boot.state.selectedPlayerId };
          renderModal();
        });
      }
    });

    var msgBtn = document.getElementById('messageTeammateBtn');
    if (msgBtn) {
      msgBtn.addEventListener('click', function () {
        var me = getActivePlayer();
        var sel = getSelectedPlayer();
        api('POST', '/api/chat/dm', { playerAId: me.id, playerBId: sel.id }).then(function (res) {
          ui.activeChannelId = res.channelId;
          ui.activeTab = 'chat';
          renderChrome();
          renderMain({ scrollChatBottom: true });
        });
      });
    }
  }

  // =========================================================
  // TAB 2: LEAGUE CHAT HUB
  // =========================================================
  function getChannelPartner(ch, activeId) {
    if (!ch || !Array.isArray(ch.participants)) return null;
    var otherId = ch.participants[0] === activeId ? ch.participants[1] : ch.participants[0];
    return getPlayerById(otherId || ch.participants[0]);
  }

  function renderChatView() {
    var active = getActivePlayer();
    var activeTeam = getPlayerTeam(active.id);
    var channels = boot.state.chatChannels || [];
    var messagesMap = boot.state.chatMessages || {};

    var activeChannel = channels.filter(function (c) {
      return c.id === ui.activeChannelId;
    })[0];
    if (!activeChannel) {
      activeChannel = channels[0] || {
        id: 'ch-general',
        category: 'league',
        name: 'general-court',
        topic: 'League chat'
      };
      ui.activeChannelId = activeChannel.id;
    }

    var leagueChannels = channels.filter(function (c) { return c.category === 'league'; });
    var teamChannels = channels.filter(function (c) { return c.category === 'team'; });
    var dmChannels = channels.filter(function (c) {
      return (
        c.category === 'dm' &&
        Array.isArray(c.participants) &&
        c.participants.indexOf(active.id) !== -1
      );
    });

    var otherPlayers = (boot.state.players || []).filter(function (p) {
      return p.id !== active.id;
    });

    var directoryHtml =
      '<aside class="directory-pane">' +
      '<div class="directory-head">' +
      '<div class="directory-title-row">' +
      '<span class="directory-title">League Chat</span>' +
      '<span class="directory-count tabular-nums">4 Teams · ' +
      (boot.state.players || []).length +
      '</span>' +
      '</div>' +
      '</div>' +
      '<div class="directory-list">' +
      '<div class="discord-group-header"><span>LEAGUE CHANNELS</span><span class="tabular-nums">' +
      leagueChannels.length +
      '</span></div>' +
      leagueChannels
        .map(function (ch) {
          var isAct = ch.id === activeChannel.id;
          var count = (messagesMap[ch.id] || []).length;
          return (
            '<button class="channel-row ' +
            (isAct ? 'active' : '') +
            '" data-select-channel="' +
            escapeHtml(ch.id) +
            '" type="button">' +
            '<span><span class="channel-hash">#</span>' +
            escapeHtml(ch.name) +
            '</span>' +
            '<span class="directory-count tabular-nums">' +
            count +
            '</span>' +
            '</button>'
          );
        })
        .join('') +
      '<div class="discord-group-header"><span>TEAM LOCKER ROOMS</span><span class="tabular-nums">' +
      teamChannels.length +
      '</span></div>' +
      teamChannels
        .map(function (ch) {
          var isAct = ch.id === activeChannel.id;
          var isMyTeam = activeTeam && activeTeam.teamKey === ch.teamKey;
          var count = (messagesMap[ch.id] || []).length;
          return (
            '<button class="channel-row ' +
            (isAct ? 'active' : '') +
            '" data-select-channel="' +
            escapeHtml(ch.id) +
            '" type="button">' +
            '<span style="display:inline-flex;align-items:center;gap:6px;min-width:0;">' +
            '<span class="team-dot team-dot-' +
            escapeHtml(ch.teamKey || 'alpha') +
            '"></span>' +
            '<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">#' +
            escapeHtml(ch.name) +
            '</span>' +
            (isMyTeam ? '<span class="you-badge">YOU</span>' : '') +
            '</span>' +
            '<span class="directory-count tabular-nums">' +
            count +
            '</span>' +
            '</button>'
          );
        })
        .join('') +
      '<div class="discord-group-header"><span>DIRECT MESSAGES</span><span class="tabular-nums">' +
      dmChannels.length +
      '</span></div>' +
      dmChannels
        .map(function (ch) {
          var partner = getChannelPartner(ch, active.id);
          if (!partner) return '';
          var pTeam = getPlayerTeam(partner.id);
          var isAct = ch.id === activeChannel.id;
          return (
            '<button class="channel-row ' +
            (isAct ? 'active' : '') +
            '" data-select-channel="' +
            escapeHtml(ch.id) +
            '" type="button">' +
            '<span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">' +
            renderPlayerAvatarHtml(partner, 'jersey-chip', 'width:22px;height:22px;font-size:10px;', false) +
            '<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
            escapeHtml(partner.name) +
            '</span>' +
            '</span>' +
            (pTeam ? '<span class="team-dot team-dot-' + escapeHtml(pTeam.teamKey) + '"></span>' : '') +
            '</button>'
          );
        })
        .join('') +
      '<div style="padding:10px 12px 4px;">' +
      '<select id="newDmPlayerSelect" class="control-select" aria-label="Start direct message with player">' +
      '<option value="">+ Message a player...</option>' +
      otherPlayers
        .map(function (p) {
          var pt = getPlayerTeam(p.id);
          return (
            '<option value="' +
            escapeHtml(p.id) +
            '">#' +
            escapeHtml(p.jersey) +
            ' ' +
            escapeHtml(p.name) +
            (pt ? ' · ' + escapeHtml(pt.name) : '') +
            '</option>'
          );
        })
        .join('') +
      '</select>' +
      '</div>' +
      '</div>' +
      '</aside>';

    var headerTitle = '';
    var headerTopic = activeChannel.topic || '';
    var headerBadge = '';
    if (activeChannel.category === 'dm') {
      var dmPartner = getChannelPartner(activeChannel, active.id);
      headerTitle = dmPartner ? '@' + dmPartner.name : 'Direct Message';
      var dmTeam = dmPartner ? getPlayerTeam(dmPartner.id) : null;
      headerBadge = dmPartner
        ? dmTeam
          ? renderTeamPill(dmTeam)
          : '<span class="pos-badge">' + escapeHtml(dmPartner.position) + '</span>'
        : '';
      headerTopic = dmPartner ? toHandle(dmPartner.name) + ' · ' + dmPartner.position : 'Direct Message';
    } else if (activeChannel.category === 'team') {
      var teams = boot.staticData.teams || [];
      var teamObj = teams.filter(function (t) { return t.key === activeChannel.teamKey; })[0];
      var teamCount = (boot.state.players || []).filter(function (p) {
        var pt = getPlayerTeam(p.id);
        return pt && pt.teamKey === activeChannel.teamKey;
      }).length;
      headerTitle = '#' + activeChannel.name;
      headerBadge = teamObj ? renderTeamPill(teamObj) + '<span class="pos-badge">' + teamCount + ' players</span>' : '';
    } else {
      headerTitle = '#' + activeChannel.name;
      headerBadge = '<span class="pos-badge">' + (boot.state.players || []).length + ' league members</span>';
    }

    var showSchedule = activeChannel.id === 'ch-announcements' || activeChannel.category === 'team';
    var scheduleStripHtml = showSchedule
      ? '<div class="chat-schedule-strip">' +
        '<strong>Week 3 Schedule:</strong>' +
        (boot.staticData.leagueSchedule || [])
          .map(function (line) {
            return '<span>' + escapeHtml(line) + '</span>';
          })
          .join('') +
        '</div>'
      : '';

    var msgList = messagesMap[activeChannel.id] || [];
    var reactionLabels = boot.staticData.reactionLabels || ['Clutch', 'Nice Read', 'In'];
    var feedHtml = msgList.length
      ? msgList
          .map(function (msg) {
            var author = getPlayerById(msg.authorId);
            var authorTeam = getPlayerTeam(author.id);
            var isMine = author.id === active.id;
            var reactions = msg.reactions || {};
            var reactionHtml = reactionLabels
              .map(function (label) {
                var users = Array.isArray(reactions[label]) ? reactions[label] : [];
                var isAct = users.indexOf(active.id) !== -1;
                return (
                  '<button class="chat-react-btn ' +
                  (isAct ? 'active' : '') +
                  '" data-react-msg="' +
                  escapeHtml(msg.id) +
                  '" data-react-label="' +
                  escapeHtml(label) +
                  '" type="button">' +
                  escapeHtml(label) +
                  (users.length ? ' · ' + users.length : '') +
                  '</button>'
                );
              })
              .join('');

            var clipEmbedHtml = '';
            if (msg.clip) {
              var sm = getAxisMeta(msg.clip.skill);
              var isLocalClip = msg.clip.platform === 'Local';
              clipEmbedHtml =
                '<div class="chat-clip-embed">' +
                '<div style="min-width:0;">' +
                '<div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;">' +
                '<span class="platform-badge platform-' +
                escapeHtml(msg.clip.platform) +
                '">' +
                escapeHtml(msg.clip.platform) +
                '</span>' +
                '<span class="pos-badge">' +
                escapeHtml(sm ? sm.label : msg.clip.skill) +
                '</span>' +
                '</div>' +
                '<div style="font-size:13px;font-weight:600;color:var(--text-primary);">' +
                escapeHtml(msg.clip.title) +
                '</div>' +
                '</div>' +
                (isLocalClip
                  ? '<button class="btn btn-sm btn-sky" data-watch-chat-clip="' +
                    escapeHtml(msg.clip.id) +
                    '" data-watch-chat-title="' +
                    escapeHtml(msg.clip.title) +
                    '" type="button">Watch</button>'
                  : '<a class="btn btn-sm" href="' +
                    escapeHtml(msg.clip.url) +
                    '" target="_blank" rel="noopener noreferrer">Open</a>') +
                '</div>';
            }

            return (
              '<div class="chat-msg">' +
              '<button class="chat-avatar-btn" data-popout-player="' +
              escapeHtml(author.id) +
              '" type="button" title="View ' +
              escapeHtml(author.name) +
              '">' +
              renderPlayerAvatarHtml(author, 'chat-avatar', '', false) +
              '</button>' +
              '<div class="chat-msg-body">' +
              '<div class="chat-msg-meta">' +
              '<button class="btn-link" data-popout-player="' +
              escapeHtml(author.id) +
              '" type="button">' +
              escapeHtml(author.name) +
              '</button>' +
              '<span class="pos-badge">' +
              escapeHtml(author.position) +
              '</span>' +
              renderTeamPill(authorTeam) +
              '<span class="chat-time">' +
              escapeHtml(msg.timestamp) +
              '</span>' +
              (isMine
                ? '<button class="btn-ghost" style="padding:1px 6px;font-size:11px;margin-left:auto;" data-delete-msg="' +
                  escapeHtml(msg.id) +
                  '" type="button">Delete</button>'
                : '') +
              '</div>' +
              '<div class="chat-msg-text">' +
              escapeHtml(msg.text) +
              '</div>' +
              clipEmbedHtml +
              '<div class="chat-reactions">' +
              reactionHtml +
              '</div>' +
              '</div>' +
              '</div>'
            );
          })
          .join('')
      : '<div style="padding:28px 10px;color:var(--text-muted);font-size:13px;">No messages yet — start the conversation.</div>';

    var activeClipOpts = (active.highlights || [])
      .map(function (c) {
        return (
          '<option value="' +
          escapeHtml(c.id) +
          '"' +
          (ui.chatDraftClipId === c.id ? ' selected' : '') +
          '>Clip: ' +
          escapeHtml(c.title) +
          ' (' +
          escapeHtml(c.platform) +
          ')</option>'
        );
      })
      .join('');

    var composerHtml =
      '<div class="chat-composer">' +
      '<div class="chat-composer-meta">' +
      '<span style="display:inline-flex;align-items:center;gap:7px;">' +
      renderPlayerAvatarHtml(active, 'jersey-chip', 'width:20px;height:20px;font-size:9px;', false) +
      '<span>Posting as <strong>#' +
      escapeHtml(active.jersey) +
      ' ' +
      escapeHtml(active.name) +
      '</strong>' +
      (activeTeam ? ' · ' + escapeHtml(activeTeam.name) : '') +
      '</span>' +
      '</span>' +
      '<select id="chatAttachClipSelect" class="select-apple" style="width:auto;max-width:280px;" aria-label="Attach highlight clip">' +
      '<option value="">No clip attached</option>' +
      activeClipOpts +
      '</select>' +
      '</div>' +
      '<div class="chat-composer-row">' +
      '<input id="chatMessageInput" class="search-input" type="text" placeholder="Message ' +
      escapeHtml(headerTitle) +
      '..." />' +
      '<button class="btn btn-primary" id="chatSendBtn" type="button">Send</button>' +
      '</div>' +
      '</div>';

    var stageHtml =
      '<section class="chat-stage">' +
      '<div class="chat-header">' +
      '<div>' +
      '<div class="chat-header-title">' +
      escapeHtml(headerTitle) +
      '</div>' +
      '<div class="chat-header-topic">' +
      escapeHtml(headerTopic) +
      '</div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:6px;">' +
      headerBadge +
      '</div>' +
      '</div>' +
      scheduleStripHtml +
      '<div class="chat-feed" id="chatFeedScroll">' +
      feedHtml +
      '</div>' +
      composerHtml +
      '</section>';

    return '<div class="social-split">' + directoryHtml + stageHtml + '</div>';
  }

  function bindChatEvents() {
    var chanBtns = document.querySelectorAll('[data-select-channel]');
    for (var i = 0; i < chanBtns.length; i++) {
      chanBtns[i].addEventListener('click', function () {
        ui.activeChannelId = this.getAttribute('data-select-channel');
        ui.chatDraftClipId = '';
        renderMain({ scrollChatBottom: true });
      });
    }

    var newDmSel = document.getElementById('newDmPlayerSelect');
    if (newDmSel) {
      newDmSel.addEventListener('change', function (e) {
        var pid = e.target.value;
        if (!pid) return;
        api('POST', '/api/chat/dm', { playerAId: getActivePlayer().id, playerBId: pid }).then(function (res) {
          ui.activeChannelId = res.channelId;
          ui.chatDraftClipId = '';
          renderMain({ scrollChatBottom: true });
        });
      });
    }

    var attachSel = document.getElementById('chatAttachClipSelect');
    if (attachSel) {
      attachSel.addEventListener('change', function (e) {
        ui.chatDraftClipId = e.target.value;
      });
    }

    function sendCurrentMessage() {
      var input = document.getElementById('chatMessageInput');
      if (!input) return;
      var text = input.value.trim();
      var active = getActivePlayer();
      var attachedClip = null;
      if (ui.chatDraftClipId) {
        attachedClip = (active.highlights || []).filter(function (c) {
          return c.id === ui.chatDraftClipId;
        })[0] || null;
      }
      if (!text && !attachedClip) return;
      if (!text && attachedClip) text = 'Shared highlight clip: ' + attachedClip.title;

      api('POST', '/api/chat/send', {
        channelId: ui.activeChannelId,
        authorId: active.id,
        timestamp: 'Just now',
        text: text,
        clip: attachedClip
      }).then(function () {
        ui.chatDraftClipId = '';
        renderMain({ scrollChatBottom: true }).then(function () {
          var nextInput = document.getElementById('chatMessageInput');
          if (nextInput) nextInput.focus();
        });
      });
    }

    var sendBtn = document.getElementById('chatSendBtn');
    if (sendBtn) sendBtn.addEventListener('click', sendCurrentMessage);

    var msgInput = document.getElementById('chatMessageInput');
    if (msgInput) {
      msgInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          sendCurrentMessage();
        }
      });
    }

    var reactBtns = document.querySelectorAll('[data-react-msg]');
    for (var r = 0; r < reactBtns.length; r++) {
      reactBtns[r].addEventListener('click', function () {
        var msgId = this.getAttribute('data-react-msg');
        var label = this.getAttribute('data-react-label');
        api('POST', '/api/chat/react', {
          channelId: ui.activeChannelId,
          msgId: msgId,
          playerId: getActivePlayer().id,
          label: label
        }).then(function () {
          renderMain({ scrollChatBottom: false });
        });
      });
    }

    var delBtns = document.querySelectorAll('[data-delete-msg]');
    for (var d = 0; d < delBtns.length; d++) {
      delBtns[d].addEventListener('click', function () {
        var msgId = this.getAttribute('data-delete-msg');
        api('POST', '/api/chat/delete', {
          channelId: ui.activeChannelId,
          msgId: msgId
        }).then(function () {
          renderMain({ scrollChatBottom: false });
        });
      });
    }

    bindPopoutTriggers();

    var watchChatBtns = document.querySelectorAll('[data-watch-chat-clip]');
    for (var w = 0; w < watchChatBtns.length; w++) {
      watchChatBtns[w].addEventListener('click', function () {
        var cid = this.getAttribute('data-watch-chat-clip');
        var title = this.getAttribute('data-watch-chat-title') || 'Highlight Clip';
        ui.modal = { type: 'video', clip: { id: cid, title: title, summary: '' } };
        renderModal();
      });
    }
  }

  // =========================================================
  // TAB 3: HAIKYUU PLAYERS (20 SCHOOLS · 151 PLAYERS VIA RUST)
  // =========================================================
  function renderHqDirectoryHtml(groups) {
    if (!groups || !groups.length) {
      return '<div style="padding:16px 12px;color:var(--text-muted);font-size:12.5px;">No Haikyuu players match this filter.</div>';
    }
    return groups
      .map(function (grp) {
        return (
          '<div class="discord-group-header">' +
          '<span>' +
          escapeHtml(grp.title) +
          '</span>' +
          '<span class="tabular-nums">' +
          grp.count +
          '</span>' +
          '</div>' +
          (grp.members || [])
            .map(function (p) {
              var selStyle = p.isSelected ? 'box-shadow:inset 3px 0 0 ' + grp.stroke + ';' : '';
              return (
                '<button class="member-row ' +
                (p.isSelected ? 'selected' : '') +
                '" style="' +
                selStyle +
                '" data-select-hq-player="' +
                escapeHtml(p.id) +
                '" type="button">' +
                '<div class="member-row-left">' +
                '<div class="jersey-chip tabular-nums" style="background:' +
                escapeHtml(grp.bg) +
                ';border-color:' +
                escapeHtml(grp.border) +
                ';color:' +
                escapeHtml(grp.ink) +
                ';">' +
                escapeHtml(p.jersey) +
                '</div>' +
                '<div style="min-width:0;flex:1;">' +
                '<div class="member-name">' +
                escapeHtml(p.name) +
                '</div>' +
                '<div class="member-sub">' +
                escapeHtml(p.position) +
                ' · ' +
                escapeHtml(p.year) +
                '</div>' +
                '</div>' +
                '</div>' +
                '<div class="member-score tabular-nums">' +
                formatScore(p.total) +
                '/120</div>' +
                '</button>'
              );
            })
            .join('')
        );
      })
      .join('');
  }

  function fetchHaikyuuData() {
    return api('POST', '/api/compute/haikyuu', {
      schoolFilter: ui.hqSchoolFilter,
      posFilter: ui.hqPosFilter,
      search: ui.hqSearch,
      selectedHqPlayerId: ui.selectedHqPlayerId,
      compareEnabled: ui.hqCompareEnabled,
      compareTargetId: ui.hqCompareTargetId
    });
  }

  function renderHaikyuuView() {
    return fetchHaikyuuData().then(function (data) {
      if (ui.activeTab !== 'haikyuu') return;
      ui.selectedHqPlayerId = data.selectedHqPlayerId;
      ui.hqCompareTargetId = data.compareTargetId;

      var selected = data.selected;
      var school = data.school;
      var schoolColors = data.schoolColors;
      var posInfo = (boot.staticData.positions || {})[selected.position] || { name: selected.position };

      var quickIds = ['karasuno', 'nekoma', 'aobajohsai', 'shiratorizawa', 'inarizaki', 'fukurodani', 'kamomedai', 'datetech'];
      var schOptMap = {};
      (data.schoolOptions || []).forEach(function (so) { schOptMap[so.id] = so; });

      var sidebarHtml =
        '<aside class="directory-pane">' +
        '<div class="directory-head">' +
        '<div class="directory-title-row">' +
        '<span class="directory-title">Haikyuu Players</span>' +
        '<span class="directory-count tabular-nums" id="hqFilteredCount">' +
        data.filteredCount +
        ' / ' +
        data.totalCount +
        '</span>' +
        '</div>' +
        '<input id="hqSearchInput" class="search-input" type="text" placeholder="Search character, school, #" value="' +
        escapeHtml(ui.hqSearch) +
        '" />' +
        '<select id="hqSchoolSelect" class="control-select" aria-label="Filter by Haikyuu school">' +
        '<option value="ALL"' +
        (ui.hqSchoolFilter === 'ALL' ? ' selected' : '') +
        '>All 20 Schools (' +
        data.totalCount +
        ' players)</option>' +
        (data.schoolOptions || [])
          .map(function (s) {
            return (
              '<option value="' +
              escapeHtml(s.id) +
              '"' +
              (ui.hqSchoolFilter === s.id ? ' selected' : '') +
              '>' +
              escapeHtml(s.name) +
              ' (' +
              s.count +
              ')</option>'
            );
          })
          .join('') +
        '</select>' +
        '<div class="filter-pills">' +
        '<button class="pill-btn ' +
        (ui.hqSchoolFilter === 'ALL' ? 'active' : '') +
        '" data-hq-school="ALL" type="button">All (20)</button>' +
        quickIds
          .map(function (sid) {
            var sObj = schOptMap[sid];
            if (!sObj) return '';
            var isAct = ui.hqSchoolFilter === sid;
            return (
              '<button class="pill-btn ' +
              (isAct ? 'active' : '') +
              '" data-hq-school="' +
              escapeHtml(sid) +
              '" type="button">' +
              (isAct ? '' : '<span class="team-dot" style="background:' + escapeHtml(sObj.ink) + ';margin-right:5px;"></span>') +
              escapeHtml(sObj.name.replace(' High', '').replace(' Academy', '')) +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="filter-pills">' +
        ['ALL', 'S', 'OH', 'OPP', 'MB', 'L']
          .map(function (pos) {
            return (
              '<button class="pill-btn ' +
              (ui.hqPosFilter === pos ? 'active' : '') +
              '" data-hq-pos="' +
              pos +
              '" type="button">' +
              (pos === 'ALL' ? 'All Pos' : pos) +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '</div>' +
        '<div class="directory-list" id="hqDirectoryList">' +
        renderHqDirectoryHtml(data.groups) +
        '</div>' +
        '</aside>';

      var compareOptions =
        '<optgroup label="League Players">' +
        (boot.state.players || [])
          .map(function (p) {
            return (
              '<option value="' +
              escapeHtml(p.id) +
              '"' +
              (ui.hqCompareTargetId === p.id ? ' selected' : '') +
              '>#' +
              escapeHtml(p.jersey) +
              ' ' +
              escapeHtml(p.name) +
              ' (League ' +
              escapeHtml(p.position) +
              ')</option>'
            );
          })
          .join('') +
        '</optgroup>' +
        (data.hqCompareGroups || [])
          .map(function (g) {
            return (
              '<optgroup label="' +
              escapeHtml(g.schoolName) +
              '">' +
              (g.players || [])
                .map(function (hp) {
                  return (
                    '<option value="' +
                    escapeHtml(hp.id) +
                    '"' +
                    (ui.hqCompareTargetId === hp.id ? ' selected' : '') +
                    '>#' +
                    escapeHtml(hp.jersey) +
                    ' ' +
                    escapeHtml(hp.name) +
                    ' (' +
                    escapeHtml(hp.position) +
                    ')</option>'
                  );
                })
                .join('') +
              '</optgroup>'
            );
          })
          .join('');

      var hqOverviewHtml =
        '<div class="overlay-toolbar">' +
        '<div class="legend-row">' +
        '<span><span class="legend-dot" style="background:' +
        escapeHtml(schoolColors.stroke) +
        ';"></span>' +
        escapeHtml(selected.name) +
        '</span>' +
        (data.hasCompare
          ? '<span><span class="legend-dot" style="background:' +
            escapeHtml(data.compareStroke) +
            ';"></span>' +
            escapeHtml(data.compareLabel) +
            '</span>'
          : '') +
        '</div>' +
        '<div class="filter-pills">' +
        renderSwitchButton('hqCompareSwitch', 'Compare', ui.hqCompareEnabled, 'ios-switch-sky', '') +
        '<select id="hqCompareTargetSelect" class="select-apple" style="width:auto;" aria-label="Compare Haikyuu player against">' +
        compareOptions +
        '</select>' +
        '</div>' +
        '</div>' +
        '<div class="dual-hex-grid">' +
        '<div class="hex-panel">' +
        '<div class="hex-panel-header">' +
        '<div><div class="hex-panel-title">Physical</div><div class="hex-panel-sub">Athletic &amp; court movement · 1–10</div></div>' +
        '<div class="rank-chip tabular-nums" style="background:' +
        escapeHtml(schoolColors.bg) +
        ';border-color:' +
        escapeHtml(schoolColors.border) +
        ';color:' +
        escapeHtml(schoolColors.ink) +
        ';">' +
        escapeHtml(data.physRank.letter) +
        ' · ' +
        formatScore(data.physTotal) +
        '/60</div>' +
        '</div>' +
        data.physSvg +
        '</div>' +
        '<div class="hex-panel">' +
        '<div class="hex-panel-header">' +
        '<div><div class="hex-panel-title">Technique</div><div class="hex-panel-sub">On-ball skill execution · 1–10</div></div>' +
        '<div class="rank-chip tabular-nums" style="background:' +
        escapeHtml(schoolColors.bg) +
        ';border-color:' +
        escapeHtml(schoolColors.border) +
        ';color:' +
        escapeHtml(schoolColors.ink) +
        ';">' +
        escapeHtml(data.techRank.letter) +
        ' · ' +
        formatScore(data.techTotal) +
        '/60</div>' +
        '</div>' +
        data.techSvg +
        '</div>' +
        '</div>';

      var hqBreakdownHtml =
        '<div class="split-grid" style="margin-top:0;">' +
        '<div class="sub-panel">' +
        '<div class="field-label">Physical Breakdown (' +
        formatScore(data.physTotal) +
        '/60)</div>' +
        '<div class="stat-pill-grid">' +
        (boot.staticData.physicalAxes || [])
          .map(function (ax) {
            return (
              '<div class="stat-pill-cell"><span>' +
              escapeHtml(ax.label) +
              '</span><strong class="tabular-nums" style="color:' +
              escapeHtml(schoolColors.ink) +
              ';">' +
              selected.physical[ax.key] +
              '/10</strong></div>'
            );
          })
          .join('') +
        '</div>' +
        '</div>' +
        '<div class="sub-panel">' +
        '<div class="field-label">Technique Breakdown (' +
        formatScore(data.techTotal) +
        '/60)</div>' +
        '<div class="stat-pill-grid">' +
        (boot.staticData.techniqueAxes || [])
          .map(function (ax) {
            return (
              '<div class="stat-pill-cell"><span>' +
              escapeHtml(ax.label) +
              '</span><strong class="tabular-nums" style="color:' +
              escapeHtml(schoolColors.ink) +
              ';">' +
              selected.technique[ax.key] +
              '/10</strong></div>'
            );
          })
          .join('') +
        '</div>' +
        '</div>' +
        '</div>';

      var hqActiveTab = ui.hqSection === 'breakdown' ? 'breakdown' : 'overview';
      var inspectorHtml =
        '<section class="profile-stage">' +
        '<div class="discord-banner" style="background:' +
        escapeHtml(schoolColors.stroke) +
        ';">' +
        '<span class="discord-banner-tag">' +
        escapeHtml(school.name.toUpperCase()) +
        ' · ' +
        escapeHtml(school.prefecture.toUpperCase()) +
        '</span>' +
        '</div>' +
        '<div class="profile-stage-inner">' +
        '<div class="discord-identity-bar">' +
        '<div class="discord-avatar-wrap">' +
        '<div class="discord-avatar-sq tabular-nums" style="color:' +
        escapeHtml(schoolColors.ink) +
        ';">#' +
        escapeHtml(selected.jersey) +
        '</div>' +
        '<div>' +
        '<h1 class="profile-name">' +
        escapeHtml(selected.name) +
        '</h1>' +
        '<div class="profile-handle-line">' +
        escapeHtml(toHandle(selected.name)) +
        ' · ' +
        escapeHtml(selected.year) +
        ' · Height ' +
        escapeHtml(selected.height) +
        '</div>' +
        '</div>' +
        '</div>' +
        (school.paletteKey
          ? '<div class="action-bar">' +
            '<button class="btn" id="applyHqLightModeBtn" data-apply-palette="' +
            escapeHtml(school.paletteKey) +
            '" type="button" style="background:' +
            escapeHtml(schoolColors.bg) +
            ';border-color:' +
            escapeHtml(schoolColors.border) +
            ';color:' +
            escapeHtml(schoolColors.ink) +
            ';font-weight:600;">Use ' +
            escapeHtml(school.name.replace(' High', '').replace(' Academy', '')) +
            ' Light Mode</button>' +
            '</div>'
          : '') +
        '</div>' +
        '<div class="ig-stats-bar">' +
        '<div class="ig-stat-item"><strong class="tabular-nums">' +
        formatScore(data.combinedTotal) +
        '/120</strong> Combined</div>' +
        '<div class="ig-stat-item"><strong class="tabular-nums" style="color:' +
        escapeHtml(schoolColors.ink) +
        ';">' +
        formatScore(data.roleFit) +
        '/10</strong> Fit</div>' +
        '<div class="ig-stat-item"><strong class="tabular-nums">' +
        formatScore(data.physTotal) +
        '/60</strong> Physical (' +
        escapeHtml(data.physRank.letter) +
        ')</div>' +
        '<div class="ig-stat-item"><strong class="tabular-nums">' +
        formatScore(data.techTotal) +
        '/60</strong> Technique (' +
        escapeHtml(data.techRank.letter) +
        ')</div>' +
        '<div class="ig-stat-item"><strong class="tabular-nums">' +
        formatScore(data.schoolAvg) +
        '</strong> Team Avg (' +
        data.schoolRosterLen +
        ')</div>' +
        '</div>' +
        '<div class="discord-roles-row">' +
        '<span class="discord-role-chip"><span class="role-swatch" style="background:' +
        escapeHtml(schoolColors.stroke) +
        ';"></span>' +
        escapeHtml(school.name) +
        '</span>' +
        '<span class="discord-role-chip"><span class="role-swatch" style="background:var(--accent-lavender);"></span>' +
        escapeHtml(posInfo.name) +
        ' (' +
        escapeHtml(selected.position) +
        ')</span>' +
        '<span class="discord-role-chip"><span class="role-swatch" style="background:var(--accent-sky);"></span>' +
        escapeHtml(selected.statSource) +
        '</span>' +
        '<span class="discord-role-chip"><span class="role-swatch" style="background:var(--text-muted);"></span>“' +
        escapeHtml(school.motto) +
        '”</span>' +
        '</div>' +
        '<div class="goal-callout" style="border-left-color:' +
        escapeHtml(schoolColors.stroke) +
        ';"><strong>Playstyle</strong>' +
        escapeHtml(selected.tagline) +
        '</div>' +
        '<div class="ig-tab-strip" role="tablist">' +
        '<button type="button" class="ig-tab-btn ' +
        (hqActiveTab === 'overview' ? 'active' : '') +
        '" data-hq-section="overview">Hexagons</button>' +
        '<button type="button" class="ig-tab-btn ' +
        (hqActiveTab === 'breakdown' ? 'active' : '') +
        '" data-hq-section="breakdown">Stat Breakdown</button>' +
        '</div>' +
        (hqActiveTab === 'breakdown' ? hqBreakdownHtml : hqOverviewHtml) +
        '</div>' +
        '</section>';

      document.getElementById('appRoot').innerHTML =
        '<div class="social-split">' + sidebarHtml + inspectorHtml + '</div>';
      bindHaikyuuEvents();
    });
  }

  function bindHqSelectionRows() {
    var selectBtns = document.querySelectorAll('[data-select-hq-player]');
    for (var k = 0; k < selectBtns.length; k++) {
      selectBtns[k].addEventListener('click', function () {
        ui.selectedHqPlayerId = this.getAttribute('data-select-hq-player');
        renderMain();
      });
    }
  }

  function bindHaikyuuEvents() {
    var search = document.getElementById('hqSearchInput');
    if (search) {
      search.addEventListener('input', function (e) {
        ui.hqSearch = e.target.value;
        clearTimeout(bindHaikyuuEvents._searchTimer);
        bindHaikyuuEvents._searchTimer = setTimeout(function () {
          fetchHaikyuuData().then(function (data) {
            var listEl = document.getElementById('hqDirectoryList');
            var countEl = document.getElementById('hqFilteredCount');
            if (listEl) {
              listEl.innerHTML = renderHqDirectoryHtml(data.groups);
              bindHqSelectionRows();
            }
            if (countEl) countEl.textContent = data.filteredCount + ' / ' + data.totalCount;
          });
        }, 120);
      });
    }

    var schoolSel = document.getElementById('hqSchoolSelect');
    if (schoolSel) {
      schoolSel.addEventListener('change', function (e) {
        ui.hqSchoolFilter = e.target.value;
        renderMain();
      });
    }

    var schoolBtns = document.querySelectorAll('[data-hq-school]');
    for (var i = 0; i < schoolBtns.length; i++) {
      schoolBtns[i].addEventListener('click', function () {
        ui.hqSchoolFilter = this.getAttribute('data-hq-school');
        renderMain();
      });
    }

    var posBtns = document.querySelectorAll('[data-hq-pos]');
    for (var j = 0; j < posBtns.length; j++) {
      posBtns[j].addEventListener('click', function () {
        ui.hqPosFilter = this.getAttribute('data-hq-pos');
        renderMain();
      });
    }

    bindHqSelectionRows();

    var cmpSwitch = document.getElementById('hqCompareSwitch');
    if (cmpSwitch) {
      cmpSwitch.addEventListener('click', function () {
        ui.hqCompareEnabled = !ui.hqCompareEnabled;
        renderMain();
      });
    }

    var cmpSel = document.getElementById('hqCompareTargetSelect');
    if (cmpSel) {
      cmpSel.addEventListener('change', function (e) {
        ui.hqCompareTargetId = e.target.value;
        ui.hqCompareEnabled = true;
        renderMain();
      });
    }

    var applyLightBtn = document.getElementById('applyHqLightModeBtn');
    if (applyLightBtn) {
      applyLightBtn.addEventListener('click', function () {
        var pal = this.getAttribute('data-apply-palette');
        api('POST', '/api/state/settings', { palette: pal, theme: 'light' }).then(function () {
          renderChrome();
          renderMain();
          showToast('Switched to ' + pal + ' light palette');
        });
      });
    }

    var hqSectionBtns = document.querySelectorAll('[data-hq-section]');
    for (var hs = 0; hs < hqSectionBtns.length; hs++) {
      hqSectionBtns[hs].addEventListener('click', function () {
        ui.hqSection = this.getAttribute('data-hq-section');
        renderMain();
      });
    }
  }

  // =========================================================
  // TAB 4: SELF-CHECK & PROFILE CUSTOMIZER
  // =========================================================
  function sumStatLocal(block) {
    var tot = 0;
    Object.keys(block || {}).forEach(function (k) {
      tot += Number(block[k]) || 0;
    });
    return Math.round(tot * 10) / 10;
  }

  function getRubricValuesForAxis(player, group, axisKey) {
    var currentStat = Number(player.selfStats[group][axisKey]) || 5;
    if (player.rubricAnswers && Array.isArray(player.rubricAnswers[axisKey])) {
      return player.rubricAnswers[axisKey];
    }
    return [Math.round(currentStat), Math.round(currentStat), Math.round(currentStat)];
  }

  function renderAssessView() {
    var me = getActivePlayer();
    var axes =
      ui.assessGroup === 'physical'
        ? boot.staticData.physicalAxes || []
        : boot.staticData.techniqueAxes || [];
    var physTotal = sumStatLocal(me.selfStats.physical);
    var techTotal = sumStatLocal(me.selfStats.technique);
    var meTeam = getPlayerTeam(me.id);
    var meTeamId = meTeam ? meTeam.id : '';

    var profileFormHtml =
      '<div class="card" style="margin-bottom:16px;">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">Profile Details</h2>' +
      '<div style="font-size:12.5px;color:var(--text-muted);">Editing #' +
      escapeHtml(me.jersey) +
      ' ' +
      escapeHtml(me.name) +
      '</div>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      '<button class="btn btn-sm" id="assessCustomizeMediaBtn" type="button">Customize Picture &amp; Background</button>' +
      '<button class="btn btn-sm btn-primary" id="assessAddClipBtn" type="button">Add Highlight Clip</button>' +
      '</div>' +
      '</div>' +
      '<div class="form-grid">' +
      '<div class="field-group"><label class="field-label" for="profName">Player Name</label><input id="profName" class="input-apple" value="' +
      escapeHtml(me.name) +
      '" /></div>' +
      '<div class="field-group"><label class="field-label" for="profJersey">Jersey #</label><input id="profJersey" class="input-apple" type="number" min="0" max="99" value="' +
      escapeHtml(me.jersey) +
      '" /></div>' +
      '<div class="field-group"><label class="field-label" for="profPos">Position</label><select id="profPos" class="input-apple">' +
      Object.keys(boot.staticData.positions || {})
        .map(function (code) {
          return (
            '<option value="' +
            escapeHtml(code) +
            '"' +
            (me.position === code ? ' selected' : '') +
            '>' +
            escapeHtml(code) +
            ' — ' +
            escapeHtml(boot.staticData.positions[code].name) +
            '</option>'
          );
        })
        .join('') +
      '</select></div>' +
      '<div class="field-group"><label class="field-label" for="profTeam">Team</label><select id="profTeam" class="input-apple">' +
      '<option value="">Free Agent</option>' +
      (boot.state.draftTeams || [])
        .map(function (t) {
          return (
            '<option value="' +
            escapeHtml(t.id) +
            '"' +
            (meTeamId === t.id ? ' selected' : '') +
            '>' +
            escapeHtml(t.name) +
            '</option>'
          );
        })
        .join('') +
      '</select></div>' +
      '<div class="field-group"><label class="field-label" for="profHeight">Height</label><input id="profHeight" class="input-apple" value="' +
      escapeHtml(me.height) +
      '" /></div>' +
      '<div class="field-group"><label class="field-label" for="profReach">Jump Reach</label><input id="profReach" class="input-apple" value="' +
      escapeHtml(me.reach) +
      '" /></div>' +
      '</div>' +
      '<div class="field-group" style="margin-top:10px;">' +
      '<label class="field-label" for="profGoal">Current Focus</label>' +
      '<input id="profGoal" class="input-apple" value="' +
      escapeHtml(me.currentGoal) +
      '" />' +
      '</div>' +
      '<div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
      '<span style="font-size:12.5px;color:var(--text-muted);">' +
      (me.highlights || []).length +
      ' highlight clips on profile</span>' +
      '<button class="btn btn-primary" id="saveProfileMetaBtn" type="button">Save Changes</button>' +
      '</div>' +
      '</div>';

    var rubrics = boot.staticData.rubrics || {};
    var rubricHtml =
      '<div class="card">' +
      '<div class="section-head">' +
      '<div>' +
      '<h2 class="section-title">Self-Assessment (1–10)</h2>' +
      '<div style="font-size:12.5px;color:var(--text-muted);">Rate 3 court habits per skill to calibrate your profile.</div>' +
      '</div>' +
      '<div class="mode-switch">' +
      '<button class="mode-btn ' +
      (ui.assessGroup === 'physical' ? 'active' : '') +
      '" data-assess-group="physical" type="button">Physical</button>' +
      '<button class="mode-btn ' +
      (ui.assessGroup === 'technique' ? 'active' : '') +
      '" data-assess-group="technique" type="button">Technique</button>' +
      '</div>' +
      '</div>' +
      axes
        .map(function (axis) {
          var rubric = rubrics[axis.key] || { anchors: '', questions: [] };
          var answers = getRubricValuesForAxis(me, ui.assessGroup, axis.key);
          var score = me.selfStats[ui.assessGroup][axis.key];
          var isOpen = ui.expandedRubricKey === axis.key;

          return (
            '<div class="rubric-card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;cursor:pointer;" data-toggle-rubric="' +
            escapeHtml(axis.key) +
            '">' +
            '<div>' +
            '<div style="font-weight:600;font-size:14.5px;color:var(--text-primary);">' +
            escapeHtml(axis.label) +
            '</div>' +
            '<div style="font-size:12px;color:var(--text-muted);">' +
            escapeHtml(rubric.anchors) +
            '</div>' +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:10px;">' +
            '<span class="rank-chip tabular-nums" id="rubricScore-' +
            escapeHtml(axis.key) +
            '">' +
            formatScore(score) +
            ' / 10</span>' +
            '<span style="font-size:12px;color:var(--text-muted);">' +
            (isOpen ? 'Hide' : 'Open') +
            '</span>' +
            '</div>' +
            '</div>' +
            (isOpen
              ? '<div style="margin-top:8px;">' +
                (rubric.questions || [])
                  .map(function (qText, qIdx) {
                    var qVal = answers[qIdx];
                    return (
                      '<div class="rubric-question">' +
                      '<div style="font-size:13px;color:var(--text-secondary);">' +
                      (qIdx + 1) +
                      '. ' +
                      escapeHtml(qText) +
                      '</div>' +
                      '<div class="slider-row">' +
                      '<input class="range-apple" type="range" min="1" max="10" step="1" value="' +
                      qVal +
                      '" data-rubric-slider="' +
                      escapeHtml(axis.key) +
                      '" data-qidx="' +
                      qIdx +
                      '" />' +
                      '<span class="tabular-nums" style="width:38px;text-align:right;font-weight:600;color:var(--accent-coral);">' +
                      qVal +
                      '/10</span>' +
                      '</div>' +
                      '</div>'
                    );
                  })
                  .join('') +
                '</div>'
              : '') +
            '</div>'
          );
        })
        .join('') +
      '</div>';

    var previewHtml =
      '<div class="card" style="position:sticky;top:24px;">' +
      '<div class="section-head" style="margin-bottom:8px;">' +
      '<div>' +
      '<h3 class="section-title">Live Self Preview</h3>' +
      '<div class="tabular-nums" id="selfCombinedTotals" style="font-size:12.5px;color:var(--text-muted);">Physical ' +
      formatScore(physTotal) +
      '/60 · Technique ' +
      formatScore(techTotal) +
      '/60</div>' +
      '</div>' +
      '<span class="rank-chip tabular-nums" id="selfCombinedChip">' +
      formatScore(physTotal + techTotal) +
      '/120</span>' +
      '</div>' +
      '<div class="field-label" style="text-align:center;">Physical</div>' +
      '<div id="selfPreviewHexPhys" style="min-height:240px;"></div>' +
      '<div class="field-label" style="text-align:center;margin-top:8px;">Technique</div>' +
      '<div id="selfPreviewHexTech" style="min-height:240px;"></div>' +
      '</div>';

    return (
      '<div class="content-stage"><div class="assess-layout">' +
      '<div>' +
      profileFormHtml +
      rubricHtml +
      '</div>' +
      previewHtml +
      '</div></div>'
    );
  }

  function refreshAssessPreviewHexagons() {
    var me = getActivePlayer();
    api('POST', '/api/compute/hexagon', {
      physical: me.selfStats.physical,
      technique: me.selfStats.technique,
      compact: true
    }).then(function (data) {
      var pEl = document.getElementById('selfPreviewHexPhys');
      var tEl = document.getElementById('selfPreviewHexTech');
      if (pEl) pEl.innerHTML = data.physSvg;
      if (tEl) tEl.innerHTML = data.techSvg;
    });
  }

  function bindAssessEvents() {
    refreshAssessPreviewHexagons();

    var saveMeta = document.getElementById('saveProfileMetaBtn');
    if (saveMeta) {
      saveMeta.addEventListener('click', function () {
        var me = getActivePlayer();
        var name = document.getElementById('profName').value.trim() || me.name;
        var jersey = Number(document.getElementById('profJersey').value) || me.jersey;
        var pos = document.getElementById('profPos').value;
        var height = document.getElementById('profHeight').value.trim() || me.height;
        var reach = document.getElementById('profReach').value.trim() || me.reach;
        var goal = document.getElementById('profGoal').value.trim() || me.currentGoal;
        var teamId = document.getElementById('profTeam').value;

        api('POST', '/api/players/update', {
          playerId: me.id,
          name: name,
          jersey: jersey,
          position: pos,
          height: height,
          reach: reach,
          currentGoal: goal,
          teamId: teamId
        }).then(function () {
          renderChrome();
          renderMain();
          showToast('Saved profile for ' + name);
        });
      });
    }

    var custMedia = document.getElementById('assessCustomizeMediaBtn');
    if (custMedia) {
      custMedia.addEventListener('click', function () {
        ui.modal = { type: 'customize', targetId: boot.state.activePlayerId };
        renderModal();
      });
    }

    var addClip = document.getElementById('assessAddClipBtn');
    if (addClip) {
      addClip.addEventListener('click', function () {
        ui.modal = { type: 'clip', targetId: boot.state.activePlayerId };
        renderModal();
      });
    }

    var groupBtns = document.querySelectorAll('[data-assess-group]');
    for (var i = 0; i < groupBtns.length; i++) {
      groupBtns[i].addEventListener('click', function () {
        ui.assessGroup = this.getAttribute('data-assess-group');
        ui.expandedRubricKey =
          ui.assessGroup === 'physical'
            ? boot.staticData.physicalAxes[0].key
            : boot.staticData.techniqueAxes[0].key;
        renderMain();
      });
    }

    var toggles = document.querySelectorAll('[data-toggle-rubric]');
    for (var j = 0; j < toggles.length; j++) {
      toggles[j].addEventListener('click', function () {
        var key = this.getAttribute('data-toggle-rubric');
        ui.expandedRubricKey = ui.expandedRubricKey === key ? null : key;
        renderMain();
      });
    }

    var sliders = document.querySelectorAll('[data-rubric-slider]');
    for (var k = 0; k < sliders.length; k++) {
      sliders[k].addEventListener('input', function () {
        var key = this.getAttribute('data-rubric-slider');
        var qIdx = Number(this.getAttribute('data-qidx'));
        var val = Number(this.value);
        var me = getActivePlayer();
        if (!me.rubricAnswers) me.rubricAnswers = {};
        var arr = getRubricValuesForAxis(me, ui.assessGroup, key).slice();
        arr[qIdx] = val;
        me.rubricAnswers[key] = arr;
        var avg = Math.round(((arr[0] + arr[1] + arr[2]) / 3) * 10) / 10;
        me.selfStats[ui.assessGroup][key] = avg;

        if (this.nextElementSibling) {
          this.nextElementSibling.textContent = val + '/10';
        }
        var scoreChip = document.getElementById('rubricScore-' + key);
        if (scoreChip) scoreChip.textContent = formatScore(avg) + ' / 10';

        var pt = sumStatLocal(me.selfStats.physical);
        var tt = sumStatLocal(me.selfStats.technique);
        var combText = document.getElementById('selfCombinedTotals');
        if (combText) {
          combText.textContent = 'Physical ' + formatScore(pt) + '/60 · Technique ' + formatScore(tt) + '/60';
        }
        var combChip = document.getElementById('selfCombinedChip');
        if (combChip) combChip.textContent = formatScore(pt + tt) + '/120';

        clearTimeout(bindAssessEvents._sliderTimer);
        bindAssessEvents._sliderTimer = setTimeout(function () {
          refreshAssessPreviewHexagons();
          api('POST', '/api/players/update', {
            playerId: me.id,
            selfStats: me.selfStats,
            rubricAnswers: me.rubricAnswers
          });
        }, 80);
      });
    }
  }

  // =========================================================
  // TAB 5: COACHING
  // =========================================================
  function renderGrowthView() {
    return api('POST', '/api/compute/coaching', {}).then(function (data) {
      if (ui.activeTab !== 'growth') return;
      var me = data.player;
      var plan = data.plan || { growthZones: [], hiddenWings: [], topStrengths: [], allStats: [] };
      var filteredItems = ui.growthFocusKey
        ? (plan.allStats || []).filter(function (item) {
            return item.axis.key === ui.growthFocusKey;
          })
        : plan.growthZones || [];

      var allAxes = (boot.staticData.physicalAxes || []).concat(boot.staticData.techniqueAxes || []);

      document.getElementById('appRoot').innerHTML =
        '<div class="content-stage"><section>' +
        '<div class="card" style="margin-bottom:16px;">' +
        '<div class="section-head">' +
        '<div><h1 class="page-title">Coaching · ' +
        escapeHtml(me.name) +
        '</h1></div>' +
        '<div class="filter-pills">' +
        ['All', 'TikTok', 'Instagram', 'YouTube']
          .map(function (plat) {
            return (
              '<button class="pill-btn ' +
              (ui.growthPlatformFilter === plat ? 'active' : '') +
              '" data-growth-platform="' +
              plat +
              '" type="button">' +
              plat +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '</div>' +
        '<div class="split-grid" style="margin-top:8px;">' +
        '<div class="sub-panel">' +
        '<div class="field-label" style="color:var(--accent-sky);">Recommended Focus Areas</div>' +
        '<div class="tag-cloud">' +
        (plan.growthZones || [])
          .map(function (z) {
            return (
              '<button class="pill-btn ' +
              (ui.growthFocusKey === z.axis.key ? 'active' : '') +
              '" data-growth-skill="' +
              escapeHtml(z.axis.key) +
              '" type="button">' +
              escapeHtml(z.axis.label) +
              ' (' +
              formatScore(z.peerVal) +
              '/10)</button>'
            );
          })
          .join('') +
        '<button class="pill-btn ' +
        (!ui.growthFocusKey ? 'active' : '') +
        '" data-growth-skill="" type="button">Recommended 3</button>' +
        '</div>' +
        '</div>' +
        '<div class="sub-panel">' +
        '<div class="field-label" style="color:var(--accent-sage);">Team-Recognized Strengths</div>' +
        '<div class="tag-cloud">' +
        ((plan.hiddenWings || []).length
          ? plan.hiddenWings
              .map(function (hw) {
                return (
                  '<span class="hidden-wing-pill">' +
                  escapeHtml(hw.axis.label) +
                  ' (+' +
                  formatScore(hw.delta) +
                  ' over self)</span>'
                );
              })
              .join('')
          : (plan.topStrengths || [])
              .map(function (st) {
                return (
                  '<span class="hidden-wing-pill">' +
                  escapeHtml(st.axis.label) +
                  ' (' +
                  formatScore(st.peerVal) +
                  '/10)</span>'
                );
              })
              .join('')) +
        '</div>' +
        '</div>' +
        '</div>' +
        '<div style="margin-top:12px;">' +
        '<div class="field-label" style="margin-bottom:6px;">Browse All 12 Skills</div>' +
        '<div class="filter-pills">' +
        allAxes
          .map(function (ax) {
            return (
              '<button class="pill-btn ' +
              (ui.growthFocusKey === ax.key ? 'active' : '') +
              '" data-growth-skill="' +
              escapeHtml(ax.key) +
              '" type="button">' +
              escapeHtml(ax.label) +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '</div>' +
        '</div>' +
        '<div class="growth-grid">' +
        filteredItems.map(renderGrowthCardHtml).join('') +
        '</div>' +
        '</section></div>';

      bindGrowthEvents();
    });
  }

  function bindGrowthEvents() {
    var platBtns = document.querySelectorAll('[data-growth-platform]');
    for (var i = 0; i < platBtns.length; i++) {
      platBtns[i].addEventListener('click', function () {
        ui.growthPlatformFilter = this.getAttribute('data-growth-platform');
        renderMain();
      });
    }

    var skillBtns = document.querySelectorAll('[data-growth-skill]');
    for (var j = 0; j < skillBtns.length; j++) {
      skillBtns[j].addEventListener('click', function () {
        var val = this.getAttribute('data-growth-skill');
        ui.growthFocusKey = val || null;
        renderMain();
      });
    }

    bindChecklistEvents();
  }

  // =========================================================
  // TAB 6: CAPTAIN DRAFT ROOM & COMPARE PLAYERS
  // =========================================================
  function renderDraftView() {
    if (boot.state.viewMode !== 'captain') {
      document.getElementById('appRoot').innerHTML =
        '<div class="content-stage"><div class="card" style="text-align:center;padding:48px 24px;">' +
        '<span class="you-badge" style="margin-bottom:10px;">Captain Access</span>' +
        '<h2 class="page-title" style="margin-bottom:8px;">Draft Room Requires Captain View</h2>' +
        '<p style="max-width:460px;margin:0 auto 18px;color:var(--text-secondary);">Switch to Captain View to inspect peer averages and balance league teams.</p>' +
        '<button class="btn btn-primary" id="unlockCaptainBtn" type="button">Switch to Captain View</button>' +
        '</div></div>';
      bindDraftEvents();
      return Promise.resolve();
    }

    return api('POST', '/api/compute/draft', {
      filterPos: ui.draftFilterPos,
      sortBy: ui.draftSortBy,
      h2hLeftId: ui.h2hLeftId,
      h2hRightId: ui.h2hRightId
    }).then(function (data) {
      if (ui.activeTab !== 'draft') return;
      var poolRows = data.poolRows || [];
      var teams = data.teams || [];
      var h2h = data.h2h || {};

      var entityOptions =
        '<optgroup label="League Players">' +
        (boot.state.players || [])
          .map(function (p) {
            return (
              '<option value="' +
              escapeHtml(p.id) +
              '">#' +
              escapeHtml(p.jersey) +
              ' ' +
              escapeHtml(p.name) +
              ' (' +
              escapeHtml(p.position) +
              ')</option>'
            );
          })
          .join('') +
        '</optgroup>' +
        (data.hqGroups || [])
          .map(function (g) {
            return (
              '<optgroup label="Haikyuu · ' +
              escapeHtml(g.schoolName) +
              '">' +
              (g.players || [])
                .map(function (hp) {
                  return (
                    '<option value="' +
                    escapeHtml(hp.id) +
                    '">#' +
                    escapeHtml(hp.jersey) +
                    ' ' +
                    escapeHtml(hp.name) +
                    ' (' +
                    escapeHtml(hp.position) +
                    ')</option>'
                  );
                })
                .join('') +
              '</optgroup>'
            );
          })
          .join('');

      var planner = boot.state.draftPlanner || {};
      var plannerHtml =
        '<div class="planner-box">' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">' +
        '<div><strong style="font-size:13px;">Custom Draft Planner</strong> <span style="font-size:11.5px;color:var(--text-muted);">Describe your team priorities (e.g. jump, serve-receive, blocking, speed)</span></div>' +
        '<select id="draftPlannerMode" class="select-apple" style="width:auto;">' +
        ['balanced', 'offense', 'defense', 'speed']
          .map(function (m) {
            return (
              '<option value="' +
              m +
              '"' +
              ((planner.balanceMode || 'balanced') === m ? ' selected' : '') +
              '>Mode: ' +
              m.charAt(0).toUpperCase() +
              m.slice(1) +
              '</option>'
            );
          })
          .join('') +
        '</select>' +
        '</div>' +
        '<textarea id="draftPlannerPrompt" class="planner-textarea" placeholder="e.g. Prioritize serve-receive and blocking, spread setters and liberos evenly...">' +
        escapeHtml(planner.customPrompt || '') +
        '</textarea>' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;">' +
        '<span style="font-size:12px;color:var(--text-secondary);">' +
        escapeHtml(planner.lastPlanSummary || 'No custom plan applied yet.') +
        '</span>' +
        '<button class="btn btn-primary" id="runDraftPlannerBtn" type="button">Run Draft Plan</button>' +
        '</div>' +
        '</div>';

      document.getElementById('appRoot').innerHTML =
        '<div class="content-stage"><section>' +
        '<div class="card" style="margin-bottom:16px;">' +
        '<div class="section-head">' +
        '<div><h1 class="page-title">Draft Room &amp; Team Balancer</h1></div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
        '<button class="btn btn-primary" id="autoBalanceDraftBtn" type="button">Auto-Balance Draft</button>' +
        '<button class="btn" id="clearDraftBtn" type="button">Clear</button>' +
        '</div>' +
        '</div>' +
        plannerHtml +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;margin-bottom:12px;">' +
        '<div class="filter-pills">' +
        ['ALL', 'S', 'OH', 'OPP', 'MB', 'L']
          .map(function (pos) {
            return (
              '<button class="pill-btn ' +
              (ui.draftFilterPos === pos ? 'active' : '') +
              '" data-draft-pos="' +
              pos +
              '" type="button">' +
              (pos === 'ALL' ? 'All' : pos) +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="control-group">' +
        '<span class="control-label">Sort by</span>' +
        '<select id="draftSortSelect" class="select-apple" style="width:auto;">' +
        '<option value="weighted"' +
        (ui.draftSortBy === 'weighted' ? ' selected' : '') +
        '>Position Fit (/10)</option>' +
        '<option value="peerTotal"' +
        (ui.draftSortBy === 'peerTotal' ? ' selected' : '') +
        '>Peer Total (/120)</option>' +
        '<option value="physical"' +
        (ui.draftSortBy === 'physical' ? ' selected' : '') +
        '>Physical (/60)</option>' +
        '<option value="technique"' +
        (ui.draftSortBy === 'technique' ? ' selected' : '') +
        '>Technique (/60)</option>' +
        '<option value="sleeper"' +
        (ui.draftSortBy === 'sleeper' ? ' selected' : '') +
        '>Underrated Delta (Peer - Self)</option>' +
        '</select>' +
        '</div>' +
        '</div>' +
        '<div class="draft-table-wrap">' +
        '<table class="draft-table">' +
        '<thead><tr><th>Player</th><th>Pos</th><th>Fit</th><th>Physical</th><th>Technique</th><th>Peer Total</th><th>Self vs. Peer</th><th>Team</th></tr></thead>' +
        '<tbody>' +
        poolRows
          .map(function (r) {
            var deltaStr = (r.sleeperDelta >= 0 ? '+' : '') + formatScore(r.sleeperDelta);
            var deltaColor = r.sleeperDelta >= 1 ? 'var(--accent-sage)' : 'var(--text-secondary)';
            return (
              '<tr>' +
              '<td style="font-weight:500;">' +
              '<button class="btn-link" data-popout-player="' +
              escapeHtml(r.id) +
              '" type="button">#' +
              escapeHtml(r.jersey) +
              ' ' +
              escapeHtml(r.name) +
              '</button>' +
              '</td>' +
              '<td><span class="pos-badge">' +
              escapeHtml(r.position) +
              '</span></td>' +
              '<td class="tabular-nums" style="color:var(--accent-coral);font-weight:600;">' +
              formatScore(r.weighted) +
              '</td>' +
              '<td class="tabular-nums">' +
              formatScore(r.physTotal) +
              '/60</td>' +
              '<td class="tabular-nums">' +
              formatScore(r.techTotal) +
              '/60</td>' +
              '<td class="tabular-nums" style="font-weight:600;">' +
              formatScore(r.peerTotal) +
              '/120</td>' +
              '<td class="tabular-nums" style="color:' +
              deltaColor +
              ';font-weight:500;">' +
              deltaStr +
              '</td>' +
              '<td><select class="select-apple" data-assign-player="' +
              escapeHtml(r.id) +
              '">' +
              '<option value="">Unassigned</option>' +
              (boot.state.draftTeams || [])
                .map(function (t) {
                  return (
                    '<option value="' +
                    escapeHtml(t.id) +
                    '"' +
                    (r.teamId === t.id ? ' selected' : '') +
                    '>' +
                    escapeHtml(t.name) +
                    '</option>'
                  );
                })
                .join('') +
              '</select></td>' +
              '</tr>'
            );
          })
          .join('') +
        '</tbody>' +
        '</table>' +
        '</div>' +
        '</div>' +
        '<div class="draft-teams-grid">' +
        teams
          .map(function (team) {
            return (
              '<div class="team-card team-card-' +
              escapeHtml(team.teamKey) +
              '">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
              '<div>' +
              '<div class="hex-panel-title">' +
              escapeHtml(team.name) +
              '</div>' +
              '<div style="font-size:12px;color:var(--text-muted);">' +
              team.memberCount +
              ' drafted · Avg ' +
              formatScore(team.avgCombined) +
              '/120</div>' +
              '</div>' +
              renderTeamPill(team) +
              '</div>' +
              '<div style="font-size:12px;color:var(--team-' +
              escapeHtml(team.teamKey) +
              '-ink);margin-bottom:8px;font-weight:500;">' +
              escapeHtml(team.gapNote) +
              '</div>' +
              '<div class="tag-cloud" style="margin-bottom:10px;">' +
              ((team.members || []).length
                ? team.members
                    .map(function (m) {
                      return (
                        '<button class="team-pill team-pill-' +
                        escapeHtml(team.teamKey) +
                        '" style="cursor:pointer;" data-popout-player="' +
                        escapeHtml(m.id) +
                        '" type="button">#' +
                        escapeHtml(m.jersey) +
                        ' ' +
                        escapeHtml(m.name) +
                        ' (' +
                        escapeHtml(m.position) +
                        ')</button>'
                      );
                    })
                    .join('')
                : '<span style="font-size:12.5px;color:var(--text-muted);">No players drafted yet</span>') +
              '</div>' +
              '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
              '<div><div class="field-label" style="text-align:center;">Physical</div>' +
              team.physSvg +
              '</div>' +
              '<div><div class="field-label" style="text-align:center;">Technique</div>' +
              team.techSvg +
              '</div>' +
              '</div>' +
              '</div>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="card" style="margin-top:18px;">' +
        '<div class="section-head">' +
        '<div>' +
        '<h2 class="section-title">Compare Players</h2>' +
        '<div style="font-size:12.5px;color:var(--text-muted);">Overlay two league players or compare a player against a Haikyuu!! character.</div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">' +
        '<select id="h2hLeftSelect" class="select-apple" style="width:auto;">' +
        entityOptions +
        '</select>' +
        '<span style="font-size:12.5px;color:var(--text-muted);font-weight:500;">vs.</span>' +
        '<select id="h2hRightSelect" class="select-apple" style="width:auto;">' +
        entityOptions +
        '</select>' +
        '</div>' +
        '</div>' +
        '<div class="legend-row" style="margin-bottom:10px;">' +
        '<span><span class="legend-dot" style="background:' +
        escapeHtml(h2h.leftColor) +
        ';"></span>' +
        escapeHtml(h2h.leftLabel) +
        ' (' +
        formatScore(h2h.leftTotal) +
        '/120)</span>' +
        '<span><span class="legend-dot" style="background:' +
        escapeHtml(h2h.rightColor) +
        ';"></span>' +
        escapeHtml(h2h.rightLabel) +
        ' (' +
        formatScore(h2h.rightTotal) +
        '/120)</span>' +
        '</div>' +
        '<div class="dual-hex-grid">' +
        '<div class="hex-panel"><div class="hex-panel-header"><span class="hex-panel-title">Physical</span></div>' +
        h2h.physSvg +
        '</div>' +
        '<div class="hex-panel"><div class="hex-panel-header"><span class="hex-panel-title">Technique</span></div>' +
        h2h.techSvg +
        '</div>' +
        '</div>' +
        '</div>' +
        '</section></div>';

      bindDraftEvents();
    });
  }

  function bindDraftEvents() {
    var unlockBtn = document.getElementById('unlockCaptainBtn');
    if (unlockBtn) {
      unlockBtn.addEventListener('click', function () {
        api('POST', '/api/state/settings', { viewMode: 'captain' }).then(function () {
          renderChrome();
          renderMain();
        });
      });
    }

    var posBtns = document.querySelectorAll('[data-draft-pos]');
    for (var i = 0; i < posBtns.length; i++) {
      posBtns[i].addEventListener('click', function () {
        ui.draftFilterPos = this.getAttribute('data-draft-pos');
        renderMain();
      });
    }

    var sortSel = document.getElementById('draftSortSelect');
    if (sortSel) {
      sortSel.addEventListener('change', function (e) {
        ui.draftSortBy = e.target.value;
        renderMain();
      });
    }

    var assignSelects = document.querySelectorAll('[data-assign-player]');
    for (var j = 0; j < assignSelects.length; j++) {
      assignSelects[j].addEventListener('change', function () {
        var pid = this.getAttribute('data-assign-player');
        api('POST', '/api/draft/assign', { playerId: pid, teamId: this.value }).then(function () {
          renderChrome();
          renderMain();
        });
      });
    }

    var autoBtn = document.getElementById('autoBalanceDraftBtn');
    if (autoBtn) {
      autoBtn.addEventListener('click', function () {
        api('POST', '/api/draft/autobalance', {}).then(function () {
          renderMain();
          showToast('Teams snake-balanced by peer average');
        });
      });
    }

    var planBtn = document.getElementById('runDraftPlannerBtn');
    if (planBtn) {
      planBtn.addEventListener('click', function () {
        var promptEl = document.getElementById('draftPlannerPrompt');
        var modeEl = document.getElementById('draftPlannerMode');
        api('POST', '/api/draft/plan', {
          customPrompt: promptEl ? promptEl.value : '',
          balanceMode: modeEl ? modeEl.value : 'balanced'
        }).then(function (res) {
          renderMain();
          showToast(res.planSummary ? 'Custom draft plan applied' : 'Draft updated');
        });
      });
    }

    var clearBtn = document.getElementById('clearDraftBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        api('POST', '/api/draft/clear', {}).then(function () {
          renderMain();
        });
      });
    }

    var h2hLeft = document.getElementById('h2hLeftSelect');
    var h2hRight = document.getElementById('h2hRightSelect');
    if (h2hLeft) {
      h2hLeft.value = ui.h2hLeftId;
      h2hLeft.addEventListener('change', function (e) {
        ui.h2hLeftId = e.target.value;
        renderMain();
      });
    }
    if (h2hRight) {
      h2hRight.value = ui.h2hRightId;
      h2hRight.addEventListener('change', function (e) {
        ui.h2hRightId = e.target.value;
        renderMain();
      });
    }

    bindPopoutTriggers();
  }

  function bindPopoutTriggers() {
    var popoutBtns = document.querySelectorAll('[data-popout-player]');
    for (var i = 0; i < popoutBtns.length; i++) {
      popoutBtns[i].addEventListener('click', function () {
        ui.modal = { type: 'popout', targetId: this.getAttribute('data-popout-player') };
        renderModal();
      });
    }
  }

  // =========================================================
  // =========================================================
  // TAB 7: VIDEO ANALYSIS LAB (APPLE VISION + 100-PT RUBRIC)
  // =========================================================
  var SKELETON_EDGES = [
    ['nose', 'neck'],
    ['neck', 'leftShoulder'],
    ['neck', 'rightShoulder'],
    ['leftShoulder', 'leftElbow'],
    ['leftElbow', 'leftWrist'],
    ['rightShoulder', 'rightElbow'],
    ['rightElbow', 'rightWrist'],
    ['neck', 'root'],
    ['root', 'leftHip'],
    ['root', 'rightHip'],
    ['leftHip', 'rightHip'],
    ['leftShoulder', 'rightShoulder'],
    ['leftHip', 'leftKnee'],
    ['leftKnee', 'leftAnkle'],
    ['rightHip', 'rightKnee'],
    ['rightKnee', 'rightAnkle']
  ];

  function pickClosestPoseFrame(frames, tSec) {
    if (!frames || !frames.length) return null;
    var best = frames[0];
    var bestDiff = Math.abs((frames[0].t || 0) - tSec);
    for (var i = 1; i < frames.length; i++) {
      var d = Math.abs((frames[i].t || 0) - tSec);
      if (d < bestDiff) {
        bestDiff = d;
        best = frames[i];
      }
    }
    return best;
  }

  function drawSkeletonOverlay() {
    var video = document.getElementById('analysisVideoEl');
    var canvas = document.getElementById('analysisSkeletonCanvas');
    if (!video || !canvas) return;
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(1, Math.round(rect.width));
    var h = Math.max(1, Math.round(rect.height));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    var report = ui.analysisReport;
    if (!report || !report.frames || !report.frames.length) return;
    if (!ui.analysisShowWireframe && !ui.analysisShowBalls && !ui.analysisShowAngles) return;

    var curT = video.currentTime || 0;
    var frame = pickClosestPoseFrame(report.frames, curT);
    if (!frame || !frame.joints) return;

    var joints = frame.joints;
    var accent = '#EA580C';
    var okCol = '#22C55E';

    if (ui.analysisShowWireframe) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (var i = 0; i < SKELETON_EDGES.length; i++) {
        var a = joints[SKELETON_EDGES[i][0]];
        var b = joints[SKELETON_EDGES[i][1]];
        if (!a || !b || a.c < 0.12 || b.c < 0.12) continue;
        ctx.beginPath();
        ctx.moveTo(a.x * w, a.y * h);
        ctx.lineTo(b.x * w, b.y * h);
        ctx.stroke();
      }
    }

    if (ui.analysisShowBalls) {
      var keys = Object.keys(joints);
      for (var k = 0; k < keys.length; k++) {
        var j = joints[keys[k]];
        if (!j || j.c < 0.12) continue;
        ctx.fillStyle = j.c >= 0.45 ? okCol : '#FACC15';
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(j.x * w, j.y * h, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    if (ui.analysisShowAngles && frame.metrics) {
      ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
      var labels = [];
      if (frame.metrics.kneeAngleL != null && joints.leftKnee) {
        labels.push({ j: joints.leftKnee, txt: 'K:' + frame.metrics.kneeAngleL + '°' });
      }
      if (frame.metrics.elbowAngleR != null && joints.rightElbow) {
        labels.push({ j: joints.rightElbow, txt: 'E:' + frame.metrics.elbowAngleR + '°' });
      }
      for (var li = 0; li < labels.length; li++) {
        var lb = labels[li];
        var lx = lb.j.x * w + 8;
        var ly = lb.j.y * h - 6;
        ctx.fillStyle = 'rgba(17,24,39,0.82)';
        ctx.fillRect(lx - 3, ly - 10, ctx.measureText(lb.txt).width + 6, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(lb.txt, lx, ly);
      }
    }
  }

  function ensureAnalysisBoot() {
    if (ui.analysisData) return Promise.resolve(ui.analysisData);
    return api('GET', '/api/analysis/bootstrap').then(function (data) {
      ui.analysisData = data;
      return data;
    });
  }

  function renderAnalysisView() {
    var root = document.getElementById('appRoot');
    return ensureAnalysisBoot().then(function (data) {
      if (ui.activeTab !== 'analysis') return;
      if (!ui.analysisReport) {
        return api('POST', '/api/analysis/sample', {
          tier: ui.analysisTier,
          focusSkill: ui.analysisFocusSkill,
          playerName: ui.analysisStudentName
        }).then(function (rep) {
          ui.analysisReport = rep;
          paintAnalysisDom(root, data);
        });
      }
      paintAnalysisDom(root, data);
    });
  }

  function paintAnalysisDom(root, data) {
    var rep = ui.analysisReport || {};
    var cal = data.calibration || {};
    var frameComps = cal.frameComparison || [];
    var rubric = data.rubric || [];
    var sm = rep.summaryMetrics || {};
    var cats = rep.categories || [];
    var strengths = rep.strengths || [];
    var flaws = rep.flaws || [];
    var plan = rep.trainingPlan || [];
    var history = (boot.state && boot.state.analysisHistory) || data.history || [];

    var activeVideoUrl = ui.analysisLocalVideoUrl || rep.videoUrl || '/assets/analysis/samples/sample_720p.mp4';
    var catOptions = ['ALL', 'Serve', 'Serve Receive', 'Setting', 'Transition', 'Approach', 'Attack', 'Blocking', 'Net Play', 'Defense', 'Rally IQ'];
    var filteredRubric = (rep.checkpoints || rubric).filter(function (cp) {
      return ui.analysisRubricCat === 'ALL' || cp.category === ui.analysisRubricCat;
    });

    root.innerHTML =
      '<div class="content-stage"><section>' +
      '<div class="card" style="margin-bottom:16px;">' +
      '<div class="section-head">' +
      '<div><h1 class="page-title">Video Analysis Lab</h1><p class="section-sub">Apple Vision skeletal tracking · calibrated on Volleyball 1 (720p), 2 (480p), and 3 (144p grainy) · 100-point coaching rubric</p></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;">' +
      ['720p', '480p', '144p']
        .map(function (tier) {
          return (
            '<button type="button" class="pill-btn ' +
            (ui.analysisTier === tier && !ui.analysisLocalVideoUrl ? 'active' : '') +
            '" data-an-tier="' +
            tier +
            '">Sample ' +
            tier +
            '</button>'
          );
        })
        .join('') +
      '</div></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px;">' +
      '<input id="anStudentInput" class="control-input" style="width:170px;" value="' +
      escapeHtml(ui.analysisStudentName) +
      '" placeholder="Student / Player name" />' +
      '<select id="anSkillSelect" class="select-apple" style="width:auto;">' +
      [
        ['all', 'All Skills (100 pts)'],
        ['serve', 'Focus: Serve'],
        ['serve_receive', 'Focus: Serve Receive'],
        ['setting', 'Focus: Setting'],
        ['spike', 'Focus: Approach / Attack'],
        ['block', 'Focus: Blocking'],
        ['dig', 'Focus: Defense / Dig']
      ]
        .map(function (pair) {
          return '<option value="' + pair[0] + '"' + (ui.analysisFocusSkill === pair[0] ? ' selected' : '') + '>' + pair[1] + '</option>';
        })
        .join('') +
      '</select>' +
      '<label class="btn" style="cursor:pointer;">Upload Video (.mp4/.mov)<input type="file" id="anVideoUploadInput" accept="video/*" style="display:none;" /></label>' +
      (ui.analysisLoading ? '<span class="pos-badge">Analyzing frames…</span>' : '') +
      '</div>' +
      '<div class="analysis-grid">' +
      '<div>' +
      '<div class="video-overlay-wrap">' +
      '<video id="analysisVideoEl" src="' +
      escapeHtml(activeVideoUrl) +
      '" controls playsinline muted loop></video>' +
      '<canvas id="analysisSkeletonCanvas" class="skeleton-canvas"></canvas>' +
      '</div>' +
      '<div class="analysis-toolbar">' +
      renderSwitchButton('anWireSwitch', 'Wireframe', ui.analysisShowWireframe, '', '') +
      renderSwitchButton('anBallsSwitch', 'Joint Balls', ui.analysisShowBalls, '', '') +
      renderSwitchButton('anAnglesSwitch', 'Angles', ui.analysisShowAngles, '', '') +
      '<span style="font-size:11.5px;color:var(--text-muted);margin-left:auto;">' +
      escapeHtml(rep.qualityTier || 'Calibrated') +
      (rep.lowResEnhanced ? ' · Low-Res Upscaled' : '') +
      ' · ' +
      escapeHtml(String(sm.detectedFrames || 0)) +
      '/' +
      escapeHtml(String(sm.sampledFrames || 0)) +
      ' frames tracked</span>' +
      '</div></div>' +
      '<div>' +
      '<div class="score-hero-row">' +
      '<div class="score-hero-box"><div class="score-hero-num tabular-nums">' +
      formatScore(rep.overallScore || 0) +
      '</div><div class="score-hero-grade">GRADE ' +
      escapeHtml(rep.grade || 'B') +
      '</div></div>' +
      '<div><div style="font-weight:700;font-size:14px;">' +
      escapeHtml(rep.playerName || 'Student') +
      '</div><div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">' +
      escapeHtml(rep.source || '') +
      '</div><div style="font-size:11.5px;color:var(--text-muted);margin-top:6px;">Knee avg ' +
      escapeHtml(String(sm.avgKneeDeg || 0)) +
      '° · Elbow max ' +
      escapeHtml(String(sm.maxElbowDeg || 0)) +
      '° · Stance ' +
      escapeHtml(String(sm.avgStanceRatio || 0)) +
      'x · Conf ' +
      escapeHtml(String(Math.round((sm.avgConfidence || 0) * 100))) +
      '%</div></div></div>' +
      '<div class="cat-bar-list">' +
      cats
        .map(function (c) {
          var cls = c.score >= 78 ? 'good' : '';
          return (
            '<div class="cat-bar-row"><span>' +
            escapeHtml(c.category) +
            '</span><div class="cat-bar-track"><div class="cat-bar-fill ' +
            cls +
            '" style="width:' +
            Math.max(4, Math.min(100, c.score)) +
            '%;"></div></div><span class="tabular-nums" style="text-align:right;font-weight:600;">' +
            formatScore(c.score) +
            '</span></div>'
          );
        })
        .join('') +
      '</div></div></div></div>' +
      '<div class="analysis-grid" style="margin-bottom:16px;">' +
      '<div class="card"><h2 class="section-title" style="margin-bottom:8px;">What Works &amp; What to Fix</h2>' +
      '<div style="font-size:11px;font-weight:700;color:var(--accent-sage);margin-bottom:6px;">STRENGTHS DETECTED</div>' +
      strengths
        .slice(0, 4)
        .map(function (s) {
          return '<div style="font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--border-subtle);"><span class="kp-tag good">Good</span> <strong>' + escapeHtml(s.title) + '</strong> — ' + escapeHtml(s.tip) + '</div>';
        })
        .join('') +
      '<div style="font-size:11px;font-weight:700;color:#dc2626;margin:10px 0 6px;">KEY FLAWS TO IMPROVE</div>' +
      (flaws.length
        ? flaws
            .slice(0, 4)
            .map(function (fl) {
              return '<div style="font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--border-subtle);"><span class="kp-tag bad">Fix</span> <strong>' + escapeHtml(fl.title) + '</strong> — ' + escapeHtml(fl.tip) + '</div>';
            })
            .join('')
        : '<div style="font-size:12.5px;color:var(--text-muted);">No major mechanical flaws flagged in this clip.</div>') +
      '</div>' +
      '<div class="card"><h2 class="section-title" style="margin-bottom:8px;">Student Development Plan</h2>' +
      (plan.length
        ? plan
            .map(function (st, idx) {
              return (
                '<div style="padding:8px 0;border-bottom:1px solid var(--border-subtle);">' +
                '<div style="font-size:12px;font-weight:700;">' +
                (idx + 1) +
                '. ' +
                escapeHtml(st.title) +
                ' <span class="pos-badge">' +
                escapeHtml(st.category) +
                '</span></div>' +
                '<div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">' +
                escapeHtml(st.drill) +
                '</div>' +
                '<div style="font-size:11px;color:var(--text-muted);margin-top:2px;">Target: ' +
                escapeHtml(st.metric) +
                '</div></div>'
              );
            })
            .join('')
        : '<p style="font-size:12.5px;color:var(--text-muted);">Upload a grainy phone clip or pick a focus skill to generate targeted drills.</p>') +
      (history.length
        ? '<div style="margin-top:12px;font-size:11px;font-weight:700;color:var(--text-muted);">RECENT ANALYSES (' +
          history.length +
          ')</div>' +
          history
            .slice(0, 4)
            .map(function (h) {
              return '<div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 0;"><span>' + escapeHtml(h.playerName) + ' · ' + escapeHtml(h.qualityTier) + '</span><strong class="tabular-nums">' + formatScore(h.overallScore) + '/100 (' + escapeHtml(h.grade) + ')</strong></div>';
            })
            .join('')
        : '') +
      '</div></div>' +
      '<div class="card" style="margin-bottom:16px;"><h2 class="section-title" style="margin-bottom:10px;">Multi-Resolution Calibration (Volleyball 1, 2 &amp; 3)</h2>' +
      '<div class="cal-tier-grid">' +
      frameComps
        .map(function (fc) {
          var f0 = (fc.frames && fc.frames[0]) || { joints: {}, avgConfidence: 0, metrics: {} };
          var fm = f0.metrics || {};
          return (
            '<div class="cal-tier-card">' +
            '<img src="' +
            escapeHtml(fc.url) +
            '" alt="' +
            escapeHtml(fc.label) +
            '" />' +
            '<div style="font-size:12px;font-weight:700;">' +
            escapeHtml(fc.label) +
            '</div>' +
            '<div style="font-size:11px;color:var(--text-muted);margin-top:2px;">' +
            escapeHtml(String(fc.width)) +
            '×' +
            escapeHtml(String(fc.height)) +
            ' · ' +
            Object.keys(f0.joints || {}).length +
            '/15 joints · ' +
            Math.round((f0.avgConfidence || 0) * 100) +
            '% conf' +
            (f0.lowResEnhanced ? ' · Upscaled' : '') +
            '</div>' +
            '<div style="font-size:11px;color:var(--text-secondary);margin-top:3px;">Knee ' +
            escapeHtml(String(fm.kneeAngleL || '-')) +
            '° / ' +
            escapeHtml(String(fm.kneeAngleR || '-')) +
            '° · Elbow ' +
            escapeHtml(String(fm.elbowAngleL || '-')) +
            '° / ' +
            escapeHtml(String(fm.elbowAngleR || '-')) +
            '°</div></div>'
          );
        })
        .join('') +
      '</div></div>' +
      '<div class="card"><div class="section-head"><h2 class="section-title">100-Point Volleyball Coaching Rubric</h2>' +
      '<div class="filter-pills">' +
      catOptions
        .map(function (c) {
          return (
            '<button type="button" class="pill-btn ' +
            (ui.analysisRubricCat === c ? 'active' : '') +
            '" data-rubric-cat="' +
            escapeHtml(c) +
            '">' +
            escapeHtml(c) +
            '</button>'
          );
        })
        .join('') +
      '</div></div>' +
      '<div class="rubric-scroll"><table class="rubric-table"><thead><tr><th>#</th><th>Category</th><th>Key Point</th><th>Status</th><th>Metric &amp; Source</th></tr></thead><tbody>' +
      filteredRubric
        .map(function (cp) {
          var statusCls = cp.polarity === 'good' ? 'good' : 'bad';
          var statusTxt = cp.passed === true ? 'Pass' : cp.passed === false ? 'Fix' : cp.polarity;
          return (
            '<tr><td class="tabular-nums">' +
            cp.id +
            '</td><td>' +
            escapeHtml(cp.category) +
            '</td><td><strong>' +
            escapeHtml(cp.title) +
            '</strong><div style="font-size:11px;color:var(--text-secondary);">' +
            escapeHtml(cp.tip) +
            '</div></td><td><span class="kp-tag ' +
            statusCls +
            '">' +
            escapeHtml(statusTxt) +
            '</span></td><td>' +
            escapeHtml(cp.metric) +
            '<div style="font-size:10.5px;color:var(--text-muted);margin-top:2px;">' +
            escapeHtml(cp.source) +
            '</div></td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div></div></section></div>';

    bindAnalysisEvents();
    drawSkeletonOverlay();
  }

  function bindAnalysisEvents() {
    var video = document.getElementById('analysisVideoEl');
    if (video) {
      video.addEventListener('timeupdate', drawSkeletonOverlay);
      video.addEventListener('loadeddata', drawSkeletonOverlay);
      video.addEventListener('seeked', drawSkeletonOverlay);
    }

    var tierBtns = document.querySelectorAll('[data-an-tier]');
    for (var i = 0; i < tierBtns.length; i++) {
      tierBtns[i].addEventListener('click', function () {
        var tier = this.getAttribute('data-an-tier');
        if (ui.analysisLocalVideoUrl) {
          try { global.URL.revokeObjectURL(ui.analysisLocalVideoUrl); } catch (e) {}
          ui.analysisLocalVideoUrl = '';
        }
        ui.analysisTier = tier;
        ui.analysisLoading = true;
        paintAnalysisDom(document.getElementById('appRoot'), ui.analysisData || {});
        api('POST', '/api/analysis/sample', {
          tier: tier,
          focusSkill: ui.analysisFocusSkill,
          playerName: ui.analysisStudentName
        })
          .then(function (rep) {
            ui.analysisReport = rep;
            ui.analysisLoading = false;
            paintAnalysisDom(document.getElementById('appRoot'), ui.analysisData || {});
            showToast('Loaded ' + tier + ' reference analysis');
          })
          .catch(function (err) {
            ui.analysisLoading = false;
            showToast('Analysis error: ' + err.message);
          });
      });
    }

    var stInput = document.getElementById('anStudentInput');
    if (stInput) {
      stInput.addEventListener('input', function (e) {
        ui.analysisStudentName = e.target.value;
      });
    }

    var skSel = document.getElementById('anSkillSelect');
    if (skSel) {
      skSel.addEventListener('change', function (e) {
        ui.analysisFocusSkill = e.target.value;
      });
    }

    var upInput = document.getElementById('anVideoUploadInput');
    if (upInput) {
      upInput.addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        if (ui.analysisLocalVideoUrl) {
          try { global.URL.revokeObjectURL(ui.analysisLocalVideoUrl); } catch (err) {}
        }
        ui.analysisLocalVideoUrl = global.URL.createObjectURL(file);
        ui.analysisLoading = true;
        paintAnalysisDom(document.getElementById('appRoot'), ui.analysisData || {});

        var reader = new FileReader();
        reader.onload = function () {
          api('POST', '/api/analysis/upload', {
            filename: file.name,
            dataBase64: reader.result,
            focusSkill: ui.analysisFocusSkill,
            playerName: ui.analysisStudentName || file.name
          })
            .then(function (rep) {
              ui.analysisReport = rep;
              ui.analysisLoading = false;
              paintAnalysisDom(document.getElementById('appRoot'), ui.analysisData || {});
              showToast('Analyzed ' + file.name + ' (' + formatScore(rep.overallScore) + '/100)');
            })
            .catch(function (err) {
              ui.analysisLoading = false;
              paintAnalysisDom(document.getElementById('appRoot'), ui.analysisData || {});
              showToast('Upload failed: ' + err.message);
            });
        };
        reader.readAsDataURL(file);
      });
    }

    var swWire = document.getElementById('anWireSwitch');
    if (swWire) {
      swWire.addEventListener('click', function () {
        ui.analysisShowWireframe = !ui.analysisShowWireframe;
        swWire.setAttribute('aria-checked', ui.analysisShowWireframe ? 'true' : 'false');
        drawSkeletonOverlay();
      });
    }
    var swBalls = document.getElementById('anBallsSwitch');
    if (swBalls) {
      swBalls.addEventListener('click', function () {
        ui.analysisShowBalls = !ui.analysisShowBalls;
        swBalls.setAttribute('aria-checked', ui.analysisShowBalls ? 'true' : 'false');
        drawSkeletonOverlay();
      });
    }
    var swAngles = document.getElementById('anAnglesSwitch');
    if (swAngles) {
      swAngles.addEventListener('click', function () {
        ui.analysisShowAngles = !ui.analysisShowAngles;
        swAngles.setAttribute('aria-checked', ui.analysisShowAngles ? 'true' : 'false');
        drawSkeletonOverlay();
      });
    }

    var catBtns = document.querySelectorAll('[data-rubric-cat]');
    for (var c = 0; c < catBtns.length; c++) {
      catBtns[c].addEventListener('click', function () {
        ui.analysisRubricCat = this.getAttribute('data-rubric-cat');
        paintAnalysisDom(document.getElementById('appRoot'), ui.analysisData || {});
      });
    }
  }

  // =========================================================
  // TAB 8: PERSONAL CLIENT & FINANCE TRACKER
  // =========================================================
  function renderFinanceView() {
    var root = document.getElementById('appRoot');
    return api('GET', '/api/finance').then(function (data) {
      if (ui.activeTab !== 'finance') return;
      var clients = data.clients || [];
      root.innerHTML =
        '<div class="content-stage"><section>' +
        '<div class="card" style="margin-bottom:16px;">' +
        '<div class="section-head"><div><h1 class="page-title">Clients &amp; Lessons</h1><p class="section-sub">Private &amp; group lessons — track your clientele, session counts, and payments</p></div>' +
        '<div style="display:flex;gap:6px;align-items:center;"><span style="font-size:12px;color:var(--text-muted);">Monthly Goal ($)</span>' +
        '<input id="finGoalInput" type="number" class="control-input tabular-nums" style="width:96px;" value="' +
        escapeHtml(String(data.monthlyGoal || 1800)) +
        '" /><button class="btn" id="finSaveGoalBtn" type="button">Save</button></div></div>' +
        '<div class="finance-kpis">' +
        '<div class="finance-kpi"><div class="finance-kpi-label">Collected</div><div class="finance-kpi-val tabular-nums" style="color:var(--accent-sage);">$' +
        formatScore(data.totalCollected || 0) +
        '</div></div>' +
        '<div class="finance-kpi"><div class="finance-kpi-label">Pending</div><div class="finance-kpi-val tabular-nums" style="color:var(--accent-coral);">$' +
        formatScore(data.totalPending || 0) +
        '</div></div>' +
        '<div class="finance-kpi"><div class="finance-kpi-label">Active Clients</div><div class="finance-kpi-val tabular-nums">' +
        escapeHtml(String(data.activeClients || 0)) +
        '</div></div>' +
        '<div class="finance-kpi"><div class="finance-kpi-label">Sessions Done</div><div class="finance-kpi-val tabular-nums">' +
        escapeHtml(String(data.sessionsDelivered || 0)) +
        '</div></div></div>' +
        '<div style="font-size:12px;display:flex;justify-content:space-between;"><span>Goal Progress</span><strong class="tabular-nums">' +
        escapeHtml(String(data.goalPct || 0)) +
        '%</strong></div>' +
        '<div class="finance-goal-track"><div class="finance-goal-fill" style="width:' +
        Math.max(2, Math.min(100, data.goalPct || 0)) +
        '%;"></div></div></div>' +
        '<div class="card" style="margin-bottom:16px;"><h2 class="section-title" style="margin-bottom:10px;">Add Client / Package</h2>' +
        '<div class="finance-form-grid">' +
        '<label class="rail-field"><span class="rail-field-label">Client Name</span><input id="finNameInput" class="control-input" placeholder="e.g. Alex Rivera" /></label>' +
        '<label class="rail-field"><span class="rail-field-label">Position</span><select id="finPosInput" class="control-select"><option>OH</option><option>S</option><option>OPP</option><option>MB</option><option>L</option></select></label>' +
        '<label class="rail-field"><span class="rail-field-label">Lesson / Package</span><select id="finPkgInput" class="control-select"><option>Private 1-on-1</option><option>Group Lesson</option><option>5-Pack</option><option>10-Pack</option><option>Monthly</option></select></label>' +
        '<label class="rail-field"><span class="rail-field-label">Rate ($)</span><input id="finRateInput" type="number" class="control-input tabular-nums" value="65" /></label>' +
        '<label class="rail-field"><span class="rail-field-label">Notes</span><input id="finNotesInput" class="control-input" placeholder="Jump, platform..." /></label>' +
        '<button class="btn btn-primary" id="finAddClientBtn" type="button">+ Add Client</button>' +
        '</div></div>' +
        '<div class="card"><h2 class="section-title" style="margin-bottom:10px;">Client Ledger (' +
        clients.length +
        ')</h2>' +
        '<div class="draft-table-wrap"><table class="draft-table"><thead><tr><th>Client</th><th>Pos</th><th>Package</th><th>Rate</th><th>Sessions</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead><tbody>' +
        clients
          .map(function (c) {
            var pkgTotal = c.package === 'Monthly' ? Number(c.rate || 0) : Number(c.rate || 0) * Number(c.sessionsTotal || 1);
            return (
              '<tr><td><strong>' +
              escapeHtml(c.name) +
              '</strong><div style="font-size:11px;color:var(--text-muted);">' +
              escapeHtml(c.notes || '') +
              '</div></td><td><span class="pos-badge">' +
              escapeHtml(c.position) +
              '</span></td><td>' +
              escapeHtml(c.package) +
              '</td><td class="tabular-nums">$' +
              formatScore(c.rate) +
              '</td><td class="tabular-nums">' +
              escapeHtml(String(c.sessionsUsed)) +
              '/' +
              escapeHtml(String(c.sessionsTotal)) +
              '</td><td class="tabular-nums"><strong>$' +
              formatScore(pkgTotal) +
              '</strong></td><td><span class="kp-tag ' +
              (c.paid ? 'good' : 'bad') +
              '">' +
              (c.paid ? 'Paid' : 'Pending') +
              '</span></td><td style="display:flex;gap:4px;flex-wrap:wrap;">' +
              '<button class="btn" style="padding:3px 7px;font-size:11px;" data-fin-act="incSession" data-fin-id="' + escapeHtml(c.id) + '" type="button">+1</button>' +
              '<button class="btn" style="padding:3px 7px;font-size:11px;" data-fin-act="decSession" data-fin-id="' + escapeHtml(c.id) + '" type="button">-1</button>' +
              '<button class="btn" style="padding:3px 7px;font-size:11px;" data-fin-act="togglePaid" data-fin-id="' + escapeHtml(c.id) + '" type="button">' + (c.paid ? 'Unpaid' : 'Paid') + '</button>' +
              '<button class="btn" style="padding:3px 7px;font-size:11px;" data-fin-del="' + escapeHtml(c.id) + '" type="button">Del</button>' +
              '</td></tr>'
            );
          })
          .join('') +
        '</tbody></table></div></div></section></div>';
      bindFinanceEvents();
    });
  }

  function bindFinanceEvents() {
    var goalBtn = document.getElementById('finSaveGoalBtn');
    if (goalBtn) {
      goalBtn.addEventListener('click', function () {
        var val = Number(document.getElementById('finGoalInput').value || 1800);
        api('POST', '/api/finance/goal', { monthlyGoal: val }).then(function () {
          renderFinanceView();
          showToast('Monthly goal updated');
        });
      });
    }

    var addBtn = document.getElementById('finAddClientBtn');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        var name = (document.getElementById('finNameInput').value || '').trim();
        if (!name) {
          showToast('Enter a client name');
          return;
        }
        api('POST', '/api/finance/client/add', {
          name: name,
          position: document.getElementById('finPosInput').value,
          package: document.getElementById('finPkgInput').value,
          rate: Number(document.getElementById('finRateInput').value || 65),
          notes: document.getElementById('finNotesInput').value || ''
        }).then(function () {
          renderFinanceView();
          showToast('Added client ' + name);
        });
      });
    }

    var actBtns = document.querySelectorAll('[data-fin-act]');
    for (var i = 0; i < actBtns.length; i++) {
      actBtns[i].addEventListener('click', function () {
        api('POST', '/api/finance/client/update', {
          id: this.getAttribute('data-fin-id'),
          action: this.getAttribute('data-fin-act')
        }).then(function () {
          renderFinanceView();
        });
      });
    }

    var delBtns = document.querySelectorAll('[data-fin-del]');
    for (var d = 0; d < delBtns.length; d++) {
      delBtns[d].addEventListener('click', function () {
        api('POST', '/api/finance/client/delete', {
          id: this.getAttribute('data-fin-del')
        }).then(function () {
          renderFinanceView();
          showToast('Client removed');
        });
      });
    }
  }

  // =========================================================
  // MODALS (PEER RATE, JOIN, CLIP, VIDEO, POPOUT, CUSTOMIZE)
  // =========================================================
  // =========================================================
  function renderTapGroup(group, ax, currentVal) {
    var pills = '';
    for (var n = 1; n <= 10; n++) {
      pills +=
        '<button class="tap-pill ' +
        (n === currentVal ? 'active' : '') +
        '" data-tap-group="' +
        group +
        '" data-tap-key="' +
        escapeHtml(ax.key) +
        '" data-tap-val="' +
        n +
        '" type="button">' +
        n +
        '</button>';
    }
    return (
      '<div class="sub-panel" style="padding:10px;">' +
      '<div style="display:flex;justify-content:space-between;font-size:13px;font-weight:500;">' +
      '<span>' +
      escapeHtml(ax.label) +
      '</span>' +
      '<span class="tabular-nums" style="color:var(--accent-coral);font-weight:600;">' +
      currentVal +
      '/10</span>' +
      '</div>' +
      '<div class="tap-pills">' +
      pills +
      '</div>' +
      '</div>'
    );
  }

  function bindCommonModalClose() {
    var backdrop = document.getElementById('modalBackdrop');
    if (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) {
          ui.modal = null;
          renderModal();
        }
      });
    }
    ['closeModalBtn', 'cancelModalBtn'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('click', function () {
          ui.modal = null;
          renderModal();
        });
      }
    });
  }

  function bindPeerModalEvents(target) {
    bindCommonModalClose();

    var tapBtns = document.querySelectorAll('[data-tap-key]');
    for (var i = 0; i < tapBtns.length; i++) {
      tapBtns[i].addEventListener('click', function () {
        var grp = this.getAttribute('data-tap-group');
        var key = this.getAttribute('data-tap-key');
        var val = Number(this.getAttribute('data-tap-val'));
        ui.modal.draft[grp][key] = val;
        renderModal();
      });
    }

    var shoutBtns = document.querySelectorAll('[data-toggle-shoutout]');
    for (var j = 0; j < shoutBtns.length; j++) {
      shoutBtns[j].addEventListener('click', function () {
        var tag = this.getAttribute('data-toggle-shoutout');
        var list = ui.modal.draft.shoutouts;
        var idx = list.indexOf(tag);
        if (idx === -1) list.push(tag);
        else if (list.length > 1) list.splice(idx, 1);
        else {
          showToast('Keep at least one positive endorsement.');
          return;
        }
        renderModal();
      });
    }

    document.getElementById('submitPeerRatingBtn').addEventListener('click', function () {
      var reviewer = getActivePlayer();
      api('POST', '/api/players/rate', {
        targetId: target.id,
        raterName: reviewer.name,
        physical: ui.modal.draft.physical,
        technique: ui.modal.draft.technique,
        shoutouts: ui.modal.draft.shoutouts
      }).then(function () {
        ui.modal = null;
        renderModal();
        renderMain();
        showToast('Submitted rating for ' + target.name);
      });
    });
  }

  function renderModal() {
    var root = document.getElementById('modalRoot');
    if (!ui.modal) {
      root.innerHTML = '';
      return;
    }

    if (ui.modal.type === 'peer') {
      var target = getPlayerById(ui.modal.targetId);
      var draftRating = ui.modal.draft || {
        physical: JSON.parse(JSON.stringify(target.selfStats.physical)),
        technique: JSON.parse(JSON.stringify(target.selfStats.technique)),
        shoutouts: ['Court Energy & Hype']
      };
      ui.modal.draft = draftRating;

      root.innerHTML =
        '<div class="modal-backdrop" id="modalBackdrop">' +
        '<div class="modal-panel">' +
        '<div class="section-head">' +
        '<div><h2 class="section-title">Rate Teammate · #' +
        escapeHtml(target.jersey) +
        ' ' +
        escapeHtml(target.name) +
        '</h2></div>' +
        '<button class="btn btn-sm" id="closeModalBtn" type="button">Close</button>' +
        '</div>' +
        '<div class="field-label" style="margin-bottom:6px;">Physical (1–10)</div>' +
        '<div class="rating-tap-grid" style="margin-bottom:14px;">' +
        (boot.staticData.physicalAxes || [])
          .map(function (ax) {
            return renderTapGroup('physical', ax, Math.round(draftRating.physical[ax.key] || 5));
          })
          .join('') +
        '</div>' +
        '<div class="field-label" style="margin-bottom:6px;">Technique (1–10)</div>' +
        '<div class="rating-tap-grid" style="margin-bottom:14px;">' +
        (boot.staticData.techniqueAxes || [])
          .map(function (ax) {
            return renderTapGroup('technique', ax, Math.round(draftRating.technique[ax.key] || 5));
          })
          .join('') +
        '</div>' +
        '<div class="field-label" style="margin-bottom:8px;">Positive Endorsements (check at least 1)</div>' +
        '<div class="check-grid-2" style="margin-bottom:18px;">' +
        (boot.staticData.shoutoutTags || [])
          .map(function (tag) {
            var isChecked = draftRating.shoutouts.indexOf(tag) !== -1;
            return (
              '<button class="apple-check-item ' +
              (isChecked ? 'is-checked' : '') +
              '" data-toggle-shoutout="' +
              escapeHtml(tag) +
              '" type="button" role="checkbox" aria-checked="' +
              (isChecked ? 'true' : 'false') +
              '">' +
              '<span class="apple-checkbox-box">' +
              (isChecked ? renderCheckSvg() : '') +
              '</span>' +
              '<span>' +
              escapeHtml(tag) +
              '</span>' +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
        '<button class="btn" id="cancelModalBtn" type="button">Cancel</button>' +
        '<button class="btn btn-primary" id="submitPeerRatingBtn" type="button">Submit Rating</button>' +
        '</div>' +
        '</div>' +
        '</div>';

      bindPeerModalEvents(target);
    } else if (ui.modal.type === 'create') {
      root.innerHTML =
        '<div class="modal-backdrop" id="modalBackdrop">' +
        '<div class="modal-panel" style="max-width:520px;">' +
        '<div class="section-head"><h2 class="section-title">New League Player</h2><button class="btn btn-sm" id="closeModalBtn" type="button">Close</button></div>' +
        '<div class="form-grid">' +
        '<div class="field-group"><label class="field-label" for="newName">Full Name</label><input id="newName" class="input-apple" placeholder="e.g. Jordan Kim" /></div>' +
        '<div class="field-group"><label class="field-label" for="newJersey">Jersey #</label><input id="newJersey" class="input-apple" type="number" value="14" /></div>' +
        '<div class="field-group"><label class="field-label" for="newPos">Position</label><select id="newPos" class="input-apple"><option value="OH">OH — Outside Hitter</option><option value="S">S — Setter</option><option value="OPP">OPP — Opposite</option><option value="MB">MB — Middle Blocker</option><option value="L">L — Libero / DS</option></select></div>' +
        '<div class="field-group"><label class="field-label" for="newHeight">Height</label><input id="newHeight" class="input-apple" value="5\'10&quot;" /></div>' +
        '<div class="field-group"><label class="field-label" for="newTeam">Team</label><select id="newTeam" class="input-apple">' +
        '<option value="">Free Agent</option>' +
        (boot.state.draftTeams || [])
          .map(function (t) {
            return '<option value="' + escapeHtml(t.id) + '">' + escapeHtml(t.name) + '</option>';
          })
          .join('') +
        '</select></div>' +
        '</div>' +
        '<div class="field-group" style="margin-top:10px;"><label class="field-label" for="newGoal">Current Focus</label><input id="newGoal" class="input-apple" value="Build consistent serve-receive platform and smart placement." /></div>' +
        '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">' +
        '<button class="btn" id="cancelModalBtn" type="button">Cancel</button>' +
        '<button class="btn btn-primary" id="createPlayerSubmitBtn" type="button">Create Profile</button>' +
        '</div>' +
        '</div>' +
        '</div>';

      bindCommonModalClose();
      document.getElementById('createPlayerSubmitBtn').addEventListener('click', function () {
        var name = document.getElementById('newName').value.trim();
        if (!name) {
          showToast('Please enter a player name.');
          return;
        }
        api('POST', '/api/players', {
          name: name,
          jersey: Number(document.getElementById('newJersey').value) || 14,
          position: document.getElementById('newPos').value,
          height: document.getElementById('newHeight').value.trim() || "5'10\"",
          teamId: document.getElementById('newTeam').value,
          currentGoal: document.getElementById('newGoal').value.trim() || 'Keep growing every set.'
        }).then(function () {
          ui.modal = null;
          ui.activeTab = 'assess';
          renderModal();
          renderChrome();
          renderMain();
          showToast('Created profile for ' + name);
        });
      });
    } else if (ui.modal.type === 'clip') {
      root.innerHTML =
        '<div class="modal-backdrop" id="modalBackdrop">' +
        '<div class="modal-panel" style="max-width:540px;">' +
        '<div class="section-head"><h2 class="section-title">Add Highlight Clip</h2><button class="btn btn-sm" id="closeModalBtn" type="button">Close</button></div>' +
        '<div class="form-grid">' +
        '<div class="field-group"><label class="field-label" for="clipTitle">Play Title</label><input id="clipTitle" class="input-apple" placeholder="e.g. Set 2 Cross-Court Bounce" /></div>' +
        '<div class="field-group"><label class="field-label" for="clipSkill">Skill Tag</label><select id="clipSkill" class="input-apple">' +
        (boot.staticData.techniqueAxes || [])
          .map(function (ax) {
            return '<option value="' + escapeHtml(ax.key) + '">' + escapeHtml(ax.label) + '</option>';
          })
          .join('') +
        '</select></div>' +
        '<div class="field-group"><label class="field-label" for="clipPlatform">Platform</label><select id="clipPlatform" class="input-apple"><option value="TikTok">TikTok</option><option value="Instagram">Instagram</option><option value="YouTube">YouTube</option><option value="Local">Local Video File</option></select></div>' +
        '<div class="field-group"><label class="field-label" for="clipDuration">Duration</label><input id="clipDuration" class="input-apple" value="0:18" /></div>' +
        '</div>' +
        '<div class="field-group" style="margin-top:10px;"><label class="field-label" for="clipUrl">Clip Link (TikTok / Instagram / YouTube)</label><input id="clipUrl" class="input-apple" placeholder="https://..." /></div>' +
        '<div class="field-group" style="margin-top:10px;"><label class="field-label" for="clipFile">Or Upload Local Video</label><input id="clipFile" class="input-apple" type="file" accept="video/*" /></div>' +
        '<div class="field-group" style="margin-top:10px;"><label class="field-label" for="clipSummary">Play Notes</label><input id="clipSummary" class="input-apple" placeholder="What happened on the play?" /></div>' +
        '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">' +
        '<button class="btn" id="cancelModalBtn" type="button">Cancel</button>' +
        '<button class="btn btn-primary" id="saveClipSubmitBtn" type="button">Add Clip</button>' +
        '</div>' +
        '</div>' +
        '</div>';

      bindCommonModalClose();
      document.getElementById('saveClipSubmitBtn').addEventListener('click', function () {
        var target = getPlayerById(ui.modal.targetId);
        var title = document.getElementById('clipTitle').value.trim();
        if (!title) {
          showToast('Please enter a clip title.');
          return;
        }
        var skill = document.getElementById('clipSkill').value;
        var platform = document.getElementById('clipPlatform').value;
        var url = document.getElementById('clipUrl').value.trim();
        var summary = document.getElementById('clipSummary').value.trim() || 'League highlight play.';
        var duration = document.getElementById('clipDuration').value.trim() || '0:20';
        var fileInput = document.getElementById('clipFile');
        var file = fileInput.files && fileInput.files[0];

        var clipId = 'clip-' + Date.now();
        if (file) {
          platform = 'Local';
          localVideoUrls[clipId] = global.URL.createObjectURL(file);
        } else if (!url) {
          url =
            platform === 'TikTok'
              ? 'https://www.tiktok.com/search?q=volleyball%20highlight'
              : platform === 'Instagram'
              ? 'https://www.instagram.com/explore/search/keyword/?q=volleyball%20highlight'
              : 'https://www.youtube.com/results?search_query=volleyball+highlight';
        }

        api('POST', '/api/players/clips', {
          targetId: target.id,
          clip: {
            id: clipId,
            title: title,
            skill: skill,
            platform: platform,
            url: url,
            summary: summary,
            duration: duration
          }
        }).then(function () {
          ui.modal = null;
          renderModal();
          renderMain();
          showToast('Added highlight clip to ' + target.name);
        });
      });
    } else if (ui.modal.type === 'video') {
      var clip = ui.modal.clip;
      var src = localVideoUrls[clip.id];
      root.innerHTML =
        '<div class="modal-backdrop" id="modalBackdrop">' +
        '<div class="modal-panel" style="max-width:680px;">' +
        '<div class="section-head"><h2 class="section-title">' +
        escapeHtml(clip.title) +
        '</h2><button class="btn btn-sm" id="closeModalBtn" type="button">Close</button></div>' +
        (src
          ? '<video controls autoplay style="width:100%;border-radius:2px;background:#000;" src="' +
            escapeHtml(src) +
            '"></video>'
          : '<p style="color:var(--text-muted);">Local video preview expired after page reload. Re-upload the video file to play inline.</p>') +
        '<p style="margin:10px 0 0;font-size:13px;color:var(--text-secondary);">' +
        escapeHtml(clip.summary || '') +
        '</p>' +
        '</div>' +
        '</div>';
      bindCommonModalClose();
    } else if (ui.modal.type === 'popout') {
      var popTargetId = ui.modal.targetId;
      api('POST', '/api/compute/popout', { playerId: popTargetId }).then(function (data) {
        if (!ui.modal || ui.modal.type !== 'popout' || ui.modal.targetId !== popTargetId) return;
        var popPlayer = data.player;
        var popTeam = data.team;
        var popPos = (boot.staticData.positions || {})[popPlayer.position] || { name: popPlayer.position };
        var popShoutouts = data.shoutouts || [];
        var popIsSelf = Boolean(data.isSelf);

        root.innerHTML =
          '<div class="modal-backdrop" id="modalBackdrop">' +
          '<div class="modal-panel discord-popout-card">' +
          '<div class="popout-banner" style="' +
          getPlayerBannerCss(popPlayer, data.bannerFallback) +
          '">' +
          '<span class="discord-banner-tag">' +
          escapeHtml(popTeam ? popTeam.name.toUpperCase() : 'FREE AGENT') +
          '</span>' +
          '<button class="popout-close-btn" id="closeModalBtn" type="button">Close</button>' +
          '</div>' +
          '<div class="popout-body">' +
          renderPlayerAvatarHtml(popPlayer, 'popout-avatar', '', true) +
          '<div style="margin-bottom:10px;">' +
          '<h2 style="margin:0;font-size:20px;font-weight:700;letter-spacing:-0.02em;">' +
          escapeHtml(popPlayer.name) +
          '</h2>' +
          '<div class="profile-handle-line">' +
          escapeHtml(toHandle(popPlayer.name)) +
          ' · ' +
          escapeHtml(popPos.name) +
          ' (' +
          escapeHtml(popPlayer.position) +
          ')</div>' +
          '</div>' +
          '<div class="discord-roles-row" style="margin-bottom:10px;">' +
          popShoutouts
            .map(function (s) {
              return (
                '<span class="discord-role-chip"><span class="role-swatch" style="background:var(--accent-sage);"></span>' +
                escapeHtml(s.tag) +
                ' · ' +
                s.count +
                '</span>'
              );
            })
            .join('') +
          '</div>' +
          '<div class="popout-stat-row">' +
          '<div class="popout-stat-cell"><div class="metric-label">Physical</div><div class="tabular-nums" style="font-weight:700;font-size:15px;">' +
          formatScore(data.physSum) +
          '/60</div></div>' +
          '<div class="popout-stat-cell"><div class="metric-label">Technique</div><div class="tabular-nums" style="font-weight:700;font-size:15px;">' +
          formatScore(data.techSum) +
          '/60</div></div>' +
          '<div class="popout-stat-cell"><div class="metric-label">Fit</div><div class="tabular-nums" style="font-weight:700;font-size:15px;color:var(--accent-coral);">' +
          formatScore(data.fit) +
          '/10</div></div>' +
          '</div>' +
          '<div class="goal-callout" style="margin-bottom:14px;"><strong>Focus</strong>' +
          escapeHtml(popPlayer.currentGoal) +
          '</div>' +
          '<div style="display:flex;gap:8px;">' +
          '<button class="btn btn-primary" style="flex:1;justify-content:center;" id="popoutOpenProfileBtn" type="button">Full Profile</button>' +
          (!popIsSelf
            ? '<button class="btn" id="popoutMessageBtn" type="button">Message</button>' +
              '<button class="btn" id="popoutRateBtn" type="button">Rate</button>'
            : '') +
          '</div>' +
          '</div>' +
          '</div>' +
          '</div>';

        bindCommonModalClose();
        var openProfBtn = document.getElementById('popoutOpenProfileBtn');
        if (openProfBtn) {
          openProfBtn.addEventListener('click', function () {
            api('POST', '/api/state/settings', { selectedPlayerId: popPlayer.id }).then(function () {
              ui.activeTab = 'roster';
              ui.profileSection = 'overview';
              ui.modal = null;
              renderModal();
              renderChrome();
              renderMain();
            });
          });
        }
        var popMsgBtn = document.getElementById('popoutMessageBtn');
        if (popMsgBtn) {
          popMsgBtn.addEventListener('click', function () {
            api('POST', '/api/chat/dm', {
              playerAId: getActivePlayer().id,
              playerBId: popPlayer.id
            }).then(function (res) {
              ui.activeChannelId = res.channelId;
              ui.activeTab = 'chat';
              ui.modal = null;
              renderModal();
              renderChrome();
              renderMain({ scrollChatBottom: true });
            });
          });
        }
        var rateBtn = document.getElementById('popoutRateBtn');
        if (rateBtn) {
          rateBtn.addEventListener('click', function () {
            ui.modal = { type: 'peer', targetId: popPlayer.id };
            renderModal();
          });
        }
      });
    } else if (ui.modal.type === 'customize') {
      var targetPlayer = getPlayerById(ui.modal.targetId);
      var custTeam = getPlayerTeam(targetPlayer.id);
      var custFallback = custTeam
        ? getTeamPalette(custTeam.teamKey).stroke
        : getActiveAccentPalette().stroke;

      if (!ui.modal.draft) {
        ui.modal.draft = {
          name: targetPlayer.name,
          jersey: targetPlayer.jersey,
          avatarUrl: targetPlayer.avatarUrl || '',
          bannerUrl: targetPlayer.bannerUrl || '',
          bannerColor: targetPlayer.bannerColor || '',
          currentGoal: targetPlayer.currentGoal || ''
        };
      }
      var draft = ui.modal.draft;
      var avPresets = boot.staticData.avatarPresets || [];
      var bnPresets = boot.staticData.bannerPresets || [];
      var bnSwatches = boot.staticData.bannerSwatches || [];

      root.innerHTML =
        '<div class="modal-backdrop" id="modalBackdrop">' +
        '<div class="modal-panel" style="max-width:680px;">' +
        '<div class="section-head">' +
        '<h2 class="section-title">Customize Profile · #' +
        escapeHtml(targetPlayer.jersey) +
        ' ' +
        escapeHtml(targetPlayer.name) +
        '</h2>' +
        '<button class="btn btn-sm" id="closeModalBtn" type="button">Close</button>' +
        '</div>' +
        '<div class="profile-preview-card">' +
        '<div class="preview-banner" style="' +
        getPlayerBannerCss(draft, custFallback) +
        '"></div>' +
        '<div class="preview-identity">' +
        renderPlayerAvatarHtml(draft, 'preview-avatar', '', true) +
        '<div>' +
        '<div style="font-size:16px;font-weight:700;color:var(--text-primary);">' +
        escapeHtml(targetPlayer.name) +
        '</div>' +
        '<div style="font-size:12px;color:var(--text-muted);">' +
        escapeHtml(toHandle(targetPlayer.name)) +
        (custTeam ? ' · ' + escapeHtml(custTeam.name) : '') +
        '</div>' +
        '</div>' +
        '</div>' +
        '</div>' +
        '<div class="sub-panel" style="margin-bottom:12px;">' +
        '<div class="section-head" style="margin-bottom:8px;">' +
        '<span class="field-label">PROFILE PICTURE (SQUARE)</span>' +
        '<button class="btn btn-sm" id="clearAvatarBtn" type="button">Reset #' +
        escapeHtml(targetPlayer.jersey) +
        '</button>' +
        '</div>' +
        '<div class="form-grid" style="margin-bottom:10px;">' +
        '<div class="field-group"><label class="field-label" for="customAvatarFileInput">Upload Image</label><input id="customAvatarFileInput" class="input-apple" type="file" accept="image/*" /></div>' +
        '<div class="field-group"><label class="field-label" for="customAvatarUrlInput">Or Image URL</label><div style="display:flex;gap:6px;"><input id="customAvatarUrlInput" class="input-apple" style="flex:1;min-width:0;" placeholder="https://..." value="' +
        (draft.avatarUrl && draft.avatarUrl.indexOf('data:') !== 0 ? escapeHtml(draft.avatarUrl) : '') +
        '" /><button class="btn btn-sm" id="applyAvatarUrlBtn" type="button">Apply</button></div></div>' +
        '</div>' +
        '<div class="field-label" style="margin-bottom:6px;">Quick Court Avatars</div>' +
        '<div class="preset-grid">' +
        avPresets
          .map(function (ap, idx) {
            return (
              '<button class="preset-tile-btn ' +
              (draft.avatarUrl === ap.url ? 'active' : '') +
              '" data-avatar-preset="' +
              idx +
              '" type="button">' +
              '<img class="preset-thumb-avatar" src="' +
              escapeHtml(ap.url) +
              '" alt="' +
              escapeHtml(ap.label) +
              '" />' +
              '<span class="preset-tile-label">' +
              escapeHtml(ap.label) +
              '</span>' +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '</div>' +
        '<div class="sub-panel" style="margin-bottom:12px;">' +
        '<div class="section-head" style="margin-bottom:8px;">' +
        '<span class="field-label">PROFILE BACKGROUND (BANNER)</span>' +
        '<button class="btn btn-sm" id="clearBannerBtn" type="button">Reset Team Default</button>' +
        '</div>' +
        '<div class="form-grid" style="margin-bottom:10px;">' +
        '<div class="field-group"><label class="field-label" for="customBannerFileInput">Upload Background Image</label><input id="customBannerFileInput" class="input-apple" type="file" accept="image/*" /></div>' +
        '<div class="field-group"><label class="field-label" for="customBannerUrlInput">Or Background URL</label><div style="display:flex;gap:6px;"><input id="customBannerUrlInput" class="input-apple" style="flex:1;min-width:0;" placeholder="https://..." value="' +
        (draft.bannerUrl && draft.bannerUrl.indexOf('data:') !== 0 ? escapeHtml(draft.bannerUrl) : '') +
        '" /><button class="btn btn-sm" id="applyBannerUrlBtn" type="button">Apply</button></div></div>' +
        '</div>' +
        '<div class="field-label" style="margin-bottom:6px;">Solid Colors</div>' +
        '<div class="swatch-row" style="margin-bottom:10px;">' +
        bnSwatches
          .map(function (hex) {
            var isAct = !draft.bannerUrl && (draft.bannerColor || '') === hex;
            var bg = hex || custFallback;
            return (
              '<button class="color-swatch-btn ' +
              (isAct ? 'active' : '') +
              '" data-banner-swatch="' +
              escapeHtml(hex) +
              '" style="background:' +
              escapeHtml(bg) +
              ';color:#ffffff;" type="button" title="' +
              (hex ? escapeHtml(hex) : 'Team Default') +
              '">' +
              (hex ? '' : 'Def') +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="field-label" style="margin-bottom:6px;">Court Graphics</div>' +
        '<div class="preset-grid">' +
        bnPresets
          .map(function (bp, idx) {
            return (
              '<button class="preset-tile-btn ' +
              (draft.bannerUrl === bp.url ? 'active' : '') +
              '" data-banner-preset="' +
              idx +
              '" type="button">' +
              '<img class="preset-thumb-banner" src="' +
              escapeHtml(bp.url) +
              '" alt="' +
              escapeHtml(bp.label) +
              '" />' +
              '<span class="preset-tile-label">' +
              escapeHtml(bp.label) +
              '</span>' +
              '</button>'
            );
          })
          .join('') +
        '</div>' +
        '</div>' +
        '<div class="field-group" style="margin-bottom:14px;">' +
        '<label class="field-label" for="customGoalInput">Bio / Current Focus</label>' +
        '<input id="customGoalInput" class="input-apple" value="' +
        escapeHtml(draft.currentGoal) +
        '" />' +
        '</div>' +
        '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
        '<button class="btn" id="cancelModalBtn" type="button">Cancel</button>' +
        '<button class="btn btn-primary" id="saveCustomizeProfileBtn" type="button">Save Profile</button>' +
        '</div>' +
        '</div>' +
        '</div>';

      bindCommonModalClose();

      var goalInp = document.getElementById('customGoalInput');
      if (goalInp) {
        goalInp.addEventListener('input', function (e) {
          ui.modal.draft.currentGoal = e.target.value;
        });
      }

      var avFile = document.getElementById('customAvatarFileInput');
      if (avFile) {
        avFile.addEventListener('change', function () {
          var f = this.files && this.files[0];
          if (!f) return;
          compressImageFile(f, 256, 256, function (dataUrl) {
            ui.modal.draft.avatarUrl = dataUrl;
            renderModal();
          });
        });
      }

      var bnFile = document.getElementById('customBannerFileInput');
      if (bnFile) {
        bnFile.addEventListener('change', function () {
          var f = this.files && this.files[0];
          if (!f) return;
          compressImageFile(f, 1040, 260, function (dataUrl) {
            ui.modal.draft.bannerUrl = dataUrl;
            ui.modal.draft.bannerColor = '';
            renderModal();
          });
        });
      }

      var applyAvBtn = document.getElementById('applyAvatarUrlBtn');
      if (applyAvBtn) {
        applyAvBtn.addEventListener('click', function () {
          ui.modal.draft.avatarUrl = document.getElementById('customAvatarUrlInput').value.trim();
          renderModal();
        });
      }

      var applyBnBtn = document.getElementById('applyBannerUrlBtn');
      if (applyBnBtn) {
        applyBnBtn.addEventListener('click', function () {
          var val = document.getElementById('customBannerUrlInput').value.trim();
          ui.modal.draft.bannerUrl = val;
          if (val) ui.modal.draft.bannerColor = '';
          renderModal();
        });
      }

      document.getElementById('clearAvatarBtn').addEventListener('click', function () {
        ui.modal.draft.avatarUrl = '';
        renderModal();
      });
      document.getElementById('clearBannerBtn').addEventListener('click', function () {
        ui.modal.draft.bannerUrl = '';
        ui.modal.draft.bannerColor = '';
        renderModal();
      });

      var avPresetBtns = document.querySelectorAll('[data-avatar-preset]');
      for (var apIdx = 0; apIdx < avPresetBtns.length; apIdx++) {
        avPresetBtns[apIdx].addEventListener('click', function () {
          var preset = avPresets[Number(this.getAttribute('data-avatar-preset'))];
          if (preset) {
            ui.modal.draft.avatarUrl = preset.url;
            renderModal();
          }
        });
      }

      var bnSwatchBtns = document.querySelectorAll('[data-banner-swatch]');
      for (var swIdx = 0; swIdx < bnSwatchBtns.length; swIdx++) {
        bnSwatchBtns[swIdx].addEventListener('click', function () {
          ui.modal.draft.bannerUrl = '';
          ui.modal.draft.bannerColor = this.getAttribute('data-banner-swatch');
          renderModal();
        });
      }

      var bnPresetBtns = document.querySelectorAll('[data-banner-preset]');
      for (var bpIdx = 0; bpIdx < bnPresetBtns.length; bpIdx++) {
        bnPresetBtns[bpIdx].addEventListener('click', function () {
          var preset = bnPresets[Number(this.getAttribute('data-banner-preset'))];
          if (preset) {
            ui.modal.draft.bannerUrl = preset.url;
            ui.modal.draft.bannerColor = '';
            renderModal();
          }
        });
      }

      document.getElementById('saveCustomizeProfileBtn').addEventListener('click', function () {
        var goalEl = document.getElementById('customGoalInput');
        var nextGoal = goalEl ? goalEl.value.trim() || targetPlayer.currentGoal : targetPlayer.currentGoal;
        api('POST', '/api/players/update', {
          playerId: targetPlayer.id,
          avatarUrl: ui.modal.draft.avatarUrl || '',
          bannerUrl: ui.modal.draft.bannerUrl || '',
          bannerColor: ui.modal.draft.bannerColor || '',
          currentGoal: nextGoal
        }).then(function () {
          ui.modal = null;
          renderModal();
          renderChrome();
          renderMain();
          showToast('Updated profile for ' + targetPlayer.name);
        });
      });
    }
  }

  // =========================================================
  // GLOBAL SHELL LISTENERS & BOOTSTRAP
  // =========================================================
  function initGlobalEvents() {
    document.getElementById('activePlayerSelect').addEventListener('change', function (e) {
      api('POST', '/api/state/settings', { activePlayerId: e.target.value }).then(function () {
        renderChrome();
        renderMain();
      });
    });

    document.getElementById('captainSwitch').addEventListener('click', function () {
      var nextMode = boot.state.viewMode === 'captain' ? 'player' : 'captain';
      api('POST', '/api/state/settings', { viewMode: nextMode }).then(function () {
        renderChrome();
        renderMain();
      });
    });

    var paletteSelect = document.getElementById('paletteSelect');
    if (paletteSelect) {
      paletteSelect.addEventListener('change', function (e) {
        api('POST', '/api/state/settings', { palette: e.target.value, theme: 'light' }).then(function () {
          renderChrome();
          renderMain();
        });
      });
    }

    document.getElementById('themeSwitch').addEventListener('click', function () {
      var nextTheme = boot.state.theme === 'dark' ? 'light' : 'dark';
      api('POST', '/api/state/settings', { theme: nextTheme }).then(function () {
        renderChrome();
        renderMain();
      });
    });

    document.getElementById('createPlayerOpenBtn').addEventListener('click', function () {
      closeMobileDrawer();
      ui.modal = { type: 'create' };
      renderModal();
    });

    var mobJoinBtn = document.getElementById('mobileJoinBtn');
    if (mobJoinBtn) {
      mobJoinBtn.addEventListener('click', function () {
        closeMobileDrawer();
        ui.modal = { type: 'create' };
        renderModal();
      });
    }

    var mobSetBtn = document.getElementById('mobileSettingsBtn');
    var mobBd = document.getElementById('mobileSettingsBackdrop');
    if (mobSetBtn) {
      mobSetBtn.addEventListener('click', function () {
        var rail = document.getElementById('leftRail');
        var opening = rail && !rail.classList.contains('mobile-drawer-open');
        if (rail) rail.classList.toggle('mobile-drawer-open', opening);
        if (mobBd) mobBd.classList.toggle('open', opening);
        mobSetBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
      });
    }
    if (mobBd) {
      mobBd.addEventListener('click', closeMobileDrawer);
    }

    document.getElementById('resetDemoBtn').addEventListener('click', function () {
      Object.keys(localVideoUrls).forEach(function (cid) {
        try {
          global.URL.revokeObjectURL(localVideoUrls[cid]);
        } catch (e) {}
        delete localVideoUrls[cid];
      });
      api('POST', '/api/state/reset', {}).then(function () {
        closeMobileDrawer();
        renderChrome();
        renderMain();
        showToast('League data reset');
      });
    });

    var navTabs = document.querySelectorAll('.rail-nav-btn');
    for (var i = 0; i < navTabs.length; i++) {
      navTabs[i].addEventListener('click', function () {
        ui.activeTab = this.getAttribute('data-tab');
        closeMobileDrawer();
        renderChrome();
        renderMain();
      });
    }

    var metricsBadge = document.getElementById('rustMetricsBadge');
    if (metricsBadge) {
      metricsBadge.addEventListener('click', function () {
        syncStateFromServer(true, 'manual');
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && ui.modal) {
        ui.modal = null;
        renderModal();
      }
    });
  }

  api('GET', '/api/bootstrap')
    .then(function (data) {
      boot = data;
      restoreLiveUiSnapshot();
      initGlobalEvents();
      renderChrome();
      renderMain();
      connectLiveUpdater();
    })
    .catch(function (err) {
      document.getElementById('appRoot').innerHTML =
        '<div class="content-stage"><div class="card"><strong>Failed loading CourtRank Rust Core</strong><p>' +
        escapeHtml(err.message) +
        '</p></div></div>';
    });
})(window);
