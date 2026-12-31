/**
 * ============================================================================
 * LMI Leave System — RD v2.2.11 Accessible Toast Alerts System (toast.js)
 * Patterns: clean-slide | fill-up | soft-danger (sticky) | undo-bar | swipe-away
 * Security: 100% XSS-safe (.textContent only) | A11Y: role/aria-live/Esc/>=44px
 * ============================================================================
 */
(function (global) {
  'use strict';

  var LMI = global.LMI || {};
  var MAX_VISIBLE = 4;
  var activeToasts = [];
  var escBound = false;

  var ICON_MAP = {
    success: 'check_circle',
    warning: 'warning',
    danger: 'error',
    info: 'info'
  };

  function getHost() {
    var host = document.getElementById('toastStack');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toastStack';
      host.className = 'lmi-toast-stack no-print';
      document.body.appendChild(host);
    }
    return host;
  }

  function bindGlobalEsc() {
    if (escBound) return;
    escBound = true;
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      // Do not dismiss toast if a modal dialog is currently capturing Escape
      var modalRoot = document.getElementById('modalRoot');
      if (modalRoot && modalRoot.innerHTML.trim() !== '') return;
      var top = activeToasts[activeToasts.length - 1];
      if (top && typeof top.dismiss === 'function') top.dismiss();
    });
  }

  function attachSwipeDismiss(el, onDismiss) {
    var startX = 0;
    var dx = 0;
    var tracking = false;

    el.addEventListener('pointerdown', function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest('button')) return;
      tracking = true;
      startX = ev.clientX;
      dx = 0;
      el.style.transition = 'none';
    });

    el.addEventListener('pointermove', function (ev) {
      if (!tracking) return;
      dx = ev.clientX - startX;
      if (dx > 0) {
        el.style.transform = 'translateX(' + dx + 'px)';
        el.style.opacity = String(Math.max(0.25, 1 - dx / 200));
      }
    });

    var endSwipe = function () {
      if (!tracking) return;
      tracking = false;
      el.style.transition = '';
      if (dx > 72) {
        onDismiss();
      } else {
        el.style.transform = '';
        el.style.opacity = '';
      }
    };
    el.addEventListener('pointerup', endSwipe);
    el.addEventListener('pointercancel', endSwipe);
  }

  function normalizeVariant(type) {
    if (type === 'error' || type === 'danger') return 'danger';
    if (type === 'warn' || type === 'warning') return 'warning';
    if (type === 'success') return 'success';
    return 'info';
  }

  /**
   * Standard RD v2.2.11 XSS-safe Toast API (.textContent only).
   * @param {Object} opts
   * @param {'clean-slide'|'fill-up'|'soft-danger'|'undo-bar'|'swipe-away'} [opts.type]
   * @param {'success'|'warning'|'danger'|'info'} [opts.variant='info']
   * @param {string} opts.title
   * @param {string} [opts.message='']
   * @param {number} [opts.duration]  // 0 = sticky (default for danger/soft-danger)
   * @param {Function|null} [opts.onUndo=null]
   * @param {string} [opts.undoLabel='เลิกทำ']
   * @param {Function|null} [opts.onExpire=null]
   */
  function showToast(opts) {
    var cfg = opts || {};
    var variant = normalizeVariant(cfg.variant || 'info');
    var type = cfg.type || (variant === 'danger' ? 'soft-danger' : 'fill-up');
    var title = String(cfg.title || '');
    var message = String(cfg.message || '');
    var duration = typeof cfg.duration === 'number'
      ? cfg.duration
      : (variant === 'danger' || type === 'soft-danger' ? 0 : (type === 'undo-bar' ? 5000 : 3800));
    var onUndo = typeof cfg.onUndo === 'function' ? cfg.onUndo : null;
    var onExpire = typeof cfg.onExpire === 'function' ? cfg.onExpire : null;

    bindGlobalEsc();
    var host = getHost();
    while (host.children.length >= MAX_VISIBLE) {
      var oldest = activeToasts.shift();
      if (oldest && oldest.dismiss) oldest.dismiss(true);
      else if (host.firstElementChild) host.firstElementChild.remove();
    }

    var el = document.createElement('div');
    el.className = 'rd-toast rd-toast--' + type + ' rd-toast--' + variant;
    el.setAttribute('role', variant === 'danger' ? 'alert' : 'status');
    el.setAttribute('aria-live', variant === 'danger' ? 'assertive' : 'polite');

    var iconWrap = document.createElement('span');
    iconWrap.className = 'material-symbols-outlined rd-toast__icon';
    iconWrap.setAttribute('aria-hidden', 'true');
    iconWrap.textContent = ICON_MAP[variant] || 'info';
    el.appendChild(iconWrap);

    var body = document.createElement('div');
    body.className = 'rd-toast__body';
    var strong = document.createElement('strong');
    strong.className = 'rd-toast__title';
    strong.textContent = title;
    body.appendChild(strong);
    if (message) {
      var p = document.createElement('p');
      p.className = 'rd-toast__msg';
      p.textContent = message;
      body.appendChild(p);
    }
    el.appendChild(body);

    var closed = false;
    var undone = false;
    var timerId = null;
    var handle = { el: el, dismiss: null };

    var dismiss = function (immediate) {
      if (closed) return;
      closed = true;
      if (timerId) { clearTimeout(timerId); timerId = null; }
      var idx = activeToasts.indexOf(handle);
      if (idx !== -1) activeToasts.splice(idx, 1);
      if (!undone && onExpire) {
        var cb = onExpire;
        onExpire = null;
        cb();
      }
      if (immediate) {
        if (el.parentNode) el.parentNode.removeChild(el);
        return;
      }
      el.classList.add('is-leaving');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 190);
    };
    handle.dismiss = dismiss;

    if (onUndo) {
      var undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'rd-toast__undo';
      undoBtn.textContent = cfg.undoLabel || 'เลิกทำ';
      undoBtn.addEventListener('click', function () {
        undone = true;
        onExpire = null;
        onUndo();
        dismiss();
      });
      el.appendChild(undoBtn);
    }

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'rd-toast__close';
    closeBtn.setAttribute('aria-label', 'ปิดการแจ้งเตือน');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', function () { dismiss(); });
    el.appendChild(closeBtn);

    if (duration > 0 && (type === 'fill-up' || type === 'undo-bar')) {
      var bar = document.createElement('span');
      bar.className = 'rd-toast__bar';
      bar.style.animationDuration = duration + 'ms';
      el.appendChild(bar);
    }

    attachSwipeDismiss(el, dismiss);
    host.appendChild(el);
    activeToasts.push(handle);

    if (duration > 0) {
      timerId = setTimeout(function () { dismiss(); }, duration);
    }
    return handle;
  }

  // Backward-compatible upgrade for LMI.toast(message, type, extraOpts)
  LMI.Toast = { show: showToast };
  LMI.toast = function (message, type, extraOpts) {
    var variant = normalizeVariant(type);
    var opts = Object.assign({
      variant: variant,
      title: String(message || ''),
      type: variant === 'danger' ? 'soft-danger' : 'fill-up'
    }, extraOpts || {});
    return showToast(opts);
  };

  global.LMI = LMI;
})(window);
