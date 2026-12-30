/* پاتریک | ثبت سفارش بدون بک‌اند: ذخیره در مرورگر + ارسال خلاصه در واتساپ */
(function () {
  'use strict';

  var DATA = window.PATRICK;
  if (!DATA) return;
  var BRAND = DATA.brand;
  var PRODUCTS = DATA.products || [];
  var CART_KEY = 'patrick_cart_v1';
  var ORDERS_KEY = 'patrick_orders_v1';
  var COURIER_COST = 95000;
  var FREE_FROM = BRAND.freeShippingFrom;
  var SHIPPING_COST = BRAND.shippingCost;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function faNum(n) { return Number(n).toLocaleString('fa-IR'); }
  function toman(n) { return faNum(n) + ' تومان'; }
  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; });
  }
  function toLatinDigits(s) {
    return String(s).replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); }).replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
  }
  function onlyDigits(s) { return toLatinDigits(s).replace(/\D/g, ''); }
  function getProduct(id) { for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i]; return null; }

  var form = $('#checkoutForm');
  if (!form) return; /* این اسکریپت فقط در صفحه ثبت سفارش اجرا می‌شود */
  if (window.PATRICK_APP && window.PATRICK_APP.toast) {
    var toast = window.PATRICK_APP.toast;
  } else {
    var toast = function () {};
  }

  var grid = $('#checkoutGrid');
  var emptyBox = $('#checkoutEmpty');
  var successBox = $('#orderSuccess');

  function readCart() {
    var c = [];
    try { c = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (e) { c = []; }
    if (!Array.isArray(c)) c = [];
    return c.filter(function (it) { return it && getProduct(it.id) && it.qty > 0; });
  }
  var cart = readCart();
  var coupon = 0;
  var ordered = false;

  function shippingMethod() {
    var checked = $('input[name="shipping"]:checked');
    return checked ? checked.value : 'post';
  }
  function postCost(subtotal) { return subtotal >= FREE_FROM ? 0 : SHIPPING_COST; }
  function totals() {
    var count = 0, subtotal = 0;
    cart.forEach(function (it) { var p = getProduct(it.id); if (!p) return; count += it.qty; subtotal += p.price * it.qty; });
    var basePost = postCost(subtotal);
    var ship = shippingMethod() === 'courier' ? COURIER_COST : basePost;
    var discount = coupon ? Math.round(subtotal * coupon / 100) : 0;
    return { count: count, subtotal: subtotal, basePost: basePost, ship: ship, discount: discount, total: Math.max(0, subtotal - discount) + ship };
  }

  function renderSummary() {
    if (ordered) return;
    if (!cart.length) {
      if (grid) grid.hidden = true;
      if (emptyBox) emptyBox.hidden = false;
      if (successBox) successBox.hidden = true;
      return;
    }
    if (grid) grid.hidden = false;
    if (emptyBox) emptyBox.hidden = true;

    var t = totals();
    var itemsBox = $('#summaryItems');
    var totalsBox = $('#summaryTotals');
    var postLabel = $('#postCostLabel');
    if (postLabel) postLabel.textContent = t.basePost === 0 ? 'رایگان' : toman(t.basePost);

    if (itemsBox) {
      itemsBox.innerHTML = cart.map(function (it) {
        var p = getProduct(it.id); if (!p) return '';
        return '<div class="summary-item">' +
          '<div class="li-img"><img src="' + p.img + '" width="46" height="58" loading="lazy" alt="' + esc(p.name) + '"></div>' +
          '<div class="li-info">' +
            '<div class="li-name">' + esc(p.name) + '</div>' +
            '<div class="li-meta">سایز ' + esc(it.size) + ' • ' + esc(it.color) + ' • ' + faNum(it.qty) + ' عدد</div>' +
          '</div>' +
          '<span class="li-price">' + faNum(p.price * it.qty) + ' <small>تومان</small></span>' +
          '</div>';
      }).join('');
    }

    if (totalsBox) {
      var html = '';
      html += '<div class="sum-row"><span>جمع کالاها (' + faNum(t.count) + ' عدد)</span><b>' + toman(t.subtotal) + '</b></div>';
      if (t.discount > 0) {
        html += '<div class="sum-row" style="color:var(--green)"><span>تخفیف کد ' + esc(BRAND.discountCode) + ' (' + faNum(coupon) + '٪)</span><b style="color:var(--green)">− ' + toman(t.discount) + '</b></div>';
      }
      html += '<div class="sum-row"><span>هزینه ارسال</span><b>' + (t.ship === 0 ? 'رایگان' : toman(t.ship)) + '</b></div>';
      if (t.ship > 0 && shippingMethod() === 'post') {
        html += '<div class="sum-row"><span>ارسال رایگان از</span><b>' + toman(FREE_FROM) + '</b></div>';
      }
      html += '<div class="sum-row total"><span>مبلغ قابل پرداخت</span><b>' + toman(t.total) + '</b></div>';
      totalsBox.innerHTML = html;
    }
  }

  /* ---------- کد تخفیف ---------- */
  var applyBtn = $('#applyCoupon');
  var couponInput = $('#couponCode');
  var couponMsg = $('#couponMsg');
  function applyCoupon() {
    if (!couponInput || !couponMsg) return;
    var code = couponInput.value.trim().toUpperCase();
    if (!code) {
      couponMsg.className = 'coupon-msg err';
      couponMsg.textContent = 'کد تخفیف را وارد کن.';
      return;
    }
    if (code === BRAND.discountCode) {
      coupon = BRAND.discountPercent;
      couponMsg.className = 'coupon-msg ok';
      couponMsg.textContent = 'کد تخفیف اعمال شد: ' + faNum(coupon) + '٪ تخفیف روی جمع کالاها.';
      couponInput.disabled = true;
      if (applyBtn) { applyBtn.textContent = 'حذف کد'; applyBtn.dataset.applied = '1'; }
      renderSummary();
      toast('کد تخفیف ' + BRAND.discountCode + ' اعمال شد؛ ' + faNum(coupon) + '٪ تخفیف گرفتی.', 'success');
    } else {
      coupon = 0;
      couponMsg.className = 'coupon-msg err';
      couponMsg.textContent = 'این کد تخفیف معتبر نیست یا منقضی شده است.';
      renderSummary();
    }
  }
  if (applyBtn) {
    applyBtn.addEventListener('click', function () {
      if (applyBtn.dataset.applied === '1') {
        coupon = 0;
        if (couponInput) { couponInput.disabled = false; couponInput.value = ''; }
        applyBtn.textContent = 'اعمال کد'; applyBtn.dataset.applied = '';
        if (couponMsg) { couponMsg.className = 'coupon-msg'; couponMsg.textContent = ''; }
        renderSummary();
        toast('کد تخفیف حذف شد.', 'info');
        return;
      }
      applyCoupon();
    });
  }

  /* ---------- اعتبارسنجی فرم ---------- */
  var rules = {
    firstName: function (v) { return v.trim().length >= 2 ? '' : 'نام را کامل وارد کن (حداقل ۲ حرف).'; },
    lastName: function (v) { return v.trim().length >= 2 ? '' : 'نام خانوادگی را کامل وارد کن (حداقل ۲ حرف).'; },
    mobile: function (v) { return /^09\d{9}$/.test(onlyDigits(v)) ? '' : 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.'; },
    province: function (v) { return v ? '' : 'استان را انتخاب کن.'; },
    city: function (v) { return v.trim().length >= 2 ? '' : 'نام شهر را وارد کن.'; },
    address: function (v) { return v.trim().length >= 10 ? '' : 'نشانی کامل‌تری بنویس (خیابان، کوچه، پلاک و واحد).'; },
    postalCode: function (v) { return (!v.trim() || /^\d{10}$/.test(onlyDigits(v))) ? '' : 'کد پستی باید ۱۰ رقم باشد.'; }
  };
  function setError(name, message) {
    var input = $('#' + name);
    if (!input) return;
    var field = input.closest('.field');
    var err = $('#err-' + name);
    if (field) field.classList.toggle('has-error', !!message);
    if (err) err.textContent = message || '';
    if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  }
  function validateField(name) {
    var input = $('#' + name); if (!input || !rules[name]) return '';
    var msg = rules[name](input.value);
    setError(name, msg);
    return msg;
  }
  Object.keys(rules).forEach(function (name) {
    var input = $('#' + name); if (!input) return;
    input.addEventListener('blur', function () { validateField(name); });
    input.addEventListener('input', function () {
      if (name === 'mobile' || name === 'postalCode') {
        var digits = onlyDigits(input.value);
        if (input.value !== digits) input.value = digits;
      }
      var field = input.closest('.field');
      if (field && field.classList.contains('has-error')) validateField(name);
    });
  });

  /* ---------- ساخت سفارش، ذخیره و واتساپ ---------- */
  function makeOrderCode() {
    var s = '';
    for (var i = 0; i < 6; i++) s += Math.floor(Math.random() * 10);
    return 'PT-' + s;
  }
  function persianDate() {
    try { return new Date().toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }); }
    catch (e) { return 'امروز'; }
  }
  function buildOrder() {
    var t = totals();
    var shipMethod = shippingMethod();
    var customer = {
      firstName: $('#firstName').value.trim(),
      lastName: $('#lastName').value.trim(),
      mobile: onlyDigits($('#mobile').value),
      province: $('#province').value,
      city: $('#city').value.trim(),
      address: $('#address').value.trim(),
      postalCode: onlyDigits($('#postalCode') ? $('#postalCode').value : ''),
      note: $('#note') ? $('#note').value.trim() : ''
    };
    var items = cart.map(function (it) {
      var p = getProduct(it.id);
      return {
        id: it.id, name: p.name, slug: p.slug,
        size: it.size, color: it.color, qty: it.qty,
        price: p.price, lineTotal: p.price * it.qty
      };
    });
    return {
      code: makeOrderCode(),
      createdAt: new Date().toISOString(),
      dateLabel: persianDate(),
      customer: customer,
      shipping: shipMethod,
      shippingLabel: shipMethod === 'courier' ? 'پیک ویژه تهران (تحویل همان روز)' : 'پست پیشتاز (۲ تا ۴ روز کاری)',
      coupon: coupon ? BRAND.discountCode : '',
      totals: t,
      items: items
    };
  }
  function buildWhatsAppText(order) {
    var L = [];
    L.push('سلام پاتریک؛ سفارش جدید ثبت کردم:');
    L.push('کد سفارش: ' + order.code);
    L.push('تاریخ: ' + order.dateLabel);
    L.push('');
    L.push('— اقلام سفارش —');
    order.items.forEach(function (it, i) {
      L.push((i + 1) + '. ' + it.name + ' | سایز ' + it.size + ' | رنگ ' + it.color + ' | ' + it.qty + ' عدد | ' + it.lineTotal.toLocaleString('en-US') + ' تومان');
    });
    L.push('');
    L.push('جمع کالاها: ' + order.totals.subtotal.toLocaleString('en-US') + ' تومان');
    if (order.totals.discount > 0) L.push('تخفیف ' + order.coupon + ': ' + order.totals.discount.toLocaleString('en-US') + ' تومان');
    L.push('هزینه ارسال: ' + (order.totals.ship === 0 ? 'رایگان' : order.totals.ship.toLocaleString('en-US') + ' تومان'));
    L.push('مبلغ قابل پرداخت: ' + order.totals.total.toLocaleString('en-US') + ' تومان');
    L.push('');
    L.push('— اطلاعات گیرنده —');
    L.push('نام: ' + order.customer.firstName + ' ' + order.customer.lastName);
    L.push('موبایل: ' + order.customer.mobile);
    L.push('استان/شهر: ' + order.customer.province + ' / ' + order.customer.city);
    L.push('نشانی: ' + order.customer.address);
    if (order.customer.postalCode) L.push('کد پستی: ' + order.customer.postalCode);
    L.push('روش ارسال: ' + order.shippingLabel);
    if (order.customer.note) L.push('یادداشت: ' + order.customer.note);
    L.push('');
    L.push('پرداخت: هماهنگی پس از تأیید سفارش');
    return L.join('\n');
  }
  function saveOrder(order) {
    var list = [];
    try { list = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]'); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    list.push(order);
    if (list.length > 20) list = list.slice(-20);
    try { localStorage.setItem(ORDERS_KEY, JSON.stringify(list)); } catch (e) { /* بی‌اهمیت */ }
  }

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!cart.length) { toast('سبد خرید شما خالی است.', 'warn'); return; }

      var firstInvalid = null;
      Object.keys(rules).forEach(function (name) {
        var msg = validateField(name);
        if (msg && !firstInvalid) firstInvalid = $('#' + name);
      });
      if (firstInvalid) {
        toast('لطفاً خطاهای فرم را برطرف کن.', 'warn');
        firstInvalid.focus();
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      var order = buildOrder();
      saveOrder(order);
      ordered = true;

      var waText = buildWhatsAppText(order);
      var waUrl = 'https://wa.me/' + BRAND.whatsapp + '?text=' + encodeURIComponent(waText);
      order._waText = waText;

      var successText = $('#successText');
      if (successText) {
        successText.textContent = order.customer.firstName + ' جان، سفارشت با کد ' + order.code + ' در همین مرورگر ذخیره شد. خلاصه سفارش را با دکمه پایین در واتساپ برای پاتریک بفرست تا برای هماهنگی پرداخت و ارسال با تو تماس بگیریم.';
      }
      var orderCodeEl = $('#orderCode'); if (orderCodeEl) orderCodeEl.textContent = order.code;
      var meta = $('#orderMeta');
      if (meta) {
        meta.innerHTML =
          '<span>تاریخ ثبت: ' + order.dateLabel + '</span>' +
          '<span>مبلغ: ' + toman(order.totals.total) + '</span>' +
          '<span>روش ارسال: ' + order.shippingLabel + '</span>' +
          '<span>تعداد اقلام: ' + faNum(order.totals.count) + ' عدد</span>';
      }
      var wa = $('#successWa');
      if (wa) wa.href = waUrl;

      var copyBtn = $('#copyOrder');
      if (copyBtn) {
        copyBtn.dataset.copied = '';
        copyBtn.onclick = function () {
          var done = function () {
            copyBtn.innerHTML = '<svg class="icon icon-sm" aria-hidden="true"><use href="#i-check"/></svg> خلاصه کپی شد';
            toast('خلاصه سفارش کپی شد؛ میتوانی در واتساپ یا هر پیامرسان دیگری بفرستی.', 'success');
            setTimeout(function () { copyBtn.innerHTML = 'کپی خلاصه سفارش'; }, 2600);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(waText).then(done, function () { fallbackCopy(waText); done(); });
          } else { fallbackCopy(waText); done(); }
        };
      }

      if (grid) grid.hidden = true;
      if (emptyBox) emptyBox.hidden = true;
      if (successBox) {
        successBox.hidden = false;
        successBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      cart = [];
      try { localStorage.removeItem(CART_KEY); } catch (err) { /* بی‌اهمیت */ }
      if (window.PATRICK_APP) {
        if (window.PATRICK_APP.reloadCart) window.PATRICK_APP.reloadCart();
        else { if (window.PATRICK_APP.renderCart) window.PATRICK_APP.renderCart(); if (window.PATRICK_APP.updateBadges) window.PATRICK_APP.updateBadges(); }
      }
      toast('سفارش ' + order.code + ' ذخیره شد؛ خلاصهاش را در واتساپ بفرست.', 'success');
    });
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
    } catch (e) { /* بی‌اهمیت */ }
  }

  /* ---------- رویدادها و شروع ---------- */
  $$('input[name="shipping"]').forEach(function (r) { r.addEventListener('change', renderSummary); });

  document.addEventListener('patrick:cart', function () {
    if (ordered) return;
    cart = readCart();
    renderSummary();
  });

  /* اگر سبد در همین صفحه در دراور تغییر کرد، دوباره بخوان */
  var cartBtn = $('#cartOpenBtn');
  if (cartBtn) cartBtn.addEventListener('click', function () { if (!ordered) { cart = readCart(); renderSummary(); } });

  renderSummary();
})();
