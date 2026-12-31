/* پاتریک | منطق صفحه تسویه حساب نمونه */
(function () {
  'use strict';

  var DATA = window.PATRICK;
  if (!DATA) return;
  var BRAND = DATA.brand;
  var PRODUCTS = DATA.products;
  var CART_KEY = 'patrick_cart_v1';
  var COURIER_COST = 95000;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function faNum(n) { return Number(n).toLocaleString('fa-IR'); }
  function toman(n) { return faNum(n) + ' تومان'; }
  function getProduct(id) { for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i]; return null; }
  function esc(str) { return String(str).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
  function toLatinDigits(s) { return String(s).replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); }).replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }); }
  function onlyDigits(s) { return toLatinDigits(s).replace(/\D/g, ''); }

  /* ---------- توست ---------- */
  function toast(message, type) {
    var wrap = $('#toasts'); if (!wrap) return;
    type = type || 'info';
    var el = document.createElement('div');
    el.className = 'toast toast-' + type;
    var ic = type === 'success' ? 'check' : (type === 'warn' ? 'sparkle' : 'bag');
    el.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-' + ic + '"/></svg><span>' + esc(message) + '</span>';
    wrap.appendChild(el);
    setTimeout(function () { el.classList.add('is-out'); }, 2800);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3200);
  }

  /* ---------- خواندن سبد ---------- */
  var cart = [];
  try { cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (e) { cart = []; }
  if (!Array.isArray(cart)) cart = [];
  cart = cart.filter(function (it) { return it && getProduct(it.id) && it.qty > 0; });

  var coupon = null; /* درصد تخفیف فعال */
  var form = $('#checkoutForm');
  var grid = $('#checkoutGrid');
  var emptyBox = $('#checkoutEmpty');
  var successBox = $('#orderSuccess');

  function shippingMethod() {
    var checked = $('input[name="shipping"]:checked');
    return checked ? checked.value : 'post';
  }
  function postCost(subtotal) { return subtotal >= BRAND.freeShippingFrom ? 0 : BRAND.shippingCost; }
  function totals() {
    var count = 0, subtotal = 0;
    cart.forEach(function (it) { var p = getProduct(it.id); if (!p) return; count += it.qty; subtotal += p.price * it.qty; });
    var basePost = postCost(subtotal);
    var ship = shippingMethod() === 'courier' ? COURIER_COST : basePost;
    var discount = coupon ? Math.round(subtotal * coupon / 100) : 0;
    return { count: count, subtotal: subtotal, basePost: basePost, ship: ship, discount: discount, total: Math.max(0, subtotal - discount) + ship };
  }

  function renderSummary() {
    if (!cart.length) {
      if (grid) grid.hidden = true;
      if (emptyBox) emptyBox.hidden = false;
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
        var p = getProduct(it.id);
        return '' +
          '<div class="summary-item">' +
            '<div class="li-img"><img src="' + p.img + '" width="56" height="70" loading="lazy" alt="' + esc(p.name) + '"></div>' +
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
        html += '<div class="sum-row" style="color:#3f8a63"><span>تخفیف کد ' + esc(BRAND.discountCode) + ' (' + faNum(coupon) + '٪)</span><b style="color:#3f8a63">− ' + toman(t.discount) + '</b></div>';
      }
      html += '<div class="sum-row"><span>هزینه ارسال</span><b>' + (t.ship === 0 ? 'رایگان' : toman(t.ship)) + '</b></div>';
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
      applyBtn.textContent = 'حذف کد';
      applyBtn.dataset.applied = '1';
      renderSummary();
      toast('کد تخفیف ' + BRAND.discountCode + ' اعمال شد؛ ' + faNum(coupon) + '٪ تخفیف گرفتی.', 'success');
    } else {
      coupon = null;
      couponMsg.className = 'coupon-msg err';
      couponMsg.textContent = 'این کد تخفیف معتبر نیست یا منقضی شده است.';
      renderSummary();
    }
  }
  if (applyBtn) {
    applyBtn.addEventListener('click', function () {
      if (applyBtn.dataset.applied === '1') {
        coupon = null; couponInput.disabled = false; couponInput.value = ''; applyBtn.textContent = 'اعمال کد'; applyBtn.dataset.applied = '';
        couponMsg.className = 'coupon-msg'; couponMsg.textContent = '';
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
    phone2: function (v) { return (!v.trim() || /^0\d{9,10}$/.test(onlyDigits(v))) ? '' : 'شماره تلفن ثابت معتبر نیست.'; },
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
      if (name === 'mobile' || name === 'phone2' || name === 'postalCode') {
        var digits = onlyDigits(input.value);
        if (input.value !== digits) input.value = digits;
      }
      var field = input.closest('.field');
      if (field && field.classList.contains('has-error')) validateField(name);
    });
  });

  /* ---------- ثبت سفارش ---------- */
  function makeOrderCode() {
    var s = '';
    for (var i = 0; i < 6; i++) s += Math.floor(Math.random() * 10);
    return 'PT-' + s;
  }
  function persianDate() {
    try { return new Date().toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }); }
    catch (e) { return 'امروز'; }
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

      var t = totals();
      var firstName = $('#firstName').value.trim();
      var mobile = onlyDigits($('#mobile').value);
      var payment = ($('input[name="payment"]:checked') || {}).value || 'online';
      var shipMethod = shippingMethod();
      var code = makeOrderCode();

      /* نمایش پیام موفقیت */
      var successText = $('#successText');
      if (successText) {
        successText.textContent = firstName + ' جان، ممنون از خریدت! سفارش تو ثبت شد و جزئیات آن به شماره ' + faNum(mobile) + ' پیامک می‌شود. همکاران پاتریک برای تأیید نهایی با تو تماس می‌گیرند.';
      }
      var orderCodeEl = $('#orderCode'); if (orderCodeEl) orderCodeEl.textContent = code;
      var meta = $('#orderMeta');
      if (meta) {
        meta.innerHTML = '' +
          '<span>تاریخ ثبت: ' + persianDate() + '</span>' +
          '<span>مبلغ: ' + toman(t.total) + '</span>' +
          '<span>روش ارسال: ' + (shipMethod === 'courier' ? 'پیک ویژه تهران' : 'پست پیشتاز') + '</span>' +
          '<span>روش پرداخت: ' + (payment === 'online' ? 'پرداخت اینترنتی (نمونه)' : 'کارت به کارت') + '</span>' +
          '<span>تعداد اقلام: ' + faNum(t.count) + ' عدد</span>';
      }
      var wa = $('#successWa');
      if (wa) {
        wa.href = 'https://wa.me/' + BRAND.whatsapp + '?text=' + encodeURIComponent('سلام، سفارش نمونه ' + code + ' را ثبت کردم. لطفاً پیگیری کنید.');
      }

      if (grid) grid.hidden = true;
      if (emptyBox) emptyBox.hidden = true;
      if (successBox) {
        successBox.hidden = false;
        successBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      try { localStorage.removeItem(CART_KEY); } catch (err) { /* بی‌اهمیت */ }
      cart = [];
      toast('سفارش نمونه با کد ' + code + ' ثبت شد.', 'success');
    });
  }

  /* ---------- رویدادها و شروع ---------- */
  $$('input[name="shipping"]').forEach(function (r) { r.addEventListener('change', renderSummary); });

  var successOnly = !!(successBox && !successBox.hidden);
  if (!successOnly) renderSummary();
  if (!cart.length && form) { /* فرم مخفی نمی‌شود اما دکمه ثبت خطای مناسب می‌دهد */ }
})();
