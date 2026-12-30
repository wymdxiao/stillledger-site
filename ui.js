(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  // 按分类名称稳定绑定颜色，避免切换口径排序变化时颜色漂移
  var CATEGORY_COLOR_MAP = {
    '居住': '#0f6852',
    '餐饮': '#c47d24',
    '购物': '#2f6ea8',
    '休闲': '#785fa8',
    '出行': '#238c7c'
  };
  var FALLBACK_COLORS = ['#0f6852', '#238c7c', '#2f6ea8', '#c47d24', '#785fa8'];

  var MONTH_LABELS = {
    '2026-04': '2026年4月',
    '2026-05': '2026年5月',
    '2026-06': '2026年6月'
  };
  var BASIS_COPY = {
    cash: {
      label: '现金实付',
      title: '现金实付口径说明',
      text: '支出按照实际付款日期计入当月报表，直观反映真实资金流出节奏。'
    },
    accrual: {
      label: '按月摊销',
      title: '按月摊销口径说明',
      text: '跨月或年度大额支出按受益月份均匀分摊，减少单月集中付款带来的波动。'
    }
  };

  function getCategoryColor(name, idx) {
    if (name && Object.prototype.hasOwnProperty.call(CATEGORY_COLOR_MAP, name)) {
      return CATEGORY_COLOR_MAP[name];
    }
    return FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function addCommas(numStr) {
    var parts = numStr.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  // 始终保留两位小数，配合 tabular-nums 消除切换月份/口径时的宽度抖动
  function formatExactRMB(value) {
    var num = Number(value);
    if (!isFinite(num)) return '--';
    var sign = num < 0 ? '-' : '';
    return sign + '\u00a5' + addCommas(Math.abs(num).toFixed(2));
  }

  function formatSignedRMB(value) {
    var num = Number(value);
    if (!isFinite(num)) return '--';
    if (num > 0) return '+\u00a5' + addCommas(num.toFixed(2));
    if (num < 0) return '-\u00a5' + addCommas(Math.abs(num).toFixed(2));
    return '\u00a50.00';
  }

  function formatShortRMB(value) {
    var num = Number(value);
    if (!isFinite(num)) return '';
    if (Math.abs(num) >= 1000) {
      return '\u00a5' + (num / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    }
    return '\u00a5' + Math.round(num);
  }

  function createSvgEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        el.setAttribute(key, String(attrs[key]));
      });
    }
    return el;
  }

  function initNavigation() {
    var toggle = document.getElementById('nav-toggle');
    var nav = document.getElementById('site-nav');
    var header = document.getElementById('top');

    if (nav) {
      var pathname = (window.location.pathname || '').replace(/\\/g, '/');
      var fileName = pathname.split('/').pop() || 'index.html';
      nav.querySelectorAll('a[href]').forEach(function (link) {
        var href = link.getAttribute('href');
        if (href && href === fileName && (fileName === 'privacy.html' || fileName === 'terms.html')) {
          link.setAttribute('aria-current', 'page');
        }
      });
    }

    if (!toggle || !nav) return;

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      nav.classList.toggle('is-open', open);
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    nav.addEventListener('click', function (event) {
      if (event.target && event.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });

    document.addEventListener('click', function (event) {
      if (nav.classList.contains('is-open') && header && !header.contains(event.target)) {
        setOpen(false);
      }
    });
  }

  function initHeroCta() {
    var cta = document.getElementById('hero-demo-cta');
    var demo = document.getElementById('demo');
    if (!cta || !demo) return;
    cta.addEventListener('click', function () {
      window.setTimeout(function () {
        if (typeof demo.focus === 'function') demo.focus({ preventScroll: true });
      }, 280);
    });
  }

  function initHeroPreview() {
    if (!window.StillLedger || typeof window.StillLedger.report !== 'function') return;
    try {
      var cash = window.StillLedger.report('2026-06', 'cash');
      var accrual = window.StillLedger.report('2026-06', 'accrual');
      var set = function (id, val) {
        var el = document.getElementById(id);
        if (el) el.textContent = formatExactRMB(val);
      };
      set('preview-networth', cash.netWorth);
      set('preview-assets', cash.assets);
      set('preview-debt', cash.debt);
      set('preview-cash-spend', cash.expense);
      set('preview-accrual-spend', accrual.expense);
    } catch (_err) {
      // 保留静态兜底值
    }
  }

  function initReveal() {
    var targets = document.querySelectorAll('.reveal');
    if (!targets.length || prefersReducedMotion() || typeof window.IntersectionObserver !== 'function') return;
    document.documentElement.classList.add('js-ready');
    var observer = new window.IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    targets.forEach(function (el) { observer.observe(el); });
  }

  function buildSmoothPath(points) {
    if (!points.length) return '';
    if (points.length === 1) return 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
    var d = 'M ' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
    for (var i = 0; i < points.length - 1; i++) {
      var p0 = points[Math.max(0, i - 1)];
      var p1 = points[i];
      var p2 = points[i + 1];
      var p3 = points[Math.min(points.length - 1, i + 2)];
      var cp1x = p1.x + (p2.x - p0.x) / 6;
      var cp1y = p1.y + (p2.y - p0.y) / 6;
      var cp2x = p2.x - (p3.x - p1.x) / 6;
      var cp2y = p2.y - (p3.y - p1.y) / 6;
      var minY = Math.min(p1.y, p2.y);
      var maxY = Math.max(p1.y, p2.y);
      cp1y = Math.max(minY - 8, Math.min(maxY + 8, cp1y));
      cp2y = Math.max(minY - 8, Math.min(maxY + 8, cp2y));
      d += ' C ' + cp1x.toFixed(1) + ' ' + cp1y.toFixed(1) + ', ' + cp2x.toFixed(1) + ' ' + cp2y.toFixed(1) + ', ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
    }
    return d;
  }

  function initDemo() {
    var demoBody = document.getElementById('demo-body');
    var demoFallback = document.getElementById('demo-fallback');
    if (!demoBody) return;

    var monthTabs = Array.prototype.slice.call(document.querySelectorAll('.month-tab'));
    var basisSwitch = document.getElementById('basis-switch');
    var basisBtns = Array.prototype.slice.call(document.querySelectorAll('.basis-btn'));
    var liveEl = document.getElementById('demo-live');

    var kpiEls = {
      expense: document.getElementById('kpi-expense'),
      income: document.getElementById('kpi-income'),
      balance: document.getElementById('kpi-balance'),
      netWorth: document.getElementById('kpi-networth')
    };
    var modeChipEl = document.getElementById('kpi-mode-chip');
    var refundEl = document.getElementById('kpi-refund');
    var assetsDebtEl = document.getElementById('kpi-assets-debt');

    var trendSvg = document.getElementById('trend-svg');
    var trendAxis = document.getElementById('trend-axis');
    var trendReadout = document.getElementById('trend-readout');

    var catList = document.getElementById('category-list');
    var catHint = document.getElementById('cat-hint');

    var txList = document.getElementById('tx-list');
    var txFilterPill = document.getElementById('tx-filter-pill');
    var txResetBtn = document.getElementById('tx-filter-reset');
    var txScopeNote = document.getElementById('tx-scope-note');

    var billsList = document.getElementById('bills-list');
    var billsTotalEl = document.getElementById('bills-total');

    var basisNoteTitle = document.getElementById('basis-note-title');
    var basisNoteText = document.getElementById('basis-note-text');

    if (!window.StillLedger || typeof window.StillLedger.report !== 'function') {
      demoBody.hidden = true;
      if (demoFallback) demoFallback.hidden = false;
      return;
    }

    var state = {
      month: '2026-06',
      basis: 'cash',
      activeCategory: null,
      activeTrendIndex: 5,
      report: null,
      kpiNumbers: { expense: null, income: null, balance: null, netWorth: null },
      rafId: null
    };

    function animateKpis(nextValues) {
      if (state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }

      var keys = ['expense', 'income', 'balance', 'netWorth'];
      var hasPrev = keys.every(function (k) { return typeof state.kpiNumbers[k] === 'number'; });

      if (!hasPrev || prefersReducedMotion() || typeof window.requestAnimationFrame !== 'function') {
        keys.forEach(function (k) {
          state.kpiNumbers[k] = nextValues[k];
          if (kpiEls[k]) kpiEls[k].textContent = formatExactRMB(nextValues[k]);
        });
        return;
      }

      var startValues = {};
      keys.forEach(function (k) { startValues[k] = state.kpiNumbers[k]; });
      var duration = 220;
      var startTime = window.performance && window.performance.now ? window.performance.now() : Date.now();

      function step(now) {
        var progress = Math.min(1, ((typeof now === 'number' ? now : Date.now()) - startTime) / duration);
        var eased = 1 - Math.pow(1 - progress, 3);
        keys.forEach(function (k) {
          var val = startValues[k] + (nextValues[k] - startValues[k]) * eased;
          state.kpiNumbers[k] = progress >= 1 ? nextValues[k] : val;
          if (kpiEls[k]) kpiEls[k].textContent = formatExactRMB(state.kpiNumbers[k]);
        });
        if (progress < 1) {
          state.rafId = window.requestAnimationFrame(step);
        } else {
          state.rafId = null;
        }
      }

      state.rafId = window.requestAnimationFrame(step);
    }

    function renderTrend(trend) {
      if (!trendSvg || !trendAxis) return;
      while (trendSvg.firstChild) trendSvg.removeChild(trendSvg.firstChild);
      while (trendAxis.firstChild) trendAxis.removeChild(trendAxis.firstChild);

      if (!Array.isArray(trend) || !trend.length) {
        if (trendReadout) trendReadout.textContent = '--';
        return;
      }
      if (state.activeTrendIndex < 0 || state.activeTrendIndex >= trend.length) {
        state.activeTrendIndex = trend.length - 1;
      }

      trendAxis.style.gridTemplateColumns = 'repeat(' + trend.length + ', minmax(0, 1fr))';

      var width = 580;
      var height = 216;
      var padLeft = 56;
      var padRight = 24;
      var padTop = 44;
      var padBottom = 20;
      var plotW = width - padLeft - padRight;
      var plotH = height - padTop - padBottom;

      var values = trend.map(function (item) { return Number(item.value) || 0; });
      var minVal = Math.min.apply(null, values);
      var maxVal = Math.max.apply(null, values);
      var yMin = Math.max(0, Math.floor((minVal * 0.72) / 100) * 100);
      var yMax = maxVal > 0 ? Math.ceil((maxVal * 1.12) / 100) * 100 : 100;
      if (yMax - yMin < 100) { yMin = 0; yMax = Math.max(100, yMax); }

      var points = trend.map(function (item, idx) {
        var ratioX = trend.length > 1 ? idx / (trend.length - 1) : 0.5;
        var ratioY = ((Number(item.value) || 0) - yMin) / (yMax - yMin);
        return {
          x: padLeft + ratioX * plotW,
          y: padTop + (1 - ratioY) * plotH,
          label: item.label || '',
          value: Number(item.value) || 0
        };
      });

      var defs = createSvgEl('defs');
      var grad = createSvgEl('linearGradient', { id: 'trendAreaGrad', x1: '0', y1: '0', x2: '0', y2: '1' });
      grad.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#0f6852', 'stop-opacity': '0.22' }));
      grad.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#0f6852', 'stop-opacity': '0.01' }));
      defs.appendChild(grad);
      trendSvg.appendChild(defs);

      [0, 0.5, 1].forEach(function (step) {
        var gy = padTop + step * plotH;
        var tickVal = yMax - step * (yMax - yMin);
        trendSvg.appendChild(createSvgEl('line', {
          x1: padLeft, y1: gy.toFixed(1), x2: width - padRight, y2: gy.toFixed(1), class: 'trend-grid-line'
        }));
        var tick = createSvgEl('text', {
          x: padLeft - 8, y: (gy + 4).toFixed(1), 'text-anchor': 'end', class: 'trend-y-label'
        });
        tick.textContent = formatShortRMB(tickVal);
        trendSvg.appendChild(tick);
      });

      var lineD = buildSmoothPath(points);
      var baseY = (height - padBottom).toFixed(1);
      var areaD = lineD + ' L ' + points[points.length - 1].x.toFixed(1) + ' ' + baseY + ' L ' + points[0].x.toFixed(1) + ' ' + baseY + ' Z';
      trendSvg.appendChild(createSvgEl('path', { d: areaD, class: 'trend-area' }));

      var guideLine = createSvgEl('line', {
        x1: points[state.activeTrendIndex].x.toFixed(1), y1: padTop,
        x2: points[state.activeTrendIndex].x.toFixed(1), y2: baseY, class: 'trend-guide'
      });
      trendSvg.appendChild(guideLine);
      trendSvg.appendChild(createSvgEl('path', { d: lineD, class: 'trend-line' }));

      // 选中点浮标胶囊
      var calloutGroup = createSvgEl('g', { 'pointer-events': 'none' });
      var calloutBg = createSvgEl('rect', { width: 92, height: 24, rx: 12, class: 'trend-callout-bg' });
      var calloutText = createSvgEl('text', { 'text-anchor': 'middle', class: 'trend-callout-text' });
      calloutGroup.appendChild(calloutBg);
      calloutGroup.appendChild(calloutText);

      var dotNodes = [];
      var haloNodes = [];
      var axisButtons = [];

      function setActivePoint(index) {
        state.activeTrendIndex = index;
        var pt = points[index];
        guideLine.setAttribute('x1', pt.x.toFixed(1));
        guideLine.setAttribute('x2', pt.x.toFixed(1));

        dotNodes.forEach(function (dot, i) {
          var active = i === index;
          dot.classList.toggle('is-active', active);
          dot.setAttribute('r', active ? '6.5' : '4.5');
        });
        haloNodes.forEach(function (halo, i) {
          var active = i === index;
          halo.setAttribute('r', active ? '13' : '0');
          halo.setAttribute('opacity', active ? '1' : '0');
        });
        axisButtons.forEach(function (btn, i) {
          var active = i === index;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        var label = formatExactRMB(pt.value);
        calloutText.textContent = label;
        var pillW = Math.max(82, label.length * 7.8 + 16);
        var cx = Math.max(padLeft + pillW / 2, Math.min(width - padRight - pillW / 2, pt.x));
        var cy = Math.max(8, pt.y - 38);
        calloutBg.setAttribute('x', (cx - pillW / 2).toFixed(1));
        calloutBg.setAttribute('y', cy.toFixed(1));
        calloutBg.setAttribute('width', pillW.toFixed(1));
        calloutText.setAttribute('x', cx.toFixed(1));
        calloutText.setAttribute('y', (cy + 16).toFixed(1));

        if (trendReadout) {
          trendReadout.textContent = pt.label + '净支出 ' + formatExactRMB(pt.value);
        }
      }

      points.forEach(function (pt, idx) {
        var halo = createSvgEl('circle', {
          cx: pt.x.toFixed(1), cy: pt.y.toFixed(1),
          r: idx === state.activeTrendIndex ? '13' : '0',
          opacity: idx === state.activeTrendIndex ? '1' : '0',
          class: 'trend-dot-halo'
        });
        trendSvg.appendChild(halo);
        haloNodes.push(halo);

        var dot = createSvgEl('circle', {
          cx: pt.x.toFixed(1), cy: pt.y.toFixed(1),
          r: idx === state.activeTrendIndex ? '6.5' : '4.5',
          class: idx === state.activeTrendIndex ? 'trend-dot is-active' : 'trend-dot'
        });
        dot.addEventListener('mouseenter', function () { setActivePoint(idx); });
        dot.addEventListener('click', function () { setActivePoint(idx); });
        trendSvg.appendChild(dot);
        dotNodes.push(dot);

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = idx === state.activeTrendIndex ? 'trend-month-btn is-active' : 'trend-month-btn';
        btn.textContent = pt.label;
        btn.setAttribute('aria-pressed', idx === state.activeTrendIndex ? 'true' : 'false');
        btn.setAttribute('aria-label', pt.label + '净支出 ' + formatExactRMB(pt.value));
        btn.addEventListener('click', function () { setActivePoint(idx); });
        btn.addEventListener('mouseenter', function () { setActivePoint(idx); });
        btn.addEventListener('focus', function () { setActivePoint(idx); });
        btn.addEventListener('keydown', function (event) {
          var nextIdx = null;
          if (event.key === 'ArrowRight') nextIdx = (idx + 1) % points.length;
          else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + points.length) % points.length;
          if (nextIdx !== null) {
            event.preventDefault();
            axisButtons[nextIdx].focus();
            setActivePoint(nextIdx);
          }
        });
        trendAxis.appendChild(btn);
        axisButtons.push(btn);
      });

      trendSvg.appendChild(calloutGroup);
      setActivePoint(state.activeTrendIndex);
    }

    function renderTransactions(transactions) {
      if (!txList) return;
      while (txList.firstChild) txList.removeChild(txList.firstChild);

      var list = Array.isArray(transactions) ? transactions : [];
      var filtered = state.activeCategory
        ? list.filter(function (item) { return item.category === state.activeCategory; })
        : list;

      if (txFilterPill) {
        txFilterPill.hidden = !state.activeCategory;
        if (state.activeCategory) {
          txFilterPill.textContent = '筛选：' + state.activeCategory + ' · ' + filtered.length + ' 笔';
        }
      }
      if (txResetBtn) txResetBtn.hidden = !state.activeCategory;
      if (txScopeNote) {
        txScopeNote.textContent = state.activeCategory ? '' : '转账不计入收支';
      }

      if (!filtered.length) {
        var empty = document.createElement('li');
        empty.className = 'tx-empty';
        empty.textContent = '当前筛选分类下暂无示例明细记录。';
        txList.appendChild(empty);
        return;
      }

      filtered.forEach(function (tx) {
        var li = document.createElement('li');
        li.className = 'tx-item';

        var dateEl = document.createElement('span');
        dateEl.className = 'tx-date';
        dateEl.textContent = tx.date || '';

        var mainEl = document.createElement('div');
        mainEl.className = 'tx-main';

        var descEl = document.createElement('span');
        descEl.className = 'tx-desc';
        descEl.textContent = tx.description || '';

        var catEl = document.createElement('span');
        catEl.className = 'tx-cat';
        catEl.textContent = tx.category || '';

        mainEl.appendChild(descEl);
        mainEl.appendChild(catEl);

        var amountNum = Number(tx.amount) || 0;
        var isIncome = tx.category === '收入';
        var isRefund = !isIncome && amountNum > 0;

        if (isIncome || isRefund) {
          var badge = document.createElement('span');
          badge.className = isIncome ? 'tx-kind-badge tx-kind-income' : 'tx-kind-badge tx-kind-refund';
          badge.textContent = isIncome ? '收入' : '退款冲抵';
          mainEl.appendChild(badge);
        }

        var amountEl = document.createElement('span');
        amountEl.className = isIncome
          ? 'tx-amount tx-amount-positive'
          : isRefund
            ? 'tx-amount tx-amount-refund'
            : 'tx-amount';
        amountEl.textContent = formatSignedRMB(amountNum);

        li.appendChild(dateEl);
        li.appendChild(mainEl);
        li.appendChild(amountEl);
        txList.appendChild(li);
      });
    }

    function renderCategories(categories, totalExpense) {
      if (!catList) return;
      while (catList.firstChild) catList.removeChild(catList.firstChild);

      var items = Array.isArray(categories) ? categories : [];
      catList.classList.toggle('has-selection', !!state.activeCategory);
      if (!items.length) return;

      var sumVal = items.reduce(function (acc, item) { return acc + (Number(item.value) || 0); }, 0);
      var denom = totalExpense > 0 ? totalExpense : sumVal || 1;
      var maxVal = Math.max.apply(null, items.map(function (item) { return Number(item.value) || 0; })) || 1;

      items.forEach(function (item, idx) {
        var val = Number(item.value) || 0;
        var pct = Math.round((val / denom) * 100);
        var widthPct = Math.max(8, Math.min(100, (val / maxVal) * 100));
        var color = getCategoryColor(item.name, idx);
        var isSelected = state.activeCategory === item.name;

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cat-row';
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');

        var top = document.createElement('div');
        top.className = 'cat-row-top';

        var nameGroup = document.createElement('span');
        nameGroup.className = 'cat-name-group';

        var swatch = document.createElement('span');
        swatch.className = 'cat-swatch';
        swatch.style.backgroundColor = color;
        swatch.setAttribute('aria-hidden', 'true');

        var nameEl = document.createElement('span');
        nameEl.className = 'cat-name';
        nameEl.textContent = item.name || '';
        nameGroup.appendChild(swatch);
        nameGroup.appendChild(nameEl);

        var meta = document.createElement('span');
        meta.className = 'cat-meta';
        var pctEl = document.createElement('span');
        pctEl.className = 'cat-pct';
        pctEl.textContent = pct + '%';
        var amtEl = document.createElement('span');
        amtEl.className = 'cat-amount';
        amtEl.textContent = formatExactRMB(val);
        meta.appendChild(pctEl);
        meta.appendChild(amtEl);

        top.appendChild(nameGroup);
        top.appendChild(meta);

        var track = document.createElement('div');
        track.className = 'cat-track';
        track.setAttribute('aria-hidden', 'true');
        var fill = document.createElement('div');
        fill.className = 'cat-fill';
        fill.style.width = widthPct.toFixed(1) + '%';
        fill.style.backgroundColor = color;
        track.appendChild(fill);

        btn.appendChild(top);
        btn.appendChild(track);

        btn.addEventListener('click', function () {
          state.activeCategory = state.activeCategory === item.name ? null : item.name;
          renderCategories(state.report.categories, state.report.expense);
          renderTransactions(state.report.transactions);
          if (catHint) {
            catHint.textContent = state.activeCategory ? '再次点选取消筛选' : '点选分类筛选明细';
          }
        });

        catList.appendChild(btn);
      });
    }

    function renderBills(bills) {
      if (!billsList) return;
      while (billsList.firstChild) billsList.removeChild(billsList.firstChild);

      var items = Array.isArray(bills) ? bills : [];
      var total = items.reduce(function (acc, item) { return acc + (Number(item.amount) || 0); }, 0);
      if (billsTotalEl) billsTotalEl.textContent = '共 ' + formatExactRMB(total);

      items.forEach(function (bill) {
        var li = document.createElement('li');
        li.className = 'bill-item';

        var left = document.createElement('div');
        left.className = 'bill-left';
        var dateEl = document.createElement('span');
        dateEl.className = 'bill-date';
        dateEl.textContent = bill.date || '';
        var descEl = document.createElement('span');
        descEl.className = 'bill-desc';
        descEl.textContent = bill.description || '';
        left.appendChild(dateEl);
        left.appendChild(descEl);

        var amtEl = document.createElement('span');
        amtEl.className = 'bill-amount';
        amtEl.textContent = formatExactRMB(bill.amount);

        li.appendChild(left);
        li.appendChild(amtEl);
        billsList.appendChild(li);
      });
    }

    function syncControlStates() {
      monthTabs.forEach(function (tab) {
        var active = tab.getAttribute('data-month') === state.month;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
        tab.setAttribute('tabindex', active ? '0' : '-1');
      });
      if (basisSwitch) basisSwitch.setAttribute('data-active', state.basis);
      basisBtns.forEach(function (btn) {
        var active = btn.getAttribute('data-basis') === state.basis;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', active ? 'true' : 'false');
        btn.setAttribute('tabindex', active ? '0' : '-1');
      });
    }

    function updateReport(announce) {
      var data;
      try {
        data = window.StillLedger.report(state.month, state.basis);
      } catch (_err) {
        demoBody.hidden = true;
        if (demoFallback) demoFallback.hidden = false;
        return;
      }
      if (!data) {
        demoBody.hidden = true;
        if (demoFallback) demoFallback.hidden = false;
        return;
      }

      state.report = data;
      if (state.activeCategory) {
        var exists = Array.isArray(data.categories) && data.categories.some(function (c) { return c.name === state.activeCategory; });
        if (!exists) state.activeCategory = null;
      }

      syncControlStates();
      animateKpis({
        expense: Number(data.expense) || 0,
        income: Number(data.income) || 0,
        balance: Number(data.balance) || 0,
        netWorth: Number(data.netWorth) || 0
      });

      var copy = BASIS_COPY[state.basis] || BASIS_COPY.cash;
      if (modeChipEl) modeChipEl.textContent = copy.label;

      if (refundEl) {
        while (refundEl.firstChild) refundEl.removeChild(refundEl.firstChild);
        var refundVal = Number(data.refund) || 0;
        if (refundVal > 0) {
          var pill = document.createElement('span');
          pill.className = 'kpi-sub-pill';
          pill.textContent = '已冲抵退款 ' + formatExactRMB(refundVal);
          refundEl.appendChild(pill);
        } else {
          refundEl.textContent = '本月无退款冲抵';
        }
      }

      if (assetsDebtEl) {
        assetsDebtEl.textContent = '资产 ' + formatExactRMB(data.assets) + ' · 负债 ' + formatExactRMB(data.debt);
      }

      state.activeTrendIndex = Array.isArray(data.trend) ? data.trend.length - 1 : 0;
      renderTrend(data.trend);
      renderCategories(data.categories, Number(data.expense) || 0);
      renderTransactions(data.transactions);
      renderBills(data.bills);

      if (basisNoteTitle) basisNoteTitle.textContent = copy.title;
      if (basisNoteText) basisNoteText.textContent = copy.text;
      if (catHint) catHint.textContent = state.activeCategory ? '再次点选取消筛选' : '点选分类筛选明细';

      if (announce && liveEl) {
        liveEl.textContent = '已切换至' + (MONTH_LABELS[state.month] || state.month) + copy.label + '口径，净支出' + formatExactRMB(data.expense) + '，收入' + formatExactRMB(data.income);
      }
    }

    monthTabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () {
        var nextMonth = tab.getAttribute('data-month');
        if (nextMonth && nextMonth !== state.month) {
          state.month = nextMonth;
          state.activeCategory = null;
          updateReport(true);
        }
      });
      tab.addEventListener('keydown', function (event) {
        var nextIndex = null;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % monthTabs.length;
        else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + monthTabs.length) % monthTabs.length;
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = monthTabs.length - 1;
        if (nextIndex !== null) {
          event.preventDefault();
          monthTabs[nextIndex].focus();
          state.month = monthTabs[nextIndex].getAttribute('data-month');
          state.activeCategory = null;
          updateReport(true);
        }
      });
    });

    basisBtns.forEach(function (btn, index) {
      btn.addEventListener('click', function () {
        var nextBasis = btn.getAttribute('data-basis');
        if (nextBasis && nextBasis !== state.basis) {
          state.basis = nextBasis;
          updateReport(true);
        }
      });
      btn.addEventListener('keydown', function (event) {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          var nextIndex = (index + 1) % basisBtns.length;
          basisBtns[nextIndex].focus();
          state.basis = basisBtns[nextIndex].getAttribute('data-basis');
          updateReport(true);
        }
      });
    });

    if (txResetBtn) {
      txResetBtn.addEventListener('click', function () {
        state.activeCategory = null;
        if (state.report) {
          renderCategories(state.report.categories, Number(state.report.expense) || 0);
          renderTransactions(state.report.transactions);
        }
        if (catHint) catHint.textContent = '点选分类筛选明细';
      });
    }

    updateReport(false);
  }

  document.addEventListener('DOMContentLoaded', function () {
    initNavigation();
    initHeroCta();
    initHeroPreview();
    initReveal();
    initDemo();
  });
})();
