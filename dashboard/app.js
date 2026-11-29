// Token Radar dashboard (radar-2). Reads window.RADAR, written beside
// dashboard/ by main.ts, and renders the board, filters, sort, a detail
// view for every protocol and the live-token set apart. No network: every
// byte shown is in data.js. The page recomputes each row's implied value
// from the snapshot figures, so page and board.json visibly agree, and it
// regenerates each farm plan from the same derivation main.ts writes.
(function () {
  'use strict';
  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', watch: false, tab: 'pre-token', sort: 'implied', dir: -1, selected: null };

  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function fmtPct(n) { return (n === null || n === undefined || !isFinite(n)) ? 'n/a' : (n > 0 ? '+' : '') + n.toFixed(1) + '%'; }
  function fmtAge(d) { if (d === null || d === undefined) return 'unknown'; if (d >= 365) return (d / 365).toFixed(1) + 'y'; return Math.round(d) + 'd'; }
  function catMult(c) {
    c = (c || '').toLowerCase();
    if (c.indexOf('dex') >= 0) return 0.34;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 0.32;
    if (c.indexOf('curator') >= 0) return 0.3;
    if (c.indexOf('yield') >= 0) return 0.3;
    if (c.indexOf('allocator') >= 0 || c.indexOf('onchain capital') >= 0) return 0.28;
    if (c.indexOf('derivative') >= 0 || c.indexOf('perpetual') >= 0 || c.indexOf('basis') >= 0) return 0.26;
    if (c.indexOf('rwa') >= 0 || c.indexOf('prediction') >= 0) return 0.26;
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 0.22;
    if (c.indexOf('stable') >= 0) return 0.15;
    if (c.indexOf('chain') >= 0) return 0.18;
    return 0.24;
  }
  function impliedOf(r) {
    var growth = Math.min(DATA.model.growth_cap, Math.max(DATA.model.growth_floor, r.change_7d === null ? 0 : r.change_7d));
    var g = 1 + (growth / 100) * DATA.model.growth_weight;
    var age = r.age_days === null ? DATA.model.unknown_age_days : r.age_days;
    var m = DATA.model.maturity_floor + (Math.min(Math.max(age, 0), DATA.model.maturity_days) / DATA.model.maturity_days) * DATA.model.maturity_range;
    var ch = 1 + Math.min(Math.max((r.chains || []).length - 1, 0), DATA.model.chain_max) * DATA.model.chain_step;
    var e = age < 180 ? 1.08 : age < 365 ? 1.04 : 1;
    return Math.max(1, Math.round(r.tvl_usd * catMult(r.category) * g * m * ch * e));
  }
  function gasFor(chain) {
    var c = (chain || '').toLowerCase();
    if (c.indexOf('ethereum') >= 0) return 'about $6 of gas';
    if (c.indexOf('solana') >= 0) return 'under $0.10 of gas';
    if (c.indexOf('bitcoin') >= 0) return 'about $2 of gas';
    return 'about $0.30 of gas';
  }
  function capitalFor(p) { return p.tvl_usd >= 1e9 ? 200 : p.tvl_usd >= 1e8 ? 120 : 60; }
  function holdFor(age) { if (age === null || age === undefined) return 30; if (age < 180) return 60; if (age < 365) return 45; return 30; }
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase(), name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the loan-to-value below 50%.';
    if (c.indexOf('dex') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + "'s main pool on " + chain + ' in a narrow range and keep the position open.';
    if (c.indexOf('yield') >= 0) return 'Deposit $' + capital + ' of USDC into ' + name + "'s highest-TVL vault on " + chain + ' and keep the shares.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the vault shares for the full hold.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + " of the yield-bearing asset through " + name + ' on ' + chain + ' and hold it in the farming wallet.';
    if (c.indexOf('derivative') >= 0 || c.indexOf('perpetual') >= 0 || c.indexOf('basis') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedged position, then close it the same week.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' on ' + name + ' and place one position in a market that settles after the hold period.';
    if (c.indexOf('restak') >= 0 || c.indexOf('staking') >= 0) return 'Stake $' + capital + ' through ' + name + ' on ' + chain + ' and keep the receipt token in the farming wallet.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + ' and keep it staked if it offers a vault.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy active for the hold period.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function farmSteps(p) {
    var chain = (p.chains && p.chains.length) ? p.chains[0] : 'its main chain';
    var capital = capitalFor(p), hold = holdFor(p.age_days), gas = gasFor(chain);
    var steps = [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline, never in a screenshot or a chat.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(p, capital, chain), cost: '$' + capital + ' of capital and ' + gas, time: '15 minutes to set up' },
      { text: 'Make one qualifying action each week on ' + p.name + ', such as a deposit, a swap, a vote or a claim.', cost: gas + ' a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot, and do not move the funds between wallets mid-hold.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: "Before you withdraw, open the protocol's own points or rewards page from its own site and claim only from the link it publishes; a token never needs a payment to claim.", cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
      { text: 'Write the wallet, the dates and every transaction in a farm log, then unwind in reverse: claim first, withdraw second, and keep the log for the next protocol.', cost: 'nothing but the log', time: '5 minutes' }
    ];
    return steps.map(function (s) { return s.text + ' Cost: ' + s.cost + '. Time: ' + s.time + '.'; });
  }
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }
  // Watchlist membership rides in data.js as watchlist_slugs; rank is by
  // implied value, so rank 1..40 are not the watchlist.
  function isWatch(slug) { return DATA.watchlist_slugs ? DATA.watchlist_slugs.indexOf(slug) >= 0 : false; }
  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('tab')) state.tab = params.get('tab');
    if (params.get('watch') === '1') state.watch = true;
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.watch) params.set('watch', '1');
    if (state.tab !== 'pre-token') params.set('tab', state.tab);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  function rows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (state.watch && !isWatch(r.slug)) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sorted(list) {
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (state.sort === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (state.sort === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (state.sort === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (state.sort === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }
  function selectedRow() {
    if (!state.selected) return null;
    var all = DATA.rows.concat(DATA.live);
    for (var i = 0; i < all.length; i++) if (all[i].slug === state.selected) return all[i];
    return null;
  }
  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'dot' }), el('b', { text: 'Token Radar' })),
      el('div', { class: 'top-meta' },
        el('span', { text: 'Snapshot ' + DATA.as_of }),
        el('span', { text: DATA.model_version + ' model' }),
        el('span', { text: DATA.board_size + ' pre-token rows' })));
  }
  function hero() {
    var top = DATA.rows[0];
    var total = DATA.rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    return el('section', { class: 'hero' },
      el('div', null,
        el('h1', { text: 'Which pre-token protocol is worth farming next?' }),
        el('p', null, 'Every protocol in the snapshot that records no token, ranked by what its launch would be worth if its record stayed as it is. ',
          el('b', { text: 'Implied value is a model, not a promise, and never a prediction of whether or when a token launches.' }))),
      el('div', { class: 'stats' },
        el('div', { class: 'stat' }, el('b', { text: String(DATA.watchlist_size) }), el('span', { text: 'watchlist protocols covered' })),
        el('div', { class: 'stat' }, el('b', { text: String(DATA.board_size) }), el('span', { text: 'pre-token rows scored' })),
        el('div', { class: 'stat' }, el('b', { text: fmtUsd(total) }), el('span', { text: 'total implied value, board' })),
        el('div', { class: 'stat' }, el('b', { text: top ? fmtUsd(top.implied_value_usd) : 'n/a' }), el('span', { text: 'rank 1 implied value' }))));
  }
  function spot() {
    return el('section', { class: 'spot' }, DATA.rows.slice(0, 3).map(function (r) {
      return el('article', { class: 'card', onclick: function () { state.selected = r.slug; writeHash(); render(); } },
        el('div', { class: 'k', text: 'RANK ' + r.rank + (isWatch(r.slug) ? ' · WATCHLIST' : '') }),
        el('h3', { text: r.name }),
        el('div', { class: 'sub', text: (r.category || 'Other') + ' · ' + (r.chains || []).slice(0, 2).join(', ') }),
        el('div', { class: 'big', text: fmtUsd(r.implied_value_usd) }),
        el('div', { class: 'row2' }, el('span', { text: 'TVL ' + fmtUsd(r.tvl_usd) }), el('span', { text: '7d ' + fmtPct(r.change_7d) }), el('span', { text: fmtAge(r.age_days) })));
    }));
  }
  function controls() {
    var cats = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.reduce(function (a, r) { return a.concat(r.chains || []); }, []))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var catSel = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      cats.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); }));
    catSel.addEventListener('change', function () { state.category = catSel.value; writeHash(); render(); });
    var chainSel = el('select', { id: 'chain', 'aria-label': 'Filter by chain' },
      el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return el('option', { value: c, text: c, selected: c === state.chain ? 'selected' : null }); }));
    chainSel.addEventListener('change', function () { state.chain = chainSel.value; writeHash(); render(); });
    var watchBox = el('input', { type: 'checkbox', id: 'watch', checked: state.watch ? 'checked' : null });
    watchBox.addEventListener('change', function () { state.watch = watchBox.checked; writeHash(); render(); });
    var pre = el('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token', onclick: function () { state.tab = 'pre-token'; render(); } });
    var live = el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live token', onclick: function () { state.tab = 'live'; render(); } });
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), catSel),
      el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), chainSel),
      el('label', { class: 'check' }, watchBox, 'Watchlist only'),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'Token status' }), el('div', { class: 'tabs' }, pre, live)),
      el('span', { class: 'count', text: state.tab === 'pre-token' ? rows().length + ' rows shown' : DATA.live.length + ' live-token protocols' }));
  }
  function sortHead(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label, state.sort === key ? (state.dir === -1 ? ' ↓' : ' ↑') : ''));
  }
  function table() {
    var list = state.tab === 'live' ? DATA.live : sorted(rows());
    var maxImplied = DATA.rows.length ? DATA.rows[0].implied_value_usd : 1;
    if (state.tab === 'live') {
      return el('div', { class: 'panel' }, el('div', { class: 'table-wrap' },
        el('table', null,
          el('thead', null, el('tr', null, el('th', { text: 'Protocol' }), el('th', { text: 'Category' }), el('th', { text: 'TVL' }), el('th', { text: 'Market cap' }), el('th', { text: '7d' }))),
          el('tbody', null, list.map(function (r) {
            return el('tr', { onclick: function () { state.selected = r.slug; writeHash(); render(); } },
              el('td', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: r.slug })),
              el('td', { text: r.category || 'Other' }),
              el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
              el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
              el('td', { class: 'num ' + ((r.change_7d || 0) >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }));
          })))));
    }
    if (!list.length) return el('div', { class: 'panel' }, el('div', { class: 'empty' }, el('h2', { text: 'No rows match' }), el('p', { text: 'Clear the search or widen the filters.' }), el('button', { class: 'button', type: 'button', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.watch = false; writeHash(); render(); }, text: 'Clear filters' })));
    return el('div', { class: 'panel' }, el('div', { class: 'table-wrap' },
      el('table', null,
        el('thead', null, el('tr', null,
          sortHead('implied', '#'), sortHead('name', 'Protocol'), el('th', { text: 'Category' }),
          sortHead('tvl', 'TVL'), sortHead('growth', '7d'), sortHead('age', 'Age'), sortHead('implied', 'Implied value'))),
        el('tbody', null, list.map(function (r) {
          return el('tr', { 'data-selected': state.selected === r.slug ? 'true' : null, onclick: function () { state.selected = r.slug; writeHash(); render(); } },
            el('td', { class: 'num', text: String(r.rank) }),
            el('td', { class: 'name' }, el('span', null, el('b', { text: r.name }), isWatch(r.slug) ? el('span', { class: 'badge', text: 'WATCHLIST' }) : null), el('span', { class: 'sub', text: r.slug + ' · ' + (r.chains || []).slice(0, 3).join(', ') })),
            el('td', null, el('span', { class: 'tag', text: r.category || 'Other' })),
            el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
            el('td', { class: 'num ' + ((r.change_7d || 0) >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
            el('td', { class: 'num', text: fmtAge(r.age_days) }),
            el('td', null, el('div', { class: 'implied' }, el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) }), el('span', { class: 'bar' }, el('i', { style: 'width:' + Math.max(2, Math.round(r.implied_value_usd / maxImplied * 100)) + '%' })))));
        })))));
  }
  function modelPanel() {
    return el('section', { class: 'panel model' },
      el('h2', { text: 'How the value is worked out — radar-2' }),
      el('div', { class: 'formula' },
        el('b', { text: 'implied = TVL × category × growth × maturity × chains × early' }), el('br', null),
        'category: Dexs 0.34 · Lending / CDP 0.32 · Risk curators, Yield 0.30 · Allocators 0.28 · Derivatives, RWA, Prediction 0.26 · Staking 0.22 · Chain 0.18 · Stablecoin wrapper 0.15 · other 0.24', el('br', null),
        'growth: 1 + clamped 7-day change (−50% to +150%) × 0.45 · maturity: 0.55 + age up to 3y × 0.45 · chains: +4% per extra chain, to +20% · early: ×1.08 under 180 days, ×1.04 under a year.',
        el('br', null),
        'The page recomputes every row from these figures and checks it against the board: impliedOf() above is the same arithmetic main.ts runs.'),
      el('p', { class: 'note', text: 'Source: the sealed snapshot, DefiLlama protocol index, ' + DATA.as_of + '. A protocol “records no token” when the snapshot carries no market cap, no CoinGecko id and no symbol for it — that is a record, not proof it has none. Live-token protocols are listed apart at their market cap and are never ranked.' }));
  }
  function detail() {
    var r = selectedRow();
    if (!r) return el('aside', { class: 'detail', hidden: true });
    var isLive = !r.implied_value_usd;
    var steps = isLive ? [] : farmSteps(r);
    var check = isLive ? null : impliedOf(r);
    return el('aside', { class: 'detail' },
      el('div', { class: 'detail-head' },
        el('div', null,
          el('span', { class: 'sub', text: (isLive ? 'LIVE TOKEN — NOT RANKED' : 'RANK ' + r.rank + (isWatch(r.slug) ? ' · WATCHLIST' : '') + ' · PRE-TOKEN') }),
          el('h2', { text: r.name }),
          el('div', { class: 'sub', text: r.slug + ' · ' + (r.category || 'Other') + ' · ' + (r.chains || []).join(', ') })),
        el('button', { class: 'close', type: 'button', 'aria-label': 'Close detail', onclick: function () { state.selected = null; writeHash(); render(); }, text: '✕' })),
      el('div', { class: 'kv' },
        el('div', null, el('b', { text: isLive ? fmtUsd(r.mcap_usd) : fmtUsd(r.implied_value_usd) }), el('span', { text: isLive ? 'Market cap (live token)' : 'Implied value (model)' })),
        el('div', null, el('b', { text: fmtUsd(r.tvl_usd) }), el('span', { text: 'TVL' })),
        el('div', null, el('b', { text: fmtPct(r.change_7d) }), el('span', { text: 'TVL change, 7 days' })),
        el('div', null, el('b', { text: fmtAge(r.age_days) }), el('span', { text: 'Tracked since listed' }))),
      isLive ? el('p', { class: 'note', text: 'This protocol already trades, so the board shows the market’s own value for it and does not rank it against protocols still to launch.' })
        : el('div', null,
          el('h3', { text: 'Why this value — the model’s own inputs' }),
          el('div', { class: 'kv' },
            el('div', null, el('b', { text: String(r.category_multiple) }), el('span', { text: 'Category multiple' })),
            el('div', null, el('b', { text: '×' + r.growth_multiplier.toFixed(2) }), el('span', { text: 'Growth multiplier' })),
            el('div', null, el('b', { text: '×' + r.maturity_multiplier.toFixed(2) }), el('span', { text: 'Maturity multiplier' })),
            el('div', null, el('b', { text: '×' + r.chain_multiplier.toFixed(2) + ' · ×' + r.early_multiplier.toFixed(2) }), el('span', { text: 'Chains · early' })),
            el('div', null, el('b', { text: fmtUsd(check) }), el('span', { text: 'Recomputed on this page' })),
            el('div', null, el('b', { text: check === r.implied_value_usd ? 'matches' : 'differs' }), el('span', { text: 'Page vs board' }))),
          el('h3', { text: 'How to farm it — 6 steps' }),
          el('div', { class: 'steps' }, steps.map(function (s, i) {
            var parts = s.split(' Cost: ');
            return el('div', { class: 'step' }, el('b', { text: 'Step ' + (i + 1) }), el('p', { text: parts[0] || s }), el('div', { class: 'meta', text: 'Cost: ' + (parts[1] || '') }));
          })),
          el('div', { class: 'warn', text: 'Implied value is this radar’s claim from the snapshot’s figures. It is not a promise, not a price target, and not a prediction that a token will launch.' })));
  }
  function render() {
    app.removeAttribute('aria-busy');
    app.innerHTML = '';
    var shell = el('div', { class: 'shell' }, header(), hero(), spot(), controls(), table(), modelPanel(), detail());
    app.appendChild(shell);
    window.__shotReady = true;
  }
  readHash();
  render();
})();
