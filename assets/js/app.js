/* پاتریک | منطق فروشگاه نسل جدید: ویترین، فیلتر زنده، سبد، علاقه‌مندی، ست‌چین، دستیار خرید، صفحه محصول */
(function () {
  'use strict';

  var DATA = window.PATRICK;
  if (!DATA) return;

  var BRAND = DATA.brand;
  var CATEGORIES = DATA.categories;
  var PRODUCTS = (DATA.products || []).filter(function (p) { return !p.hidden; });
  var SIZE_GUIDE = DATA.sizeGuide || [];
  var BASE = document.body.getAttribute('data-root') || '';
  var PAGE = document.body.getAttribute('data-page') || 'home';

  var CART_KEY = 'patrick_cart_v1';
  var WISH_KEY = 'patrick_wishlist_v1';

  var GENDERS = { women: 'زنانه', men: 'مردانه', kids: 'بچه‌گانه' };

  /* ---------- ابزارها ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function faNum(n) { return Number(n).toLocaleString('fa-IR'); }
  function toman(n) { return faNum(n) + ' تومان'; }
  function pad2(n) { n = Math.max(0, Math.floor(n)); var s = String(n); return s.length < 2 ? '۰' + faNum(n) : faNum(n); }
  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; });
  }
  function icon(name, extra) { return '<svg class="icon ' + (extra || '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
  function imgUrl(p) { return BASE + p.img; }
  function productUrl(p) { return BASE + 'products/' + p.slug + '/'; }
  function catUrl(c) { return BASE + 'categories/' + c.slug + '/'; }
  function homeUrl(suffix) { return (BASE || '') + 'index.html' + (suffix || ''); }
  function getProduct(id) { for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i]; return null; }
  function getCategory(id) { for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i]; return null; }
  function catTitle(id) { var c = getCategory(id); return c ? c.title : ''; }
  function catGender(id) { var c = getCategory(id); return c ? c.gender : 'women'; }
  function offOf(p) { return p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0; }
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
      .replace(/[\u200c\u200f\u200e]/g, '')
      .replace(/[\u064b-\u065f\u0670]/g, '')
      .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
      .replace(/\s+/g, ' ').trim();
  }
  function toLatinDigits(s) {
    return String(s).replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); }).replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
  }
  function onlyDigits(s) { return toLatinDigits(s).replace(/\D/g, ''); }
  function readStore(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function writeStore(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* بی‌اهمیت */ }
  }
  function debounce(fn, ms) {
    var t; return function () { var args = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, args); }, ms); };
  }

  /* ---------- توست ---------- */
  function toast(message, type) {
    var wrap = $('#toasts'); if (!wrap) return;
    type = type || 'info';
    var el = document.createElement('div');
    el.className = 'toast toast-' + type;
    var ic = type === 'success' ? 'check' : (type === 'warn' ? 'sparkle' : 'bag');
    el.innerHTML = icon(ic) + '<span>' + esc(message) + '</span>';
    wrap.appendChild(el);
    setTimeout(function () { el.classList.add('is-out'); }, 2800);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3200);
  }

  /* ---------- وضعیت سبد و علاقه‌مندی ---------- */
  var cart = readStore(CART_KEY, []);
  if (!Array.isArray(cart)) cart = [];
  cart = cart.filter(function (it) { return it && getProduct(it.id) && it.qty > 0; });

  var wishlist = readStore(WISH_KEY, []);
  if (!Array.isArray(wishlist)) wishlist = [];
  wishlist = wishlist.filter(function (id) { return !!getProduct(id); });

  function saveCart() { writeStore(CART_KEY, cart); }
  function saveWish() { writeStore(WISH_KEY, wishlist); }
  function itemKey(it) { return it.id + '|' + it.size + '|' + it.color; }
  function cartCount() { return cart.reduce(function (s, it) { return s + it.qty; }, 0); }

  function addToCart(id, size, color, qty, quiet) {
    var p = getProduct(id); if (!p) return false;
    size = size || p.sizes[0];
    color = color || (p.colors[0] && p.colors[0].name) || '';
    qty = Math.max(1, parseInt(qty, 10) || 1);
    var key = id + '|' + size + '|' + color;
    var found = null;
    for (var i = 0; i < cart.length; i++) if (itemKey(cart[i]) === key) { found = cart[i]; break; }
    if (found) found.qty = Math.min(20, found.qty + qty);
    else cart.push({ id: id, size: size, color: color, qty: qty });
    saveCart();
    renderCart();
    updateBadges();
    document.dispatchEvent(new CustomEvent('patrick:cart'));
    if (!quiet) {
      toast('«' + p.name + '» به سبد اضافه شد — سایز ' + size + '، رنگ ' + color, 'success');
    }
    return true;
  }

  function defaultAdd(id, quiet) {
    var p = getProduct(id); if (!p) return;
    addToCart(id, p.sizes[0], (p.colors[0] && p.colors[0].name) || '', 1, quiet);
  }

  function changeQty(key, delta) {
    for (var i = 0; i < cart.length; i++) {
      if (itemKey(cart[i]) === key) {
        cart[i].qty += delta;
        if (cart[i].qty <= 0) cart.splice(i, 1);
        break;
      }
    }
    saveCart(); renderCart(); updateBadges();
    document.dispatchEvent(new CustomEvent('patrick:cart'));
  }
  function removeFromCart(key) {
    cart = cart.filter(function (it) { return itemKey(it) !== key; });
    saveCart(); renderCart(); updateBadges();
    document.dispatchEvent(new CustomEvent('patrick:cart'));
  }

  function cartTotals() {
    var count = 0, subtotal = 0;
    cart.forEach(function (it) { var p = getProduct(it.id); if (!p) return; count += it.qty; subtotal += p.price * it.qty; });
    var free = subtotal >= BRAND.freeShippingFrom;
    var shipping = count ? (free ? 0 : BRAND.shippingCost) : 0;
    return { count: count, subtotal: subtotal, shipping: shipping, free: free, remaining: Math.max(0, BRAND.freeShippingFrom - subtotal), total: subtotal + shipping };
  }

  function renderCart() {
    var itemsBox = $('#cartItems'); if (!itemsBox) return;
    var foot = $('#cartFoot');
    var meter = $('#shipMeter');
    var label = $('#cartCountLabel');
    var t = cartTotals();
    if (label) label.textContent = t.count ? '(' + faNum(t.count) + ' کالا)' : '';

    if (!cart.length) {
      itemsBox.innerHTML = '<div class="drawer-empty">' +
        '<span class="empty-icon">' + icon('bag') + '</span>' +
        '<strong>سبد خریدت خالی است</strong>' +
        '<p>از میان ۳۴ محصول پاتریک انتخاب کن و به سبد اضافه کن.</p>' +
        '<a class="btn btn-gold btn-sm" href="' + homeUrl('#shop') + '">رفتن به فروشگاه</a>' +
        '</div>';
      if (meter) meter.innerHTML = '';
      if (foot) foot.innerHTML = '';
      return;
    }

    if (meter) {
      var pct = Math.min(100, Math.round((t.subtotal / BRAND.freeShippingFrom) * 100));
      meter.innerHTML = '<p class="sm-text' + (t.free ? ' is-free' : '') + '">' +
        (t.free ? '<b>ارسال رایگان برای این سفارش فعال شد.</b>' : 'با <b>' + toman(t.remaining) + '</b> خرید بیشتر، ارسال رایگان می‌شود.') +
        '</p><div class="sm-bar"><span class="sm-fill' + (t.free ? ' is-free' : '') + '" style="width:' + pct + '%"></span></div>';
    }

    itemsBox.innerHTML = cart.map(function (it) {
      var p = getProduct(it.id); if (!p) return '';
      var key = itemKey(it);
      return '<div class="cart-item" data-key="' + esc(key) + '">' +
        '<a class="ci-img" href="' + productUrl(p) + '"><img src="' + imgUrl(p) + '" width="62" height="78" loading="lazy" alt="' + esc(p.name) + '"></a>' +
        '<div class="ci-info">' +
          '<div class="ci-name"><a href="' + productUrl(p) + '">' + esc(p.name) + '</a></div>' +
          '<div class="ci-meta">سایز ' + esc(it.size) + ' • رنگ ' + esc(it.color) + '</div>' +
          '<div class="ci-bottom">' +
            '<div class="qty">' +
              '<button type="button" class="qty-btn" data-cart-qty="-1" aria-label="کاهش تعداد">−</button>' +
              '<input type="text" inputmode="numeric" value="' + faNum(it.qty) + '" data-cart-input aria-label="تعداد">' +
              '<button type="button" class="qty-btn" data-cart-qty="1" aria-label="افزایش تعداد">+</button>' +
            '</div>' +
            '<span class="ci-price">' + faNum(p.price * it.qty) + ' <small>تومان</small></span>' +
          '</div>' +
        '</div>' +
        '<div class="ci-side"><button type="button" class="ci-remove" data-cart-remove aria-label="حذف از سبد">' + icon('trash', 'icon-sm') + '</button></div>' +
        '</div>';
    }).join('');

    if (foot) {
      foot.innerHTML =
        '<div class="sum-row"><span>جمع کالاها (' + faNum(t.count) + ' عدد)</span><b>' + toman(t.subtotal) + '</b></div>' +
        '<div class="sum-row"><span>هزینه ارسال</span><b>' + (t.free ? '<span style="color:var(--green)">رایگان</span>' : toman(t.shipping)) + '</b></div>' +
        '<div class="sum-row total"><span>قابل پرداخت</span><b>' + toman(t.total) + '</b></div>' +
        '<a class="btn btn-gold btn-block" href="' + (BASE || '') + 'checkout.html">ثبت سفارش ' + icon('arrow-left', 'icon-sm') + '</a>' +
        '<p class="drawer-note">کد تخفیف ۱۰٪ را در مرحله ثبت سفارش وارد کن: <bdi>PATRICK10</bdi></p>';
    }
  }

  /* ---------- علاقه‌مندی ---------- */
  function isWished(id) { return wishlist.indexOf(id) !== -1; }
  function syncWishButtons(id) {
    $$('[data-wish="' + id + '"]').forEach(function (b) {
      var on = isWished(id);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.classList.toggle('is-active', on);
    });
  }
  function toggleWish(id) {
    var p = getProduct(id); if (!p) return;
    if (isWished(id)) {
      wishlist = wishlist.filter(function (x) { return x !== id; });
      toast('از علاقه‌مندی‌ها حذف شد.', 'info');
    } else {
      wishlist.push(id);
      toast('«' + p.name + '» به علاقه‌مندی‌ها اضافه شد.', 'success');
    }
    saveWish(); syncWishButtons(id); renderWish(); updateBadges();
  }
  function renderWish() {
    var box = $('#wishItems'); if (!box) return;
    var foot = $('#wishFoot');
    if (!wishlist.length) {
      box.innerHTML = '<div class="drawer-empty">' +
        '<span class="empty-icon">' + icon('heart') + '</span>' +
        '<strong>هنوز چیزی را نشان نکرده‌ای</strong>' +
        '<p>با زدن قلب روی هر محصول، آن را برای بعد ذخیره کن.</p>' +
        '<a class="btn btn-gold btn-sm" href="' + homeUrl('#shop') + '">دیدن محصولات</a>' +
        '</div>';
      if (foot) foot.innerHTML = '';
      return;
    }
    box.innerHTML = wishlist.map(function (id) {
      var p = getProduct(id); if (!p) return '';
      return '<div class="wish-item">' +
        '<a class="ci-img" href="' + productUrl(p) + '"><img src="' + imgUrl(p) + '" width="62" height="78" loading="lazy" alt="' + esc(p.name) + '"></a>' +
        '<div class="ci-info">' +
          '<div class="ci-name"><a href="' + productUrl(p) + '">' + esc(p.name) + '</a></div>' +
          '<div class="ci-meta">' + esc(catTitle(p.cat)) + '</div>' +
          '<div class="ci-bottom"><span class="ci-price">' + faNum(p.price) + ' <small>تومان</small></span>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-add="' + p.id + '">' + icon('bag', 'icon-sm') + ' افزودن</button></div>' +
        '</div>' +
        '<div class="ci-side"><button type="button" class="ci-remove" data-wish="' + p.id + '" aria-label="حذف از علاقه‌مندی‌ها">' + icon('trash', 'icon-sm') + '</button></div>' +
        '</div>';
    }).join('');
    if (foot) foot.innerHTML = '<p class="drawer-note">علاقه‌مندی‌هایت در همین مرورگر ذخیره می‌شود؛ با پاک کردن حافظه مرورگر پاک می‌شود.</p>';
  }

  function updateBadges() {
    var c = cartCount(), w = wishlist.length;
    var cb = $('#cartBadge'); if (cb) { cb.textContent = faNum(c); cb.hidden = c === 0; }
    var wb = $('#wishBadge'); if (wb) { wb.textContent = faNum(w); wb.hidden = w === 0; }
  }

  /* ---------- لایه‌ها: دراور و مودال ---------- */
  var overlay = $('#overlay');
  var lastFocus = null;
  function openDrawer(el) {
    if (!el) return;
    closeDrawers();
    lastFocus = document.activeElement;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    if (overlay) overlay.classList.add('is-open');
    document.body.classList.add('no-scroll');
    var btn = el.querySelector('[data-close]'); if (btn) btn.focus({ preventScroll: true });
  }
  function closeDrawers() {
    $$('.drawer.is-open').forEach(function (d) { d.classList.remove('is-open'); d.setAttribute('aria-hidden', 'true'); });
    if (overlay) overlay.classList.remove('is-open');
    var menuBtn = $('#menuOpenBtn'); if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    if (!$$('.modal:not([hidden])').length) document.body.classList.remove('no-scroll');
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* بی‌اهمیت */ } lastFocus = null; }
  }
  function openModal(el) {
    if (!el) return;
    lastFocus = document.activeElement;
    el.hidden = false;
    document.body.classList.add('no-scroll');
    var f = el.querySelector('input, button:not([data-close])'); if (f) f.focus({ preventScroll: true });
  }
  function closeModal(el) {
    if (!el) return;
    el.hidden = true;
    if (!$$('.drawer.is-open').length && !$$('.modal:not([hidden])').length) document.body.classList.remove('no-scroll');
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* بی‌اهمیت */ } lastFocus = null; }
  }
  function closeTopLayer() {
    var openModalEl = $$('.modal:not([hidden])').pop();
    if (openModalEl) { closeModal(openModalEl); return; }
    if ($$('.drawer.is-open').length) closeDrawers();
  }

  /* ---------- راهنمای سایز (مودال) ---------- */
  function guideTableHTML(g) {
    var head = '<tr>' + g.cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr>';
    var body = g.rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return i === 0 ? '<th scope="row">' + esc(c) + '</th>' : '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('');
    return '<p class="guide-note">' + esc(g.note) + '</p><div class="table-wrap"><table class="size-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
  }
  function openSizeGuide(guideId) {
    var modal = $('#sizeModal'); if (!modal) return;
    var title = $('#sizeModalTitle'); var body = $('#sizeModalBody');
    var tabs = $('#sizeModalTabs');
    if (tabs) {
      tabs.innerHTML = SIZE_GUIDE.map(function (g) {
        return '<button type="button" class="pill-tab' + (g.id === guideId ? ' is-active' : '') + '" data-guide-tab="' + g.id + '">' + esc(g.title) + '</button>';
      }).join('');
    }
    var g = SIZE_GUIDE.filter(function (x) { return x.id === guideId; })[0] || SIZE_GUIDE[0];
    if (!g) return;
    if (title) title.textContent = 'راهنمای سایز — ' + g.title;
    if (body) body.innerHTML = guideTableHTML(g);
    openModal(modal);
  }

  /* ---------- هدر، منو، جست‌وجوی سراسری ---------- */
  function initHeader() {
    var header = $('#siteHeader');
    if (header) {
      var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }

    var dropLi = $('.has-drop');
    var dropBtn = $('.nav-drop-btn');
    if (dropLi && dropBtn) {
      dropBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = dropLi.classList.toggle('is-open');
        dropBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      document.addEventListener('click', function (e) {
        if (!dropLi.contains(e.target)) { dropLi.classList.remove('is-open'); dropBtn.setAttribute('aria-expanded', 'false'); }
      });
    }

    var menuBtn = $('#menuOpenBtn');
    var mobileMenu = $('#mobileMenu');
    if (menuBtn && mobileMenu) {
      menuBtn.addEventListener('click', function () {
        if (mobileMenu.classList.contains('is-open')) closeDrawers();
        else { openDrawer(mobileMenu); menuBtn.setAttribute('aria-expanded', 'true'); }
      });
      $$('a', mobileMenu).forEach(function (a) { a.addEventListener('click', closeDrawers); });
    }

    var cartBtn = $('#cartOpenBtn');
    if (cartBtn) cartBtn.addEventListener('click', function () { renderCart(); openDrawer($('#cartDrawer')); });
    var wishBtn = $('#wishOpenBtn');
    if (wishBtn) wishBtn.addEventListener('click', function () { renderWish(); openDrawer($('#wishDrawer')); });

    if (overlay) overlay.addEventListener('click', closeDrawers);

    document.addEventListener('click', function (e) {
      var closer = e.target.closest('[data-close]');
      if (closer) {
        var modal = closer.closest('.modal');
        if (modal) closeModal(modal); else closeDrawers();
        return;
      }
      if (e.target.classList && e.target.classList.contains('modal-backdrop')) {
        closeModal(e.target.closest('.modal'));
      }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeTopLayer(); });

    /* جست‌وجوی سراسری */
    var searchModal = $('#searchModal');
    var searchBtn = $('#headerSearchBtn');
    var gInput = $('#globalSearchInput');
    var gResults = $('#searchResults');
    var gHint = $('#searchHint');
    var gAll = $('#searchAllLink');

    function runGlobalSearch() {
      if (!gInput || !gResults) return;
      var q = norm(gInput.value);
      if (!q) {
        gResults.innerHTML = '';
        if (gHint) gHint.hidden = false;
        if (gAll) gAll.hidden = true;
        return;
      }
      if (gHint) gHint.hidden = true;
      var tokens = q.split(' ').filter(Boolean);
      var hits = PRODUCTS.map(function (p) {
        var hay = norm(p.name + ' ' + catTitle(p.cat) + ' ' + p.desc + ' ' + (p.colors || []).map(function (c) { return c.name; }).join(' ') + ' ' + (p.material || ''));
        var all = tokens.every(function (tk) { return hay.indexOf(tk) !== -1; });
        if (!all) return null;
        var score = 0;
        if (norm(p.name).indexOf(q) !== -1) score += 100;
        if (norm(catTitle(p.cat)).indexOf(q) !== -1) score += 30;
        score += (p.sold || 0) / 50;
        return { p: p, score: score };
      }).filter(Boolean).sort(function (a, b) { return b.score - a.score; });
      if (!hits.length) {
        gResults.innerHTML = '<p class="search-empty">محصولی با «' + esc(gInput.value.trim()) + '» پیدا نشد. عبارت دیگری را امتحان کن؛ مثلاً «سوتین»، «مانتو» یا «هودی».</p>';
      } else {
        gResults.innerHTML = hits.slice(0, 6).map(function (h) {
          var p = h.p;
          return '<a class="sr-item" href="' + productUrl(p) + '">' +
            '<span class="sr-img"><img src="' + imgUrl(p) + '" width="46" height="58" loading="lazy" alt="' + esc(p.name) + '"></span>' +
            '<span class="sr-info"><strong>' + esc(p.name) + '</strong><small>' + esc(catTitle(p.cat)) + ' • ' + toman(p.price) + '</small></span>' +
            icon('arrow-left', 'icon-sm') + '</a>';
        }).join('');
      }
      if (gAll) {
        gAll.hidden = false;
        gAll.setAttribute('href', homeUrl('?q=' + encodeURIComponent(gInput.value.trim()) + '#shop'));
        gAll.innerHTML = 'دیدن همه نتایج در فروشگاه ' + icon('arrow-left', 'icon-sm');
      }
    }

    if (searchBtn && searchModal) {
      searchBtn.addEventListener('click', function () {
        openModal(searchModal);
        if (gInput) { gInput.value = ''; runGlobalSearch(); }
      });
    }
    if (gInput) gInput.addEventListener('input', debounce(runGlobalSearch, 70));
    if (gInput) {
      gInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          var q = gInput.value.trim();
          if (q) window.location.href = homeUrl('?q=' + encodeURIComponent(q) + '#shop');
        }
      });
    }
  }

  /* ---------- شمارش معکوس پیشنهاد ویژه ---------- */
  function initCountdown() {
    var box = $('#countdown'); if (!box) return;
    function deadline() {
      var now = new Date();
      var d = new Date(now);
      var day = d.getDay(); /* 5 = جمعه */
      var diff = (5 - day + 7) % 7;
      d.setDate(d.getDate() + diff);
      d.setHours(23, 59, 59, 999);
      return d;
    }
    function tick() {
      var ms = deadline().getTime() - Date.now();
      if (ms < 0) ms = 0;
      var s = Math.floor(ms / 1000);
      var d = Math.floor(s / 86400); s -= d * 86400;
      var h = Math.floor(s / 3600); s -= h * 3600;
      var m = Math.floor(s / 60); s -= m * 60;
      var set = function (id, val) { var el = $(id); if (el) el.textContent = val; };
      set('#cdDays', faNum(d)); set('#cdHours', pad2(h)); set('#cdMins', pad2(m)); set('#cdSecs', pad2(s));
    }
    tick(); setInterval(tick, 1000);
  }

  /* ---------- فیلتر، جست‌وجوی زنده و مرتب‌سازی فروشگاه ---------- */
  function initShop() {
    var scope = $('#shopScope'); if (!scope) return;
    var grid = $('#productGrid', scope); if (!grid) return;
    var cards = $$('.p-card', grid);
    if (!cards.length) return;

    var emptyBox = $('#shopEmpty');
    var chipsBox = $('#filterChips');
    var filtersPanel = $('#filtersPanel');
    var filtersToggle = $('#filtersToggle');
    var activeCountEl = $('#activeFilterCount');
    var resultCount = $('#resultCount');
    var activeBox = $('#activeFilters');
    var sizeSel = $('#sizeFilter');
    var colorSel = $('#colorFilter');
    var priceMin = $('#priceMin');
    var priceMax = $('#priceMax');
    var rangeFill = $('#rangeFill');
    var priceMinLabel = $('#priceMinLabel');
    var priceMaxLabel = $('#priceMaxLabel');
    var onlySale = $('#onlySale');
    var onlyNew = $('#onlyNew');
    var searchInput = $('#shopSearch');
    var searchClear = $('#searchClear');
    var sortSel = $('#sortSelect');

    var STEP = 10000;
    var prices = cards.map(function (c) { return parseInt(c.dataset.price, 10) || 0; });
    var minAll = Math.floor(Math.min.apply(null, prices) / STEP) * STEP;
    var maxAll = Math.ceil(Math.max.apply(null, prices) / STEP) * STEP;
    if (maxAll === minAll) maxAll = minAll + STEP;

    var state = { cat: 'all', q: '', size: '', color: '', min: minAll, max: maxAll, sale: false, isnew: false, sort: 'default' };

    /* پر کردن گزینه‌های سایز و رنگ از روی کارت‌های همین صفحه */
    function fillSelect(sel, attr, placeholder) {
      if (!sel) return;
      var seen = {};
      cards.forEach(function (c) {
        (c.dataset[attr] || '').split('|').filter(Boolean).forEach(function (v) { seen[v] = true; });
      });
      sel.innerHTML = '<option value="">' + placeholder + '</option>' + Object.keys(seen).map(function (v) {
        return '<option value="' + esc(v) + '">' + esc(v) + '</option>';
      }).join('');
    }
    fillSelect(sizeSel, 'sizes', 'همه سایزها');
    fillSelect(colorSel, 'colors', 'همه رنگ‌ها');

    if (priceMin) { priceMin.min = minAll; priceMin.max = maxAll; priceMin.step = STEP; priceMin.value = minAll; }
    if (priceMax) { priceMax.min = minAll; priceMax.max = maxAll; priceMax.step = STEP; priceMax.value = maxAll; }

    /* چیپ‌های دسته‌بندی */
    if (chipsBox) {
      var chipHtml = '<button type="button" class="chip-btn is-active" data-cat-filter="all" aria-pressed="true">همه محصولات</button>';
      CATEGORIES.forEach(function (c) {
        var cnt = cards.filter(function (card) { return card.dataset.cat === c.id; }).length;
        if (!cnt) return;
        chipHtml += '<button type="button" class="chip-btn" data-cat-filter="' + c.id + '" aria-pressed="false">' + esc(c.title) + '</button>';
      });
      chipsBox.innerHTML = chipHtml;
      chipsBox.addEventListener('click', function (e) {
        var b = e.target.closest('[data-cat-filter]'); if (!b) return;
        state.cat = b.dataset.catFilter;
        syncChips();
        apply(true);
        syncURL();
      });
    }
    function syncChips() {
      if (!chipsBox) return;
      $$('[data-cat-filter]', chipsBox).forEach(function (b) {
        var on = b.dataset.catFilter === state.cat;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function updateRangeUI() {
      var span = maxAll - minAll || 1;
      var a = Math.round(((state.min - minAll) / span) * 100);
      var b = Math.round(((state.max - minAll) / span) * 100);
      if (rangeFill) { rangeFill.style.left = a + '%'; rangeFill.style.width = Math.max(0, b - a) + '%'; }
      if (priceMinLabel) priceMinLabel.textContent = faNum(state.min);
      if (priceMaxLabel) priceMaxLabel.textContent = faNum(state.max);
      if (priceMin) priceMin.value = state.min;
      if (priceMax) priceMax.value = state.max;
    }

    function onRangeInput(which) {
      var lo = parseInt(priceMin.value, 10), hi = parseInt(priceMax.value, 10);
      if (lo > hi - STEP) {
        if (which === 'min') lo = hi - STEP; else hi = lo + STEP;
        if (lo < minAll) { lo = minAll; hi = Math.min(maxAll, lo + STEP); }
        if (hi > maxAll) { hi = maxAll; lo = Math.max(minAll, hi - STEP); }
      }
      priceMin.value = lo; priceMax.value = hi;
      state.min = lo; state.max = hi;
      updateRangeUI();
      apply(false);
    }
    if (priceMin) priceMin.addEventListener('input', function () { onRangeInput('min'); });
    if (priceMax) priceMax.addEventListener('input', function () { onRangeInput('max'); });

    if (sizeSel) sizeSel.addEventListener('change', function () { state.size = sizeSel.value; apply(true); });
    if (colorSel) colorSel.addEventListener('change', function () { state.color = colorSel.value; apply(true); });
    if (onlySale) onlySale.addEventListener('change', function () { state.sale = onlySale.checked; apply(true); });
    if (onlyNew) onlyNew.addEventListener('change', function () { state.isnew = onlyNew.checked; apply(true); });
    if (sortSel) sortSel.addEventListener('change', function () { state.sort = sortSel.value; apply(true); });

    if (searchInput) {
      searchInput.addEventListener('input', debounce(function () {
        state.q = searchInput.value.trim();
        if (searchClear) searchClear.hidden = !searchInput.value;
        apply(true);
        syncURL();
      }, 60));
    }
    if (searchClear) {
      searchClear.addEventListener('click', function () {
        searchInput.value = ''; state.q = ''; searchClear.hidden = true; apply(true); syncURL(); searchInput.focus();
      });
    }

    if (filtersToggle && filtersPanel) {
      filtersToggle.addEventListener('click', function () {
        var open = filtersPanel.classList.toggle('is-open');
        filtersToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    function sortCards(mode) {
      var arr = cards.slice();
      var idx = function (c) { return parseInt(c.dataset.idx, 10) || 0; };
      var num = function (c, k) { return parseFloat(c.dataset[k]) || 0; };
      var cmp;
      if (mode === 'cheap') cmp = function (a, b) { return num(a, 'price') - num(b, 'price') || idx(a) - idx(b); };
      else if (mode === 'expensive') cmp = function (a, b) { return num(b, 'price') - num(a, 'price') || idx(a) - idx(b); };
      else if (mode === 'off') cmp = function (a, b) { return num(b, 'off') - num(a, 'off') || num(b, 'sold') - num(a, 'sold'); };
      else if (mode === 'rating') cmp = function (a, b) { return num(b, 'rating') - num(a, 'rating') || num(b, 'reviews') - num(a, 'reviews'); };
      else if (mode === 'best') cmp = function (a, b) { return num(b, 'sold') - num(a, 'sold') || num(b, 'rating') - num(a, 'rating'); };
      else if (mode === 'new') cmp = function (a, b) { return num(b, 'new') - num(a, 'new') || idx(a) - idx(b); };
      else cmp = function (a, b) { return idx(a) - idx(b); };
      arr.sort(cmp);
      var frag = document.createDocumentFragment();
      arr.forEach(function (c) { frag.appendChild(c); });
      grid.appendChild(frag);
    }

    function activeList() {
      var list = [];
      if (state.cat !== 'all') list.push({ key: 'cat', label: catTitle(state.cat) });
      if (state.q) list.push({ key: 'q', label: 'جست‌وجو: ' + state.q });
      if (state.size) list.push({ key: 'size', label: 'سایز ' + state.size });
      if (state.color) list.push({ key: 'color', label: 'رنگ ' + state.color });
      if (state.min > minAll || state.max < maxAll) list.push({ key: 'price', label: 'قیمت ' + faNum(state.min) + ' تا ' + faNum(state.max) });
      if (state.sale) list.push({ key: 'sale', label: 'فقط تخفیف‌دار' });
      if (state.isnew) list.push({ key: 'isnew', label: 'فقط جدیدها' });
      return list;
    }

    function renderActiveChips() {
      var list = activeList();
      if (activeCountEl) { activeCountEl.textContent = faNum(list.length); activeCountEl.hidden = list.length === 0; }
      if (!activeBox) return;
      activeBox.innerHTML = list.map(function (f) {
        return '<button type="button" class="af-chip" data-clear="' + f.key + '" aria-label="حذف فیلتر ' + esc(f.label) + '">' + esc(f.label) + icon('close') + '</button>';
      }).join('');
    }

    function clearFilter(key) {
      if (key === 'cat') { state.cat = 'all'; syncChips(); }
      else if (key === 'q') { state.q = ''; if (searchInput) searchInput.value = ''; if (searchClear) searchClear.hidden = true; }
      else if (key === 'size') { state.size = ''; if (sizeSel) sizeSel.value = ''; }
      else if (key === 'color') { state.color = ''; if (colorSel) colorSel.value = ''; }
      else if (key === 'price') { state.min = minAll; state.max = maxAll; updateRangeUI(); }
      else if (key === 'sale') { state.sale = false; if (onlySale) onlySale.checked = false; }
      else if (key === 'isnew') { state.isnew = false; if (onlyNew) onlyNew.checked = false; }
      apply(true);
      syncURL();
    }

    function resetAll() {
      state.cat = 'all'; state.q = ''; state.size = ''; state.color = ''; state.min = minAll; state.max = maxAll; state.sale = false; state.isnew = false;
      if (searchInput) searchInput.value = '';
      if (searchClear) searchClear.hidden = true;
      if (sizeSel) sizeSel.value = '';
      if (colorSel) colorSel.value = '';
      if (onlySale) onlySale.checked = false;
      if (onlyNew) onlyNew.checked = false;
      updateRangeUI(); syncChips();
      apply(true);
      syncURL();
    }

    if (activeBox) {
      activeBox.addEventListener('click', function (e) {
        var b = e.target.closest('[data-clear]'); if (!b) return;
        clearFilter(b.dataset.clear);
      });
    }
    var resetBtn = $('#resetFilters'); if (resetBtn) resetBtn.addEventListener('click', resetAll);
    var emptyReset = $('#emptyReset'); if (emptyReset) emptyReset.addEventListener('click', resetAll);

    function syncURL() {
      if (PAGE !== 'home') return;
      try {
        var params = new URLSearchParams(window.location.search);
        if (state.q) params.set('q', state.q); else params.delete('q');
        if (state.cat !== 'all') params.set('cat', state.cat); else params.delete('cat');
        if (state.sale) params.set('sale', '1'); else params.delete('sale');
        var qs = params.toString();
        history.replaceState(null, '', (qs ? '?' + qs : window.location.pathname) + window.location.hash);
      } catch (e) { /* بی‌اهمیت */ }
    }

    function apply(reorder) {
      var tokens = norm(state.q).split(' ').filter(Boolean);
      var shown = 0;
      cards.forEach(function (c) {
        var ok = true;
        if (state.cat !== 'all' && c.dataset.cat !== state.cat) ok = false;
        if (ok && tokens.length) {
          var hay = c.dataset.search || '';
          for (var i = 0; i < tokens.length; i++) if (hay.indexOf(tokens[i]) === -1) { ok = false; break; }
        }
        if (ok && state.size && ('|' + (c.dataset.sizes || '') + '|').indexOf('|' + state.size + '|') === -1) ok = false;
        if (ok && state.color && ('|' + (c.dataset.colors || '') + '|').indexOf('|' + state.color + '|') === -1) ok = false;
        if (ok) {
          var price = parseInt(c.dataset.price, 10) || 0;
          if (price < state.min || price > state.max) ok = false;
        }
        if (ok && state.sale && c.dataset.sale !== '1') ok = false;
        if (ok && state.isnew && c.dataset.new !== '1') ok = false;
        c.hidden = !ok;
        if (ok) shown++;
      });
      if (reorder) sortCards(state.sort);
      grid.hidden = shown === 0;
      if (emptyBox) emptyBox.hidden = shown !== 0;
      if (resultCount) resultCount.textContent = 'نمایش ' + faNum(shown) + ' از ' + faNum(cards.length) + ' محصول';
      renderActiveChips();
    }

    /* اعمال فیلترهای اولیه از آدرس صفحه */
    try {
      if (PAGE === 'home') {
        var params = new URLSearchParams(window.location.search);
        var q = params.get('q'); var cat = params.get('cat'); var sale = params.get('sale');
        if (q) { state.q = q; if (searchInput) searchInput.value = q; if (searchClear) searchClear.hidden = false; }
        if (cat && getCategory(cat) && cards.some(function (c) { return c.dataset.cat === cat; })) { state.cat = cat; syncChips(); }
        if (sale === '1') { state.sale = true; if (onlySale) onlySale.checked = true; }
      }
    } catch (e) { /* بی‌اهمیت */ }

    updateRangeUI();
    apply(true);

    /* دکمه «دیدن همه تخفیف‌ها» در بخش پیشنهاد ویژه */
    var saleSeeAll = $('#saleSeeAll');
    if (saleSeeAll) {
      saleSeeAll.addEventListener('click', function () {
        state.sale = true; state.cat = 'all'; syncChips();
        if (onlySale) onlySale.checked = true;
        apply(true);
        syncURL();
        var shop = $('#shop'); if (shop) shop.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  /* ---------- ست‌چین پاتریک ---------- */
  function initOutfit() {
    var board = $('#outfitBoard'); if (!board) return;
    var tabs = $('#outfitTabs');
    var list = $('#outfitList');
    var summary = $('#outfitSummary');
    var gender = 'women';
    var selected = ['p01', 'p30', 'p34', 'p36'].filter(function (id) { return !!getProduct(id); });
    var MAX = 4;

    function byGender(g) {
      return PRODUCTS.filter(function (p) { return catGender(p.cat) === g; });
    }

    function renderTabs() {
      if (!tabs) return;
      tabs.innerHTML = Object.keys(GENDERS).map(function (g) {
        return '<button type="button" class="pill-tab' + (g === gender ? ' is-active' : '') + '" data-outfit-gender="' + g + '" aria-pressed="' + (g === gender ? 'true' : 'false') + '">' + GENDERS[g] + '</button>';
      }).join('');
    }

    function renderList() {
      if (!list) return;
      list.innerHTML = byGender(gender).map(function (p) {
        var on = selected.indexOf(p.id) !== -1;
        return '<button type="button" class="outfit-item' + (on ? ' is-selected' : '') + '" data-outfit-add="' + p.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
          '<span class="oi-img"><img src="' + imgUrl(p) + '" width="56" height="70" loading="lazy" alt="' + esc(p.name) + '"></span>' +
          '<span class="oi-info"><strong>' + esc(p.name) + '</strong><small>' + esc(catTitle(p.cat)) + '</small><span class="oi-price">' + toman(p.price) + '</span></span>' +
          '<span class="oi-state">' + icon(on ? 'check' : 'plus', 'icon-sm') + '</span>' +
          '</button>';
      }).join('');
    }

    function renderBoard() {
      var html = '';
      selected.forEach(function (id) {
        var p = getProduct(id); if (!p) return;
        html += '<div class="outfit-tile is-filled">' +
          '<img src="' + imgUrl(p) + '" width="360" height="420" loading="lazy" alt="' + esc(p.name) + '">' +
          '<button type="button" class="ot-remove" data-outfit-remove="' + p.id + '" aria-label="حذف ' + esc(p.name) + ' از ست">' + icon('close', 'icon-sm') + '</button>' +
          '<div class="ot-info"><strong>' + esc(p.name) + '</strong><span>' + toman(p.price) + '</span></div>' +
          '</div>';
      });
      for (var i = selected.length; i < MAX; i++) {
        html += '<button type="button" class="outfit-tile is-empty" data-outfit-jump>' + icon('plus') + '<small>یک قطعه انتخاب کن</small></button>';
      }
      board.innerHTML = html;

      var total = 0, oldTotal = 0, save = 0;
      selected.forEach(function (id) {
        var p = getProduct(id); if (!p) return;
        total += p.price;
        if (p.oldPrice && p.oldPrice > p.price) { oldTotal += p.oldPrice; save += p.oldPrice - p.price; }
      });
      if (!summary) return;
      var rows = '<div class="os-rows">' +
        '<div class="os-row"><span>تعداد قطعه‌ها</span><b>' + faNum(selected.length) + ' قطعه</b></div>';
      if (save > 0) {
        rows += '<div class="os-row"><span>قیمت قبل از تخفیف</span><b>' + toman(total + save) + '</b></div>' +
          '<div class="os-row os-save"><span>سود تو از این ست</span><b>' + toman(save) + '</b></div>';
      }
      rows += '<div class="os-row os-total"><span>جمع ست</span><b>' + toman(total) + '</b></div></div>';
      summary.innerHTML = rows +
        '<div class="os-actions">' +
          '<button type="button" class="btn btn-gold" id="outfitAdd"' + (selected.length ? '' : ' disabled') + '>' + icon('bag', 'icon-sm') + ' افزودن ست به سبد</button>' +
          '<button type="button" class="btn btn-ghost" id="outfitClear"' + (selected.length ? '' : ' disabled') + '>پاک کردن ست</button>' +
        '</div>' +
        '<p class="drawer-note">سایز و رنگ پیش‌فرض هر قطعه انتخاب می‌شود؛ برای تغییر، وارد صفحه محصول شو.</p>';
    }

    function refresh() { renderTabs(); renderList(); renderBoard(); }

    if (tabs) {
      tabs.addEventListener('click', function (e) {
        var b = e.target.closest('[data-outfit-gender]'); if (!b) return;
        gender = b.dataset.outfitGender;
        renderTabs(); renderList();
      });
    }
    if (list) {
      list.addEventListener('click', function (e) {
        var b = e.target.closest('[data-outfit-add]'); if (!b) return;
        var id = b.dataset.outfitAdd; var p = getProduct(id); if (!p) return;
        var pos = selected.indexOf(id);
        if (pos !== -1) {
          selected.splice(pos, 1);
        } else {
          var sameCat = -1;
          for (var i = 0; i < selected.length; i++) {
            var sp = getProduct(selected[i]);
            if (sp && sp.cat === p.cat) { sameCat = i; break; }
          }
          if (sameCat !== -1) selected.splice(sameCat, 1, id);
          else if (selected.length >= MAX) { toast('حداکثر ۴ قطعه در یک ست جا می‌شود؛ اول یکی را حذف کن.', 'warn'); return; }
          else selected.push(id);
        }
        renderList(); renderBoard();
      });
    }
    board.addEventListener('click', function (e) {
      var rm = e.target.closest('[data-outfit-remove]');
      if (rm) {
        selected = selected.filter(function (id) { return id !== rm.dataset.outfitRemove; });
        renderList(); renderBoard();
        return;
      }
      if (e.target.closest('[data-outfit-jump]') && list) {
        list.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    if (summary) {
      summary.addEventListener('click', function (e) {
        if (e.target.closest('#outfitClear')) {
          selected = [];
          renderList(); renderBoard();
          toast('ست پاک شد؛ از فهرست کنار، قطعه‌های جدید را انتخاب کن.', 'info');
          return;
        }
        if (e.target.closest('#outfitAdd')) {
          if (!selected.length) return;
          selected.forEach(function (id) { defaultAdd(id, true); });
          var first = getProduct(selected[0]);
          toast('ست ' + faNum(selected.length) + ' قطعه‌ای به سبد اضافه شد.', 'success');
          renderCart();
          openDrawer($('#cartDrawer'));
        }
      });
    }

    refresh();
  }

  /* ---------- دستیار خرید محلی ---------- */
  function initAssistant() {
    var card = $('#assistantCard'); if (!card) return;
    var stepBox = $('#assistantStep');
    var progress = $('#assistantProgress');

    var WHO = [
      { v: 'women', label: 'برای خانم‌ها', desc: 'لباس زیر و پوشاک زنانه', ic: 'flower' },
      { v: 'men', label: 'برای آقایان', desc: 'لباس زیر و پوشاک مردانه', ic: 'shield' },
      { v: 'kids', label: 'برای کوچولوها', desc: 'لباس زیر بچه‌گانه', ic: 'gift' }
    ];
    var BUDGET = [
      { v: 'b1', label: 'تا ۵۰۰ هزار تومان', desc: 'یک انتخاب اقتصادی', min: 0, max: 500000 },
      { v: 'b2', label: '۵۰۰ هزار تا ۱ میلیون', desc: 'انتخاب‌های روزمره', min: 500000, max: 1000000 },
      { v: 'b3', label: '۱ تا ۲ میلیون', desc: 'محبوب‌ترین بازه', min: 1000000, max: 2000000 },
      { v: 'b4', label: '۲ تا ۴ میلیون', desc: 'لباس‌های فصلی و گرم', min: 2000000, max: 4000000 },
      { v: 'b5', label: 'بالای ۴ میلیون', desc: 'پالتو و انتخاب‌های ویژه', min: 4000000, max: 1e12 }
    ];
    var NEED = [
      { v: 'lingerie', label: 'لباس زیر روزمره', desc: 'راحت و سبک برای هر روز', ic: 'flower' },
      { v: 'special', label: 'مهمانی و لحظه‌های خاص', desc: 'گیپور، دانتل، ساتن و مخمل', ic: 'sparkle' },
      { v: 'cozy', label: 'خانه و خواب', desc: 'نخی، کتان و راحت', ic: 'bag' },
      { v: 'season', label: 'لباس بیرون و فصلی', desc: 'بهاره تا زمستانه', ic: 'ruler' },
      { v: 'warm', label: 'گرم برای سرما', desc: 'پالتو، بافت، هودی و بارانی', ic: 'shield' }
    ];
    var SPECIAL_KW = ['گیپور', 'دانتل', 'ساتن', 'مخمل', 'مروارید', 'پیکوتی', 'خاص'];
    var COZY_KW = ['راحت', 'خواب', 'نخی', 'کتان', 'کراپ', 'شلوارک', 'خانه', 'سفر'];
    var WARM_KW = ['پالتو', 'بافت', 'یقه اسکی', 'هودی', 'سویشرت', 'بارانی', 'کاپشن', 'مخمل', 'زمستان', 'پاییز'];

    var answers = { who: null, budget: null, need: null };
    var step = 0;
    var lastPicks = [];

    function progressHTML(active) {
      var html = '';
      for (var i = 0; i < 3; i++) html += '<span class="' + (i < active ? 'is-done' : '') + '"></span>';
      return html;
    }

    function renderQuestion() {
      var key = step === 0 ? 'who' : (step === 1 ? 'budget' : 'need');
      var meta = step === 0
        ? { q: 'برای چه کسی خرید می‌کنی؟', sub: 'لباس‌ها را از میان همان گروه انتخاب می‌کنیم.', opts: WHO }
        : step === 1
          ? { q: 'چه بودجه‌ای در نظر داری؟', sub: 'قیمت‌ها به تومان و برای هر قطعه است.', opts: BUDGET }
          : { q: 'دنبال چه چیزی هستی؟', sub: 'سلیقه‌ات را بگو تا دقیق‌تر پیشنهاد بدهیم.', opts: NEED };
      if (progress) progress.innerHTML = progressHTML(step);
      stepBox.innerHTML = '<h3 class="asst-q">' + meta.q + '</h3><p class="asst-sub">' + meta.sub + '</p>' +
        '<div class="asst-options">' + meta.opts.map(function (o) {
          return '<button type="button" class="asst-opt" data-asst-key="' + key + '" data-asst-val="' + o.v + '">' +
            (o.ic ? icon(o.ic, 'asst-ic') : '') +
            '<strong>' + esc(o.label) + '</strong><small>' + esc(o.desc || '') + '</small></button>';
        }).join('') + '</div>';
    }

    function pickByAnswer(labelList, v) {
      for (var i = 0; i < labelList.length; i++) if (labelList[i].v === v) return labelList[i];
      return labelList[0];
    }

    function scoreProduct(p, who, budget, need) {
      var score = 0;
      var isIn = p.price >= budget.min && p.price <= budget.max;
      if (isIn) score += 100;
      else {
        var edge = p.price < budget.min ? budget.min : budget.max;
        var diff = Math.abs(p.price - edge);
        var span = Math.max(1, (budget.max - budget.min));
        score -= Math.min(70, 22 + (diff / span) * 45);
      }
      var hay = norm(p.name + ' ' + p.desc + ' ' + catTitle(p.cat) + ' ' + (p.material || ''));
      var hasAny = function (kws) { return kws.some(function (k) { return hay.indexOf(norm(k)) !== -1; }); };
      var cat = getCategory(p.cat) || {};
      if (need === 'lingerie') score += cat.group === 'lingerie' ? 48 : -20;
      else if (need === 'season') score += cat.group === 'season' ? 48 : -20;
      else if (need === 'special') { score += hasAny(SPECIAL_KW) ? 44 : 0; if (cat.group === 'lingerie') score += 8; if (/پالتو|کاپشن|شلوارک|شلوار پارچه|شلوار جین/.test(hay)) score -= 12; }
      else if (need === 'cozy') { score += hasAny(COZY_KW) ? 44 : 0; if (/پالتو|بارانی|کاپشن|بافت|هودی|مانتو/.test(hay)) score -= 16; }
      else if (need === 'warm') { score += hasAny(WARM_KW) ? 44 : 0; if (cat.season === 'winter' || cat.season === 'autumn') score += 10; if (cat.group === 'lingerie') score -= 10; }
      score += (p.rating || 0) * 4;
      score += p.isNew ? 4 : 0;
      score += p.oldPrice ? 3 : 0;
      score += Math.min(6, (p.sold || 0) / 60);
      return score;
    }

    function renderResults() {
      var who = answers.who || 'women';
      var budget = pickByAnswer(BUDGET, answers.budget);
      var needObj = pickByAnswer(NEED, answers.need);
      var need = needObj.v;
      var pool = PRODUCTS.filter(function (p) { return catGender(p.cat) === who; });
      var ranked = pool.map(function (p) {
        return { p: p, score: scoreProduct(p, who, budget, need) };
      }).sort(function (a, b) { return b.score - a.score; });
      lastPicks = ranked.slice(0, 3).map(function (x) { return x.p; });
      var whoLabel = pickByAnswer(WHO, who).label;
      if (progress) progress.innerHTML = progressHTML(3);

      var picksHtml = lastPicks.map(function (p) {
        var why = esc(needObj.label) + ' • ' + esc(budget.label.replace(' تومان', '')) + ' • ' + esc(catTitle(p.cat));
        return '<div class="pick-card">' +
          '<a class="pc-img" href="' + productUrl(p) + '"><img src="' + imgUrl(p) + '" width="64" height="80" loading="lazy" alt="' + esc(p.name) + '"></a>' +
          '<div class="pc-info"><strong><a href="' + productUrl(p) + '">' + esc(p.name) + '</a></strong>' +
          '<span class="pc-why">' + why + '</span>' +
          '<span class="pc-price">' + faNum(p.price) + ' تومان' + (p.oldPrice ? ' <del>' + faNum(p.oldPrice) + '</del>' : '') + '</span></div>' +
          '<div class="pc-actions">' +
            '<a class="pc-btn" href="' + productUrl(p) + '" aria-label="مشاهده ' + esc(p.name) + '">' + icon('eye', 'icon-sm') + '</a>' +
            '<button type="button" class="pc-btn" data-add="' + p.id + '" aria-label="افزودن ' + esc(p.name) + ' به سبد">' + icon('bag', 'icon-sm') + '</button>' +
          '</div></div>';
      }).join('');

      stepBox.innerHTML =
        '<div class="asst-result-head"><div><h3>پیشنهاد پاتریک برای تو</h3>' +
        '<p>' + whoLabel + ' • ' + esc(needObj.label) + ' • بودجه ' + esc(budget.label) + '</p></div>' +
        '<button type="button" class="link-btn" id="assistantRestart">' + icon('return', 'icon-sm') + ' شروع دوباره</button></div>' +
        '<div class="asst-picks">' + picksHtml + '</div>' +
        '<div class="asst-actions"><a class="btn btn-ghost btn-sm" href="' + homeUrl('#shop') + '">دیدن همه محصولات ' + icon('arrow-left', 'icon-sm') + '</a>' +
        '<a class="btn btn-gold btn-sm" href="https://wa.me/' + BRAND.whatsapp + '?text=' + encodeURIComponent('سلام، از دستیار خرید پاتریک راهنمایی گرفتم؛ برای ' + whoLabel + ' و ' + needObj.label + ' پیشنهاد می‌خواهم.') + '" target="_blank" rel="noopener">' + icon('whatsapp', 'icon-sm') + ' مشاوره در واتساپ</a></div>';
    }

    card.addEventListener('click', function (e) {
      var opt = e.target.closest('[data-asst-key]');
      if (opt) {
        answers[opt.dataset.asstKey] = opt.dataset.asstVal;
        step++;
        if (step >= 3) renderResults(); else renderQuestion();
        return;
      }
      if (e.target.closest('#assistantRestart')) {
        answers = { who: null, budget: null, need: null };
        step = 0;
        renderQuestion();
      }
    });

    renderQuestion();
  }

  /* ---------- صفحه محصول ---------- */
  function initProduct() {
    var root = $('#product'); if (!root) return;
    var pid = document.body.getAttribute('data-product') || root.getAttribute('data-product');
    var p = getProduct(pid); if (!p) return;

    /* گالری */
    var mainImg = $('#galMain');
    var stage = $('.gal-stage');
    var counter = $('#galCounter');
    var thumbs = $$('.gal-thumb');
    var current = 0, views = 3;
    function setView(i) {
      current = ((i % views) + views) % views;
      if (mainImg) { mainImg.className = 'gal-view view-' + current; }
      thumbs.forEach(function (t) { t.classList.toggle('is-active', parseInt(t.dataset.view, 10) === current); });
      if (counter) counter.textContent = faNum(current + 1) + ' / ' + faNum(views);
      $$('.pdp-main .p-badges').forEach(function (b) { b.style.opacity = current === 0 ? '1' : '0'; });
    }
    thumbs.forEach(function (t) {
      t.addEventListener('click', function () { setView(parseInt(t.dataset.view, 10)); });
    });
    $$('[data-gal]').forEach(function (b) {
      b.addEventListener('click', function () { setView(current + parseInt(b.dataset.gal, 10)); });
    });
    if (stage) {
      var tx = 0, ty = 0;
      stage.addEventListener('touchstart', function (e) { var t = e.touches[0]; tx = t.clientX; ty = t.clientY; }, { passive: true });
      stage.addEventListener('touchend', function (e) {
        var t = e.changedTouches[0];
        var dx = t.clientX - tx, dy = t.clientY - ty;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) setView(current + (dx > 0 ? 1 : -1));
      }, { passive: true });
    }
    setView(0);

    /* انتخاب رنگ و سایز */
    var chosen = { size: '', color: '', qty: 1 };
    var colorChosen = $('#colorChosen');
    var sizeChosen = $('#sizeChosen');
    var note = $('#pdpNote');

    $$('#colorOptions .swatch').forEach(function (b) {
      b.addEventListener('click', function () {
        chosen.color = b.dataset.color;
        $$('#colorOptions .swatch').forEach(function (x) {
          var on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        if (colorChosen) colorChosen.textContent = chosen.color;
        if (note) { note.textContent = ''; note.classList.remove('is-warn'); }
      });
    });
    $$('#sizeOptions .chip').forEach(function (b) {
      b.addEventListener('click', function () {
        chosen.size = b.dataset.size;
        $$('#sizeOptions .chip').forEach(function (x) {
          var on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        if (sizeChosen) sizeChosen.textContent = chosen.size;
        if (note) { note.textContent = ''; note.classList.remove('is-warn'); }
      });
    });

    /* تعداد */
    var qtyInput = $('#pdpQty');
    function setQty(v) {
      v = Math.max(1, Math.min(10, parseInt(toLatinDigits(v), 10) || 1));
      chosen.qty = v;
      if (qtyInput) qtyInput.value = faNum(v);
    }
    $$('[data-qty]').forEach(function (b) {
      b.addEventListener('click', function () { setQty(chosen.qty + parseInt(b.dataset.qty, 10)); });
    });
    if (qtyInput) {
      qtyInput.addEventListener('change', function () { setQty(qtyInput.value); });
      qtyInput.addEventListener('focus', function () { qtyInput.select(); });
    }

    /* افزودن به سبد */
    var addBtn = $('#pdpAdd');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        if (!chosen.size) {
          if (note) { note.textContent = 'اول سایز را انتخاب کن.'; note.classList.add('is-warn'); }
          var so = $('#sizeOptions'); if (so) { so.classList.remove('shake'); void so.offsetWidth; so.classList.add('shake'); }
          toast('برای افزودن به سبد، اول سایز را انتخاب کن.', 'warn');
          return;
        }
        if (!chosen.color) {
          if (note) { note.textContent = 'اول رنگ را انتخاب کن.'; note.classList.add('is-warn'); }
          var co = $('#colorOptions'); if (co) { co.classList.remove('shake'); void co.offsetWidth; co.classList.add('shake'); }
          toast('برای افزودن به سبد، اول رنگ را انتخاب کن.', 'warn');
          return;
        }
        addToCart(p.id, chosen.size, chosen.color, chosen.qty, true);
        if (note) { note.textContent = 'به سبد اضافه شد: سایز ' + chosen.size + '، رنگ ' + chosen.color + '، ' + faNum(chosen.qty) + ' عدد.'; note.classList.remove('is-warn'); }
        toast('«' + p.name + '» به سبد اضافه شد.', 'success');
        renderCart();
        openDrawer($('#cartDrawer'));
      });
    }

    /* کلیک روی کارت‌های مرتبط/مشابه: افزودن سریع با [data-add] توسط شنونده سراسری انجام می‌شود */
  }

  /* ---------- رویدادهای سراسری ---------- */
  document.addEventListener('click', function (e) {
    var add = e.target.closest('[data-add]');
    if (add) {
      e.preventDefault();
      defaultAdd(add.dataset.add);
      return;
    }
    var wish = e.target.closest('[data-wish]');
    if (wish) {
      e.preventDefault();
      toggleWish(wish.dataset.wish);
      return;
    }
    var guide = e.target.closest('[data-action="size-guide"]');
    if (guide) {
      e.preventDefault();
      openSizeGuide(guide.dataset.guide || 'w-lingerie');
      return;
    }
    var gTab = e.target.closest('[data-guide-tab]');
    if (gTab) {
      openSizeGuide(gTab.dataset.guideTab);
      return;
    }
    var cq = e.target.closest('[data-cart-qty]');
    if (cq) {
      var item = cq.closest('.cart-item'); if (item) changeQty(item.dataset.key, parseInt(cq.dataset.cartQty, 10));
      return;
    }
    var crm = e.target.closest('[data-cart-remove]');
    if (crm) {
      var item2 = crm.closest('.cart-item'); if (item2) { removeFromCart(item2.dataset.key); toast('از سبد حذف شد.', 'info'); }
      return;
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.matches && e.target.matches('[data-cart-input]')) {
      var item = e.target.closest('.cart-item'); if (!item) return;
      var cur = 0;
      for (var i = 0; i < cart.length; i++) if (itemKey(cart[i]) === item.dataset.key) { cur = cart[i].qty; break; }
      var v = Math.max(1, Math.min(20, parseInt(toLatinDigits(e.target.value), 10) || 1));
      changeQty(item.dataset.key, v - cur);
    }
  });

  /* ---------- reveal ---------- */
  function initReveal() {
    var els = $$('.reveal'); if (!els.length) return;
    if (!('IntersectionObserver' in window)) { els.forEach(function (el) { el.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------- راه‌اندازی ---------- */
  function init() {
    initHeader();
    initCountdown();
    initShop();
    initOutfit();
    initAssistant();
    initProduct();
    renderCart();
    renderWish();
    wishlist.forEach(syncWishButtons);
    updateBadges();
    initReveal();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  function reloadCart() {
    cart = readStore(CART_KEY, []);
    if (!Array.isArray(cart)) cart = [];
    cart = cart.filter(function (it) { return it && getProduct(it.id) && it.qty > 0; });
    renderCart();
    updateBadges();
  }

  window.PATRICK_APP = { addToCart: addToCart, toast: toast, renderCart: renderCart, updateBadges: updateBadges, reloadCart: reloadCart };
})();
