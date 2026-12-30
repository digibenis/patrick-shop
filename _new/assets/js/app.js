/* پاتریک | منطق فروشگاه: جست‌وجو، فیلتر، علاقه‌مندی، سبد خرید، مودال محصول و راهنمای سایز */
(function () {
  'use strict';

  var DATA = window.PATRICK;
  if (!DATA) return;
  var BRAND = DATA.brand;
  var PRODUCTS = DATA.products.filter(function (p) { return !p.hidden; });
  var CATEGORIES = DATA.categories;
  var SIZE_GUIDE = DATA.sizeGuide;
  var ROOT = document.body.getAttribute('data-root') || '';
  var PAGE_CAT = document.body.getAttribute('data-category') || 'all';

  /* ---------- ابزارها ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function faNum(n) { return Number(n).toLocaleString('fa-IR'); }
  function toman(n) { return faNum(n) + ' تومان'; }
  function pad2(n) { var s = String(n); return s.length < 2 ? '۰' + faNum(n) : faNum(n); }
  function pad2l(n) { n = Math.max(0, Math.floor(n)); var s = String(n); return s.length < 2 ? '0' + s : s; }
  function icon(name, extra) { return '<svg class="icon ' + (extra || '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; });
  }
  function catTitle(id) { for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i].title; return ''; }
  function getCategory(id) { for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i]; return null; }
  function guideForCat(id) {
    var cat = getCategory(id);
    if (cat && cat.guide) return cat.guide;
    for (var i = 0; i < SIZE_GUIDE.length; i++) if (SIZE_GUIDE[i].id === id) return id;
    return SIZE_GUIDE[0].id;
  }
  function getProduct(id) { for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i]; return null; }

  function normalize(s) {
    return String(s || '').toLowerCase()
      .replace(/[يىئ]/g, 'ی').replace(/ك/g, 'ک').replace(/ة/g, 'ه')
      .replace(/[\u200c\u200f\u200e]/g, ' ').replace(/[\u064B-\u0652]/g, '')
      .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
      .replace(/\s+/g, ' ').trim();
  }
  function digitsToFa(s) {
    return String(s).replace(/[0-9]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[Number(d)]; });
  }

  /* ---------- ذخیره‌سازی ---------- */
  var CART_KEY = 'patrick_cart_v1';
  var WISH_KEY = 'patrick_wishlist_v1';
  var SALE_KEY = 'patrick_sale_end_v1';
  var EMAIL_KEY = 'patrick_news_email_v1';
  function readStore(key, fallback) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch (e) { return fallback; }
  }
  function writeStore(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* حالت مرور خصوصی */ }
  }

  var cart = readStore(CART_KEY, []);
  var wishlist = readStore(WISH_KEY, []);
  if (!Array.isArray(cart)) cart = [];
  if (!Array.isArray(wishlist)) wishlist = [];
  cart = cart.filter(function (it) { return it && getProduct(it.id) && it.qty > 0; });
  wishlist = wishlist.filter(function (id) { return !!getProduct(id); });

  /* ---------- توست ---------- */
  var toastWrap = $('#toasts');
  function toast(message, type) {
    if (!toastWrap) return;
    type = type || 'info';
    var el = document.createElement('div');
    el.className = 'toast toast-' + type;
    var ic = type === 'success' ? 'check' : (type === 'warn' ? 'sparkle' : 'heart');
    el.innerHTML = icon(ic) + '<span>' + esc(message) + '</span>';
    toastWrap.appendChild(el);
    setTimeout(function () { el.classList.add('is-out'); }, 2600);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3000);
  }

  /* ---------- انیمیشن ظاهر شدن ---------- */
  var revealObserver = null;
  if ('IntersectionObserver' in window) {
    revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add('in'); revealObserver.unobserve(entry.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
  }
  function observeReveal(scope) {
    $$('.reveal:not(.in)', scope || document).forEach(function (el) {
      if (revealObserver) revealObserver.observe(el); else el.classList.add('in');
    });
  }

  /* ============================================================
     کارت محصول
     ============================================================ */
  function cardHTML(p, index) {
    var badges = '';
    if (p.off > 0) badges += '<span class="pc-badge pb-sale">' + faNum(p.off) + '٪ تخفیف</span>';
    if (p.isNew) badges += '<span class="pc-badge pb-new">جدید</span>';
    if (p.hot) badges += '<span class="pc-badge pb-hot">پرفروش</span>';
    var active = wishlist.indexOf(p.id) !== -1;
    var alt = p.name + ' — خرید آنلاین از فروشگاه پاتریک';
    var colors = p.colors.slice(0, 4).map(function (c) {
      return '<span class="pc-color" style="background:' + c.hex + '" title="' + esc(c.name) + '"></span>';
    }).join('');
    var priceHTML = p.off > 0
      ? '<span class="price">' + faNum(p.price) + '<small>تومان</small></span><span class="old-price">' + faNum(p.oldPrice) + '</span><span class="off-badge">' + faNum(p.off) + '٪</span>'
      : '<span class="price">' + faNum(p.price) + '<small>تومان</small></span>';
    return '' +
      '<article class="product-card reveal" data-id="' + p.id + '" style="--i:' + ((index || 0) % 4) + '">' +
        '<div class="pc-media">' +
          '<img src="' + ROOT + p.img + '" width="720" height="960" loading="lazy" alt="' + esc(alt) + '">' +
          '<div class="pc-badges">' + badges + '</div>' +
          '<button class="pc-wish' + (active ? ' is-active' : '') + '" type="button" data-action="wish" data-id="' + p.id + '" aria-pressed="' + active + '" aria-label="' + (active ? 'حذف از علاقه‌مندی‌ها: ' : 'افزودن به علاقه‌مندی‌ها: ') + esc(p.name) + '" title="علاقه‌مندی">' + icon('heart') + '</button>' +
          '<button class="pc-quick" type="button" data-action="quick" data-id="' + p.id + '">' + icon('bag', 'icon-sm') + ' افزودن سریع به سبد</button>' +
        '</div>' +
        '<div class="pc-body">' +
          '<span class="pc-cat">' + esc(catTitle(p.cat)) + '</span>' +
          '<h3 class="pc-title"><button type="button" data-action="open" data-id="' + p.id + '">' + esc(p.name) + '</button></h3>' +
          '<div class="pc-meta">' +
            '<span class="pc-stars">' + icon('star') + '<b>' + faNum(p.rating) + '</b><span>(' + faNum(p.reviews) + ')</span></span>' +
            '<span class="pc-colors">' + colors + '</span>' +
          '</div>' +
          '<div class="pc-price">' + priceHTML + '</div>' +
        '</div>' +
      '</article>';
  }

  /* ============================================================
     فیلتر، جست‌وجو و مرتب‌سازی فروشگاه
     ============================================================ */
  var DEFAULT_CAT = getCategory(PAGE_CAT) ? PAGE_CAT : 'all';
  var state = { cat: DEFAULT_CAT, q: '', sort: 'default', onlySale: false };
  var grid = $('#productGrid');
  var emptyBox = $('#shopEmpty');
  var resultCount = $('#resultCount');
  var chipsBox = $('#filterChips');
  var searchInput = $('#shopSearch');
  var searchClear = $('#searchClear');
  var sortSelect = $('#sortSelect');
  var onlySaleBox = $('#onlySale');

  function matchesQuery(p, tokens) {
    if (!tokens.length) return true;
    var hay = normalize([p.name, catTitle(p.cat), p.desc, p.material, p.sizes.join(' '), p.colors.map(function (c) { return c.name; }).join(' ')].join(' '));
    for (var i = 0; i < tokens.length; i++) if (hay.indexOf(tokens[i]) === -1) return false;
    return true;
  }

  function filteredProducts() {
    var tokens = normalize(state.q).split(' ').filter(Boolean);
    var list = PRODUCTS.filter(function (p) {
      if (state.cat !== 'all' && p.cat !== state.cat) return false;
      if (state.onlySale && p.off <= 0) return false;
      return matchesQuery(p, tokens);
    });
    var sorters = {
      cheap: function (a, b) { return a.price - b.price; },
      expensive: function (a, b) { return b.price - a.price; },
      off: function (a, b) { return b.off - a.off; },
      rating: function (a, b) { return (b.rating * 1000 + b.sold) - (a.rating * 1000 + a.sold); },
      'default': function (a, b) { return (b.sold + (b.hot ? 120 : 0) + (b.isNew ? 60 : 0)) - (a.sold + (a.hot ? 120 : 0) + (a.isNew ? 60 : 0)); }
    };
    return list.sort(sorters[state.sort] || sorters['default']);
  }

  function renderChips() {
    if (!chipsBox) return;
    var html = '<button type="button" class="chip' + (state.cat === 'all' ? ' is-active' : '') + '" data-cat-filter="all" aria-pressed="' + (state.cat === 'all') + '">همه محصولات <span>' + faNum(PRODUCTS.length) + '</span></button>';
    CATEGORIES.forEach(function (c) {
      var n = PRODUCTS.filter(function (p) { return p.cat === c.id; }).length;
      html += '<button type="button" class="chip' + (state.cat === c.id ? ' is-active' : '') + '" data-cat-filter="' + c.id + '" aria-pressed="' + (state.cat === c.id) + '">' + esc(c.title) + ' <span>' + faNum(n) + '</span></button>';
    });
    chipsBox.innerHTML = html;
  }

  function renderGrid() {
    if (!grid) return;
    var list = filteredProducts();
    grid.innerHTML = list.map(function (p, i) { return cardHTML(p, i); }).join('');
    if (emptyBox) emptyBox.hidden = list.length !== 0;
    if (resultCount) {
      if (!list.length) {
        resultCount.innerHTML = 'محصولی مطابق جست‌وجوی شما پیدا نشد.';
      } else {
        var extra = '';
        if (state.cat !== 'all') extra += ' در دسته «' + esc(catTitle(state.cat)) + '»';
        if (state.q.trim()) extra += ' برای «' + esc(state.q.trim()) + '»';
        resultCount.innerHTML = 'نمایش <b>' + faNum(list.length) + '</b> محصول' + extra + ' از مجموع ' + faNum(PRODUCTS.length) + ' محصول پاتریک';
      }
    }
    observeReveal(grid);
  }

  function syncFilterUI() {
    if (searchInput) searchInput.value = state.q;
    if (searchClear) searchClear.hidden = !state.q;
    if (sortSelect) sortSelect.value = state.sort;
    if (onlySaleBox) onlySaleBox.checked = state.onlySale;
    renderChips();
    renderGrid();
  }

  if (chipsBox) {
    chipsBox.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cat-filter]');
      if (!btn) return;
      state.cat = btn.getAttribute('data-cat-filter');
      syncFilterUI();
    });
  }
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      state.q = searchInput.value;
      if (searchClear) searchClear.hidden = !state.q;
      renderGrid();
    });
  }
  if (searchClear) {
    searchClear.addEventListener('click', function () {
      state.q = '';
      if (searchInput) { searchInput.value = ''; searchInput.focus(); }
      searchClear.hidden = true;
      renderGrid();
    });
  }
  if (sortSelect) {
    sortSelect.addEventListener('change', function () { state.sort = sortSelect.value; renderGrid(); });
  }
  if (onlySaleBox) {
    onlySaleBox.addEventListener('change', function () { state.onlySale = onlySaleBox.checked; renderGrid(); });
  }
  var resetBtn = $('#resetFilters');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      state = { cat: DEFAULT_CAT, q: '', sort: 'default', onlySale: false };
      syncFilterUI();
      toast(DEFAULT_CAT === 'all' ? 'فیلترها پاک شد؛ همه محصولات نمایش داده می‌شوند.' : 'فیلترها پاک شد؛ همه محصولات این دسته نمایش داده می‌شوند.', 'info');
    });
  }

  /* بخش حراج و پرفروش‌ها */
  function renderSale() {
    var saleGrid = $('#saleGrid');
    if (!saleGrid) return;
    var list = PRODUCTS.filter(function (p) { return p.off > 0; }).sort(function (a, b) { return b.off - a.off; }).slice(0, 8);
    saleGrid.innerHTML = list.map(function (p, i) { return cardHTML(p, i); }).join('');
    observeReveal(saleGrid);
  }
  function renderBest() {
    var bestGrid = $('#bestGrid');
    if (!bestGrid) return;
    var list = PRODUCTS.slice().sort(function (a, b) { return b.sold - a.sold; }).slice(0, 4);
    bestGrid.innerHTML = list.map(function (p, i) { return cardHTML(p, i); }).join('');
    observeReveal(bestGrid);
  }
  var saleSeeAll = $('#saleSeeAll');
  if (saleSeeAll) {
    saleSeeAll.addEventListener('click', function () {
      state = { cat: 'all', q: '', sort: 'off', onlySale: true };
      syncFilterUI();
      var shop = $('#shop');
      if (shop) shop.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  /* شمارش معکوس حراج */
  function getSaleEnd() {
    var end = Number(readStore(SALE_KEY, 0));
    var now = Date.now();
    if (!end || end <= now) { end = now + (2 * 24 + 6) * 3600 * 1000; writeStore(SALE_KEY, end); }
    return end;
  }
  function tickCountdown() {
    var end = getSaleEnd();
    var diff = Math.max(0, end - Date.now());
    var s = Math.floor(diff / 1000);
    var d = Math.floor(s / 86400); s -= d * 86400;
    var h = Math.floor(s / 3600); s -= h * 3600;
    var m = Math.floor(s / 60); s -= m * 60;
    var set = function (id, val) { var el = $(id); if (el) el.textContent = val; };
    set('#cdDays', faNum(d));
    set('#cdHours', pad2(h));
    set('#cdMins', pad2(m));
    set('#cdSecs', pad2(s));
  }
  tickCountdown();
  setInterval(tickCountdown, 1000);

  /* ============================================================
     لایه‌ها (کشوها) و مودال‌ها
     ============================================================ */
  var overlay = $('#overlay');
  var openPanel = null;
  var activeModal = null;
  var lastFocus = null;

  function syncScrollLock() {
    document.body.classList.toggle('no-scroll', !!(openPanel || activeModal));
  }
  function openLayer(el) {
    if (!el) return;
    if (openPanel && openPanel !== el) { openPanel.classList.remove('is-open'); openPanel.setAttribute('aria-hidden', 'true'); }
    if (!activeModal) lastFocus = document.activeElement;
    openPanel = el;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    if (overlay) overlay.classList.add('is-open');
    syncScrollLock();
    var f = el.querySelector('button, [href], input, select, textarea');
    if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }, 80);
  }
  function closeLayer() {
    if (!openPanel) return;
    openPanel.classList.remove('is-open');
    openPanel.setAttribute('aria-hidden', 'true');
    openPanel = null;
    if (overlay && !activeModal) overlay.classList.remove('is-open');
    syncScrollLock();
  }
  function openModal(el) {
    if (!el) return;
    if (!openPanel && !activeModal) lastFocus = document.activeElement;
    if (activeModal && activeModal !== el) { activeModal.classList.remove('is-open'); activeModal.setAttribute('aria-hidden', 'true'); }
    activeModal = el;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    syncScrollLock();
    var f = el.querySelector('button, [href], input, select, textarea');
    if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }, 80);
  }
  function closeModal() {
    if (!activeModal) return;
    activeModal.classList.remove('is-open');
    activeModal.setAttribute('aria-hidden', 'true');
    activeModal = null;
    syncScrollLock();
    if (!openPanel && lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* بی‌اهمیت */ } }
  }
  if (overlay) overlay.addEventListener('click', closeLayer);
  $$('.drawer, .modal').forEach(function (el) {
    el.addEventListener('click', function (e) {
      if (e.target === el) { if (el.classList.contains('modal')) closeModal(); else closeLayer(); }
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (activeModal) closeModal();
    else if (openPanel) closeLayer();
  });

  /* منوی کشویی دسته‌بندی در هدر (دسکتاپ + لمسی) */
  var dropBtn = $('.nav-drop-btn');
  if (dropBtn) {
    dropBtn.addEventListener('click', function (e) {
      e.preventDefault();
      var parent = dropBtn.closest('.has-drop');
      var open = parent.classList.toggle('is-open');
      dropBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    var closeDrop = function () {
      var parent = dropBtn.closest('.has-drop');
      if (!parent) return;
      parent.classList.remove('is-open');
      dropBtn.setAttribute('aria-expanded', 'false');
    };
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.has-drop')) {
        closeDrop();
        dropBtn.blur();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeDrop(); dropBtn.blur(); }
    });
  }

  /* ============================================================
     علاقه‌مندی‌ها
     ============================================================ */
  function wishCount() { return wishlist.length; }
  function updateBadges() {
    var cartCount = cart.reduce(function (sum, it) { return sum + it.qty; }, 0);
    var cb = $('#cartBadge'); var wb = $('#wishBadge');
    if (cb) { cb.textContent = faNum(cartCount); cb.hidden = cartCount === 0; }
    if (wb) { wb.textContent = faNum(wishCount()); wb.hidden = wishCount() === 0; }
  }
  function syncWishButtons(id) {
    var active = wishlist.indexOf(id) !== -1;
    $$('[data-action="wish"][data-id="' + id + '"]').forEach(function (btn) {
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      var p = getProduct(id);
      btn.setAttribute('aria-label', (active ? 'حذف از علاقه‌مندی‌ها: ' : 'افزودن به علاقه‌مندی‌ها: ') + (p ? p.name : ''));
    });
    var pmWish = $('#pmWish');
    if (pmWish && pmWish.getAttribute('data-id') === id) {
      pmWish.classList.toggle('is-active', active);
      pmWish.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }
  function toggleWish(id) {
    var p = getProduct(id);
    if (!p) return;
    var idx = wishlist.indexOf(id);
    if (idx === -1) {
      wishlist.push(id);
      toast('«' + p.name + '» به علاقه‌مندی‌ها اضافه شد.', 'success');
    } else {
      wishlist.splice(idx, 1);
      toast('«' + p.name + '» از علاقه‌مندی‌ها حذف شد.', 'info');
    }
    writeStore(WISH_KEY, wishlist);
    syncWishButtons(id);
    renderWish();
    updateBadges();
  }
  function renderWish() {
    var wrap = $('#wishItems');
    var label = $('#wishCountLabel');
    if (!wrap) return;
    if (label) label.textContent = wishlist.length ? '(' + faNum(wishlist.length) + ' محصول)' : '';
    if (!wishlist.length) {
      wrap.innerHTML = '<div class="cart-empty"><span class="empty-icon">' + icon('heart') + '</span><h4>هنوز محصولی را نشان نکرده‌ای</h4><p>با زدن قلب روی هر محصول، آن را برای بعد ذخیره کن.</p><button class="btn btn-primary" type="button" data-close>دیدن محصولات</button></div>';
      return;
    }
    wrap.innerHTML = wishlist.map(function (id) {
      var p = getProduct(id);
      return '' +
        '<div class="line-item">' +
          '<div class="li-img"><img src="' + ROOT + p.img + '" width="78" height="96" loading="lazy" alt="' + esc(p.name) + '"></div>' +
          '<div class="li-info">' +
            '<div class="li-name"><button type="button" data-action="open" data-id="' + p.id + '">' + esc(p.name) + '</button></div>' +
            '<div class="li-meta">' + esc(catTitle(p.cat)) + ' • ' + faNum(p.price) + ' تومان</div>' +
            '<div class="li-bottom">' +
              '<button class="btn btn-primary" type="button" style="padding:7px 16px;font-size:12.5px" data-action="quick" data-id="' + p.id + '">' + icon('bag', 'icon-sm') + ' افزودن به سبد</button>' +
              '<button class="li-remove" type="button" data-action="unwish" data-id="' + p.id + '" aria-label="حذف از علاقه‌مندی‌ها">' + icon('trash') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    }).join('');
  }

  /* ============================================================
     سبد خرید
     ============================================================ */
  function itemKey(it) { return it.id + '|' + it.size + '|' + it.color; }
  function saveCart() { writeStore(CART_KEY, cart); }

  function addToCart(id, size, color, qty) {
    var p = getProduct(id);
    if (!p) return false;
    qty = Math.max(1, Math.min(20, Number(qty) || 1));
    size = size || p.sizes[0];
    color = color || p.colors[0].name;
    if (p.sizes.indexOf(size) === -1) size = p.sizes[0];
    var exists = false;
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].id === id && cart[i].size === size && cart[i].color === color) {
        cart[i].qty = Math.min(20, cart[i].qty + qty); exists = true; break;
      }
    }
    if (!exists) cart.push({ id: id, size: size, color: color, qty: qty });
    saveCart();
    renderCart();
    updateBadges();
    return true;
  }
  function changeQty(key, delta) {
    for (var i = 0; i < cart.length; i++) {
      if (itemKey(cart[i]) === key) {
        cart[i].qty += delta;
        if (cart[i].qty <= 0) cart.splice(i, 1);
        else if (cart[i].qty > 20) cart[i].qty = 20;
        break;
      }
    }
    saveCart(); renderCart(); updateBadges();
  }
  function removeFromCart(key) {
    cart = cart.filter(function (it) { return itemKey(it) !== key; });
    saveCart(); renderCart(); updateBadges();
  }
  function cartTotals() {
    var count = 0, subtotal = 0;
    cart.forEach(function (it) {
      var p = getProduct(it.id); if (!p) return;
      count += it.qty; subtotal += p.price * it.qty;
    });
    var shipping = (subtotal === 0 || subtotal >= BRAND.freeShippingFrom) ? 0 : BRAND.shippingCost;
    return { count: count, subtotal: subtotal, shipping: shipping, total: subtotal + shipping };
  }

  function renderCart() {
    var wrap = $('#cartItems');
    var foot = $('#cartFoot');
    var label = $('#cartCountLabel');
    if (!wrap || !foot) return;
    var t = cartTotals();
    if (label) label.textContent = t.count ? '(' + faNum(t.count) + ' عدد)' : '';
    if (!cart.length) {
      wrap.innerHTML = '<div class="cart-empty"><span class="empty-icon">' + icon('bag') + '</span><h4>سبد خریدت خالی است</h4><p>از میان ست‌ها، لباس‌های خواب و پوشاک راحتی پاتریک انتخاب کن و اینجا اضافه کن.</p><button class="btn btn-primary" type="button" data-close>شروع خرید</button></div>';
      foot.innerHTML = '';
      return;
    }
    wrap.innerHTML = cart.map(function (it) {
      var p = getProduct(it.id);
      var key = itemKey(it);
      var swatch = '';
      for (var i = 0; i < p.colors.length; i++) if (p.colors[i].name === it.color) swatch = p.colors[i].hex;
      return '' +
        '<div class="line-item">' +
          '<div class="li-img"><img src="' + ROOT + p.img + '" width="78" height="96" loading="lazy" alt="' + esc(p.name) + '"></div>' +
          '<div class="li-info">' +
            '<div class="li-name"><button type="button" data-action="open" data-id="' + p.id + '">' + esc(p.name) + '</button></div>' +
            '<div class="li-meta"><span>سایز: ' + esc(it.size) + '</span><span><i style="background:' + swatch + '"></i>' + esc(it.color) + '</span></div>' +
            '<div class="li-bottom">' +
              '<div class="qty-stepper" role="group" aria-label="تغییر تعداد ' + esc(p.name) + '">' +
                '<button type="button" data-action="qty" data-key="' + esc(key) + '" data-delta="-1" aria-label="کاهش تعداد">' + icon('minus') + '</button>' +
                '<output aria-label="تعداد">' + faNum(it.qty) + '</output>' +
                '<button type="button" data-action="qty" data-key="' + esc(key) + '" data-delta="1" aria-label="افزایش تعداد">' + icon('plus') + '</button>' +
              '</div>' +
              '<span class="li-price">' + faNum(p.price * it.qty) + ' <small>تومان</small></span>' +
            '</div>' +
          '</div>' +
          '<button class="li-remove" type="button" data-action="remove" data-key="' + esc(key) + '" aria-label="حذف ' + esc(p.name) + ' از سبد">' + icon('trash') + '</button>' +
        '</div>';
    }).join('');

    var remaining = BRAND.freeShippingFrom - t.subtotal;
    var pct = Math.min(100, Math.round((t.subtotal / BRAND.freeShippingFrom) * 100));
    var note = t.shipping === 0
      ? '<p class="sum-note free">' + icon('truck', 'icon-sm') + ' ارسال سفارش شما رایگان است.</p>'
      : '<p class="sum-note">' + icon('truck', 'icon-sm') + ' با ' + toman(remaining) + ' خرید بیشتر، ارسال رایگان می‌شود.</p>';
    foot.innerHTML = '' +
      note +
      '<div class="ship-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
      '<div class="sum-row"><span>جمع کالاها (' + faNum(t.count) + ' عدد)</span><b>' + toman(t.subtotal) + '</b></div>' +
      '<div class="sum-row"><span>هزینه ارسال</span><b>' + (t.shipping === 0 ? 'رایگان' : toman(t.shipping)) + '</b></div>' +
      '<div class="sum-row total"><span>مبلغ قابل پرداخت</span><b>' + toman(t.total) + '</b></div>' +
      '<a class="btn btn-primary btn-block" href="' + ROOT + 'checkout.html">ادامه و ثبت سفارش ' + icon('arrow-left', 'icon-sm') + '</a>' +
      '<button class="btn btn-ghost btn-block" type="button" data-close>ادامه خرید</button>';
  }

  /* ============================================================
     مودال جزئیات محصول
     ============================================================ */
  var productModal = $('#productModal');
  var productModalBody = $('#productModalBody');
  var pmState = null;

  function starsHTML(rating, cls) {
    var full = Math.round(rating);
    var out = '';
    for (var i = 1; i <= 5; i++) out += '<svg class="icon ' + (cls || 'icon-sm') + '" aria-hidden="true" style="opacity:' + (i <= full ? 1 : .28) + '"><use href="#i-star"/></svg>';
    return out;
  }

  function openProduct(id) {
    var p = getProduct(id);
    if (!p || !productModal) return;
    var single = p.sizes.length === 1;
    pmState = { id: p.id, size: single ? p.sizes[0] : null, color: p.colors[0].name, qty: 1 };
    renderProductModal();
    openModal(productModal);
  }

  function renderProductModal() {
    var p = getProduct(pmState.id);
    if (!p) return;
    var badges = '';
    if (p.off > 0) badges += '<span class="pc-badge pb-sale">' + faNum(p.off) + '٪ تخفیف</span>';
    if (p.isNew) badges += '<span class="pc-badge pb-new">جدید</span>';
    if (p.hot) badges += '<span class="pc-badge pb-hot">پرفروش</span>';
    var priceHTML = p.off > 0
      ? '<span class="price">' + faNum(p.price) + '<small>تومان</small></span><span class="old-price">' + faNum(p.oldPrice) + ' تومان</span><span class="off-badge">' + faNum(p.off) + '٪</span>'
      : '<span class="price">' + faNum(p.price) + '<small>تومان</small></span>';
    var colorsHTML = p.colors.map(function (c) {
      var act = c.name === pmState.color;
      return '<button type="button" class="color-opt' + (act ? ' is-active' : '') + '" data-action="pm-color" data-value="' + esc(c.name) + '" aria-pressed="' + act + '"><i style="background:' + c.hex + '"></i>' + esc(c.name) + '</button>';
    }).join('');
    var sizesHTML = p.sizes.map(function (s) {
      var act = s === pmState.size;
      return '<button type="button" class="size-opt' + (act ? ' is-active' : '') + '" data-action="pm-size" data-value="' + esc(s) + '" aria-pressed="' + act + '">' + esc(s) + '</button>';
    }).join('');
    var wishActive = wishlist.indexOf(p.id) !== -1;
    var singleSizeNote = p.sizes.length === 1 ? ' <span>(تک‌سایز)</span>' : '';
    productModalBody.innerHTML = '' +
      '<button class="icon-btn modal-close" type="button" data-close aria-label="بستن جزئیات محصول">' + icon('close') + '</button>' +
      '<div class="pm-grid">' +
        '<div class="pm-media">' +
          '<div class="pm-badges">' + badges + '</div>' +
          '<img src="' + ROOT + p.img + '" width="720" height="960" alt="' + esc(p.name + ' — تصویر محصول پاتریک') + '">' +
        '</div>' +
        '<div class="pm-info">' +
          '<span class="pm-cat">' + esc(catTitle(p.cat)) + '</span>' +
          '<h3 class="pm-title" id="pmTitle">' + esc(p.name) + '</h3>' +
          '<div class="pm-rating"><span class="pc-stars">' + starsHTML(p.rating) + '<b>' + faNum(p.rating) + '</b></span><span>از ۵ • ' + faNum(p.reviews) + ' نظر ثبت‌شده • ' + faNum(p.sold) + ' فروش موفق</span></div>' +
          '<div class="pm-price">' + priceHTML + '</div>' +
          '<p class="pm-desc">' + esc(p.desc) + '</p>' +
          '<div class="pm-group">' +
            '<div class="pm-label">رنگ <span id="pmColorName">' + esc(pmState.color) + '</span></div>' +
            '<div class="color-opts" role="group" aria-label="انتخاب رنگ">' + colorsHTML + '</div>' +
          '</div>' +
          '<div class="pm-group">' +
            '<div class="pm-label"><span style="color:var(--ink);font-weight:700;font-size:13.5px">سایز' + singleSizeNote + '</span><button type="button" class="size-guide-link" data-action="size-guide" data-cat="' + p.cat + '">' + icon('ruler', 'icon-xs') + ' راهنمای سایز</button></div>' +
            '<div class="size-opts" id="pmSizes" role="group" aria-label="انتخاب سایز">' + sizesHTML + '</div>' +
          '</div>' +
          '<div class="pm-buy">' +
            '<div class="qty-stepper" role="group" aria-label="تعداد">' +
              '<button type="button" data-action="pm-qty" data-delta="-1" aria-label="کاهش تعداد">' + icon('minus') + '</button>' +
              '<output id="pmQty" aria-label="تعداد">' + faNum(pmState.qty) + '</output>' +
              '<button type="button" data-action="pm-qty" data-delta="1" aria-label="افزایش تعداد">' + icon('plus') + '</button>' +
            '</div>' +
            '<button class="btn btn-primary" type="button" data-action="pm-add">' + icon('bag', 'icon-sm') + ' افزودن به سبد خرید</button>' +
            '<button class="pm-wish' + (wishActive ? ' is-active' : '') + '" type="button" id="pmWish" data-action="wish" data-id="' + p.id + '" aria-pressed="' + wishActive + '" aria-label="علاقه‌مندی" title="علاقه‌مندی">' + icon('heart') + '</button>' +
          '</div>' +
          '<ul class="pm-perks">' +
            '<li>' + icon('truck') + ' ارسال رایگان برای سفارش‌های بالای ' + toman(BRAND.freeShippingFrom) + '</li>' +
            '<li>' + icon('shield') + ' ضمانت اصالت کالا و ۷ روز مهلت بازگشت</li>' +
            '<li>' + icon('lock') + ' پرداخت امن از درگاه بانکی</li>' +
          '</ul>' +
          '<ul class="pm-features">' + p.features.map(function (f) { return '<li>' + icon('check') + '<span>' + esc(f) + '</span></li>'; }).join('') + '</ul>' +
          '<div class="pm-details">' +
            '<div><small>جنس و متریال</small><strong>' + esc(p.material) + '</strong></div>' +
            '<div><small>نحوه نگهداری</small><strong>' + esc(p.care) + '</strong></div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function updatePMModal() {
    if (!pmState) return;
    $$('#productModal [data-action="pm-color"]').forEach(function (b) {
      var act = b.getAttribute('data-value') === pmState.color;
      b.classList.toggle('is-active', act); b.setAttribute('aria-pressed', act ? 'true' : 'false');
    });
    var nameEl = $('#pmColorName'); if (nameEl) nameEl.textContent = pmState.color;
    $$('#productModal [data-action="pm-size"]').forEach(function (b) {
      var act = b.getAttribute('data-value') === pmState.size;
      b.classList.toggle('is-active', act); b.setAttribute('aria-pressed', act ? 'true' : 'false');
    });
    var qEl = $('#pmQty'); if (qEl) qEl.textContent = faNum(pmState.qty);
  }

  /* ============================================================
     راهنمای سایز
     ============================================================ */
  var sizeModal = $('#sizeModal');
  var sizeTabs = $('#sizeTabs');
  var sizeContent = $('#sizeContent');
  var sizeActive = SIZE_GUIDE[0].id;

  function renderSizeGuide() {
    if (!sizeTabs || !sizeContent) return;
    sizeTabs.innerHTML = SIZE_GUIDE.map(function (g) {
      return '<button type="button" class="size-tab' + (g.id === sizeActive ? ' is-active' : '') + '" role="tab" aria-selected="' + (g.id === sizeActive) + '" data-action="size-tab" data-value="' + g.id + '">' + esc(g.title) + '</button>';
    }).join('');
    var g = SIZE_GUIDE.filter(function (x) { return x.id === sizeActive; })[0] || SIZE_GUIDE[0];
    var head = '<tr>' + g.cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr>';
    var body = g.rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return i === 0 ? '<th scope="row" style="background:transparent;border-top:1px solid var(--line);font-weight:700;color:var(--rose-d)">' + esc(c) + '</th>' : '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('');
    sizeContent.innerHTML = '' +
      '<p class="size-note">' + icon('sparkle', 'icon-sm') + '<span>' + esc(g.note) + '</span></p>' +
      '<table class="size-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>';
  }
  function openSizeGuide(catId) {
    if (catId) sizeActive = guideForCat(catId);
    renderSizeGuide();
    openModal(sizeModal);
  }

  /* ============================================================
     رویدادهای سراسری (data-action)
     ============================================================ */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-action]');
    if (t) {
      var action = t.getAttribute('data-action');
      var id = t.getAttribute('data-id');

      if (action === 'wish') { toggleWish(id); return; }
      if (action === 'quick') {
        var p = getProduct(id);
        if (p) {
          addToCart(p.id, p.sizes[0], p.colors[0].name, 1);
          toast('«' + p.name + '» (سایز ' + p.sizes[0] + '، ' + p.colors[0].name + ') به سبد اضافه شد.', 'success');
        }
        return;
      }
      if (action === 'unwish') { toggleWish(id); return; }
      if (action === 'remove') { removeFromCart(t.getAttribute('data-key')); toast('محصول از سبد خرید حذف شد.', 'info'); return; }
      if (action === 'qty') { changeQty(t.getAttribute('data-key'), Number(t.getAttribute('data-delta'))); return; }
      if (action === 'open') {
        if (openPanel) closeLayer();
        openProduct(id);
        return;
      }
      if (action === 'pm-color') { if (pmState) { pmState.color = t.getAttribute('data-value'); updatePMModal(); } return; }
      if (action === 'pm-size') {
        if (pmState) {
          pmState.size = t.getAttribute('data-value');
          var box = $('#pmSizes'); if (box) box.classList.remove('is-invalid');
          updatePMModal();
        }
        return;
      }
      if (action === 'pm-qty') {
        if (pmState) {
          pmState.qty = Math.max(1, Math.min(20, pmState.qty + Number(t.getAttribute('data-delta'))));
          updatePMModal();
        }
        return;
      }
      if (action === 'pm-add') {
        if (!pmState) return;
        var prod = getProduct(pmState.id);
        if (!pmState.size) {
          var sizeBox = $('#pmSizes');
          if (sizeBox) { sizeBox.classList.remove('is-invalid'); void sizeBox.offsetWidth; sizeBox.classList.add('is-invalid'); }
          toast('لطفاً ابتدا سایز را انتخاب کن.', 'warn');
          return;
        }
        addToCart(pmState.id, pmState.size, pmState.color, pmState.qty);
        toast('«' + prod.name + '» (سایز ' + pmState.size + '، ' + pmState.color + ' × ' + faNum(pmState.qty) + ') به سبد اضافه شد.', 'success');
        closeModal();
        return;
      }
      if (action === 'size-guide') { openSizeGuide(t.getAttribute('data-guide') || t.getAttribute('data-cat')); return; }
      if (action === 'size-tab') { sizeActive = t.getAttribute('data-value'); renderSizeGuide(); return; }
    }

    var closer = e.target.closest('[data-close]');
    if (closer) {
      var parentModal = closer.closest('.modal');
      if (parentModal) { closeModal(); return; }
      if (closer.closest('.drawer')) { closeLayer(); return; }
      if (closer.closest('.cart-empty')) { closeLayer(); return; }
    }
  });

  /* دکمه‌های بازکردن کشوها */
  var cartOpenBtn = $('#cartOpenBtn');
  if (cartOpenBtn) cartOpenBtn.addEventListener('click', function () { openLayer($('#cartDrawer')); });
  var wishOpenBtn = $('#wishOpenBtn');
  if (wishOpenBtn) wishOpenBtn.addEventListener('click', function () { openLayer($('#wishDrawer')); });
  var menuOpenBtn = $('#menuOpenBtn');
  if (menuOpenBtn) menuOpenBtn.addEventListener('click', function () {
    openLayer($('#mobileMenu'));
    menuOpenBtn.setAttribute('aria-expanded', 'true');
  });
  if (overlay) overlay.addEventListener('click', function () { if (menuOpenBtn) menuOpenBtn.setAttribute('aria-expanded', 'false'); });

  /* دکمه جست‌وجوی هدر */
  var headerSearchBtn = $('#headerSearchBtn');
  if (headerSearchBtn) {
    headerSearchBtn.addEventListener('click', function () {
      var shop = $('#shop');
      if (!shop) { window.location.href = ROOT + 'index.html#shop'; return; }
      shop.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(function () {
        if (searchInput) { searchInput.focus({ preventScroll: true }); searchInput.select(); }
      }, 520);
    });
  }

  /* لینک‌های دسته‌بندی (کارت‌ها، منو، فوتر) */
  $$('[data-cat]').forEach(function (link) {
    if (link.hasAttribute('data-cat-filter')) return;
    link.addEventListener('click', function (e) {
      var cat = link.getAttribute('data-cat');
      if (!cat) return;
      e.preventDefault();
      if (openPanel) closeLayer();
      state.cat = cat;
      state.q = '';
      state.onlySale = false;
      state.sort = 'default';
      syncFilterUI();
      var shop = $('#shop');
      if (shop) shop.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  /* لینک‌های منوی موبایل */
  $$('[data-nav]').forEach(function (a) {
    a.addEventListener('click', function () { closeLayer(); });
  });

  /* آکاردئون سوالات متداول */
  $$('.faq-q').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.closest('.faq-item');
      var wasOpen = item.classList.contains('is-open');
      $$('.faq-item').forEach(function (it) {
        it.classList.remove('is-open');
        var q = $('.faq-q', it); var a = $('.faq-a', it);
        if (q) q.setAttribute('aria-expanded', 'false');
        if (a) a.hidden = true;
      });
      if (!wasOpen) {
        item.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        var ans = $('.faq-a', item); if (ans) ans.hidden = false;
      }
    });
  });

  /* خبرنامه */
  var newsForm = $('#newsletterForm');
  if (newsForm) {
    newsForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('#newsEmail');
      var val = input ? input.value.trim() : '';
      var ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
      if (!ok) {
        newsForm.classList.add('is-error');
        toast('لطفاً یک ایمیل معتبر وارد کن؛ مثل name@mail.com', 'warn');
        if (input) input.focus();
        return;
      }
      newsForm.classList.remove('is-error');
      writeStore(EMAIL_KEY, val);
      toast('عضویتت ثبت شد! کد تخفیف ' + BRAND.discountCode + ' برای ۱۰٪ اولین خرید فعال است.', 'success');
      input.value = '';
    });
    var newsInput = $('#newsEmail');
    if (newsInput) newsInput.addEventListener('input', function () { newsForm.classList.remove('is-error'); });
  }

  /* هدر چسبان و بازگشت به بالا */
  var header = $('#siteHeader');
  var backTop = $('#backToTop');
  function onScroll() {
    var y = window.pageYOffset || document.documentElement.scrollTop;
    if (header) header.classList.toggle('is-scrolled', y > 12);
    if (backTop) backTop.classList.toggle('is-visible', y > 500);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  if (backTop) backTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  /* لینک فعال منو هنگام اسکرول */
  var navLinks = $$('.main-nav .nav-link[href^="#"]');
  if ('IntersectionObserver' in window && navLinks.length) {
    var sections = navLinks.map(function (a) { return document.querySelector(a.getAttribute('href')); }).filter(Boolean);
    var navObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { navObs.observe(s); });
  }

  /* پیوند مستقیم با ?q= برای جست‌وجو */
  try {
    var params = new URLSearchParams(window.location.search);
    var q0 = params.get('q');
    if (q0) { state.q = q0; }
  } catch (e) { /* بی‌اهمیت */ }

  /* ---------- شروع ---------- */
  CATEGORIES.forEach(function (c) {
    var n = PRODUCTS.filter(function (p) { return p.cat === c.id; }).length;
    $$('[data-cat-count="' + c.id + '"]').forEach(function (el) { el.textContent = faNum(n) + ' محصول'; });
  });
  if (searchInput) searchInput.value = state.q;
  if (searchClear) searchClear.hidden = !state.q;
  renderChips();
  renderGrid();
  renderSale();
  renderBest();
  renderWish();
  renderCart();
  updateBadges();
  observeReveal(document);
})();
