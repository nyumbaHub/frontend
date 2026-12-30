/**
 * mobile-optimizer.js — NyumbaHub Mobile & Touch Optimization Layer
 *
 * A complementary layer that improves the mobile/tablet experience
 * across NyumbaHub WITHOUT replacing app.js, maps.js, media-preview.js,
 * upload-manager.js, upload-property.js, or any other existing script.
 *
 * Everything lives under `window.NyumbaHubMobile` so nothing here can
 * collide with globals already defined elsewhere in the project. Pages
 * opt in to specific features by calling the relevant `NyumbaHubMobile.*`
 * function — nothing runs automatically except device-class detection
 * and the passive listeners explicitly described below.
 */
(function (global) {
  'use strict';

  const BREAKPOINTS = { mobile: 640, tablet: 1024 };
  let connectionWarningShown = false;

  /* ═════════════════════════════════════════════════════════════
     DEVICE DETECTION
     Uses viewport width + matchMedia rather than relying solely on
     user-agent sniffing, since UA strings are unreliable/spoofable.
  ═════════════════════════════════════════════════════════════ */
  const Device = {
    getClass () {
      const w = window.innerWidth;
      if (w < BREAKPOINTS.mobile) return 'mobile';
      if (w < BREAKPOINTS.tablet) return 'tablet';
      return 'desktop';
    },
    isMobile () { return Device.getClass() === 'mobile'; },
    isTablet () { return Device.getClass() === 'tablet'; },
    isDesktop () { return Device.getClass() === 'desktop'; },

    hasTouch () {
      return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    },

    prefersReducedMotion () {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    },

    /** Registers a callback that fires whenever the device class changes (e.g. rotating a tablet). */
    onChange (callback) {
      let lastClass = Device.getClass();
      const check = debounce(() => {
        const current = Device.getClass();
        if (current !== lastClass) { lastClass = current; callback(current); }
      }, 150);
      window.addEventListener('resize', check, { passive: true });
    },
  };

  /* ═════════════════════════════════════════════════════════════
     RESPONSIVE NAVIGATION
     Enhances any existing `#hamburger` + `#mobileMenu` (or matching
     `.hamburger`/`.mobile-menu`) pair already on the page — most
     NyumbaHub pages already have their own click-to-toggle handler;
     this adds the extras that are easy to forget: outside-click,
     Escape key, and scroll locking.
  ═════════════════════════════════════════════════════════════ */
  const Nav = {
    enhance (hamburgerSel = '#hamburger', menuSel = '#mobileMenu') {
      const hamburger = document.querySelector(hamburgerSel);
      const menu = document.querySelector(menuSel);
      if (!hamburger || !menu) return; // page may not use this pattern — fail silently

      const isOpen = () => menu.classList.contains('open');
      const close = () => {
        menu.classList.remove('open');
        hamburger.classList.remove('open');
        document.body.style.overflow = '';
      };
      const open = () => {
        menu.classList.add('open');
        hamburger.classList.add('open');
        document.body.style.overflow = 'hidden'; // prevent background scroll while menu is open
      };

      // Don't double-toggle if the page's own script already handles the click —
      // just add the missing scroll-lock behaviour on top via a MutationObserver.
      const observer = new MutationObserver(() => {
        document.body.style.overflow = isOpen() ? 'hidden' : '';
      });
      observer.observe(menu, { attributes: true, attributeFilter: ['class'] });

      document.addEventListener('click', e => {
        if (isOpen() && !menu.contains(e.target) && !hamburger.contains(e.target)) close();
      });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) close(); });
    },
  };

  /* ═════════════════════════════════════════════════════════════
     TOUCH / SWIPE GESTURES
     Generic swipe detector any page can attach to any element —
     used by media-gallery.html for the hero viewer and lightbox, but
     usable anywhere (e.g. a card carousel).
  ═════════════════════════════════════════════════════════════ */
  const Touch = {
    /**
     * @param {HTMLElement} el
     * @param {{onSwipeLeft?:Function,onSwipeRight?:Function,onSwipeUp?:Function,onSwipeDown?:Function,threshold?:number}} handlers
     */
    onSwipe (el, handlers = {}) {
      if (!el) return;
      const threshold = handlers.threshold || 50;
      let startX = 0, startY = 0, tracking = false;

      el.addEventListener('touchstart', e => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        tracking = true;
      }, { passive: true });

      el.addEventListener('touchend', e => {
        if (!tracking) return;
        tracking = false;
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;

        // Only treat as a swipe if the gesture is clearly more horizontal or
        // vertical than diagonal — this avoids misfiring during normal scroll.
        if (Math.abs(dx) > Math.abs(dy)) {
          if (dx <= -threshold) handlers.onSwipeLeft?.();
          else if (dx >= threshold) handlers.onSwipeRight?.();
        } else {
          if (dy <= -threshold) handlers.onSwipeUp?.();
          else if (dy >= threshold) handlers.onSwipeDown?.();
        }
      }, { passive: true });
    },

    /** Pinch-to-zoom + double-tap-to-zoom for a single image/video element inside a wrapper. */
    enableZoom (wrapperEl, targetEl) {
      if (!wrapperEl || !targetEl) return;
      let scale = 1, lastTapTime = 0;
      let initialPinchDistance = null;

      function setScale (newScale) {
        scale = Math.min(Math.max(newScale, 1), 4);
        targetEl.style.transform = `scale(${scale})`;
        targetEl.style.transition = 'transform .25s ease';
      }

      wrapperEl.addEventListener('touchstart', e => {
        if (e.touches.length === 2) {
          initialPinchDistance = pinchDistance(e.touches);
        } else if (e.touches.length === 1) {
          const now = Date.now();
          if (now - lastTapTime < 300) setScale(scale > 1 ? 1 : 2); // double-tap toggles zoom
          lastTapTime = now;
        }
      }, { passive: true });

      wrapperEl.addEventListener('touchmove', e => {
        if (e.touches.length === 2 && initialPinchDistance) {
          const newDistance = pinchDistance(e.touches);
          setScale(scale * (newDistance / initialPinchDistance));
          initialPinchDistance = newDistance;
        }
      }, { passive: true });

      wrapperEl.addEventListener('touchend', e => {
        if (e.touches.length < 2) initialPinchDistance = null;
      }, { passive: true });

      function pinchDistance (touches) {
        const dx = touches[0].clientX - touches[1].clientX;
        const dy = touches[0].clientY - touches[1].clientY;
        return Math.sqrt(dx * dx + dy * dy);
      }
    },
  };

  /* ═════════════════════════════════════════════════════════════
     MEDIA OPTIMIZATION
     Lazy-loads images/videos/background-images using IntersectionObserver,
     and only swaps in a high-resolution source once an element is
     actually near the viewport.
  ═════════════════════════════════════════════════════════════ */
  const Media = {
    /**
     * Lazily loads any element matching `selector` that has a
     * `data-src` (image/video) or `data-bg` (background-image) attribute.
     */
    lazyLoad (selector = '[data-src], [data-bg]', root = null) {
      const targets = document.querySelectorAll(selector);
      if (!targets.length) return;

      if (!('IntersectionObserver' in window)) {
        targets.forEach(Media._reveal); // graceful fallback for old browsers
        return;
      }

      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            Media._reveal(entry.target);
            observer.unobserve(entry.target);
          }
        });
      }, { root, rootMargin: '200px 0px' }); // start loading slightly before entering view

      targets.forEach(el => observer.observe(el));
    },

    _reveal (el) {
      if (el.dataset.src) {
        el.src = el.dataset.src;
        el.removeAttribute('data-src');
      }
      if (el.dataset.bg) {
        el.style.backgroundImage = `url("${el.dataset.bg}")`;
        el.removeAttribute('data-bg');
      }
      el.classList.add('nh-media-loaded');
    },

    /** Attaches a graceful fallback image if a given <img> fails to load. */
    handleImageErrors (selector = 'img', fallbackSrc = 'images/property-placeholder.jpg') {
      document.querySelectorAll(selector).forEach(img => {
        img.addEventListener('error', () => {
          if (img.src !== fallbackSrc) img.src = fallbackSrc;
          img.classList.add('nh-media-fallback');
        }, { once: true });
      });
    },

    /** Defers video loading until it's near the viewport (poster image shows until then). */
    deferVideos (selector = 'video[data-src]') {
      Media.lazyLoad(selector);
    },

    /** Picks a lower-resolution image variant automatically on slow connections. */
    resolveAdaptiveSrc (fullResUrl, lowResUrl) {
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      const slow = conn && (conn.saveData || ['slow-2g', '2g', '3g'].includes(conn.effectiveType));
      return slow && lowResUrl ? lowResUrl : fullResUrl;
    },
  };

  /* ═════════════════════════════════════════════════════════════
     MOBILE FORMS
     Prevents iOS's automatic zoom-on-focus (triggered by inputs with a
     font-size under 16px) and nudges inputs toward correct mobile
     keyboard types without altering the page's own validation logic.
  ═════════════════════════════════════════════════════════════ */
  const Forms = {
    preventZoomOnFocus (selector = 'input, select, textarea') {
      document.querySelectorAll(selector).forEach(el => {
        const size = parseFloat(window.getComputedStyle(el).fontSize);
        if (size < 16) el.style.fontSize = '16px';
      });
    },

    /** Applies sensible mobile keyboard types based on an input's existing name/id/type, without overriding one already set intentionally. */
    optimizeKeyboards (selector = 'input') {
      document.querySelectorAll(selector).forEach(el => {
        if (el.type !== 'text') return; // don't touch inputs already typed correctly
        const hint = (el.id + el.name + (el.placeholder || '')).toLowerCase();
        if (/email/.test(hint)) el.type = 'email';
        else if (/phone|tel/.test(hint)) el.type = 'tel';
        else if (/price|amount|number|count/.test(hint)) el.inputMode = 'numeric';
      });
    },
  };

  /* ═════════════════════════════════════════════════════════════
     MOBILE MODALS
     Adds near-fullscreen/bottom-sheet behaviour to any modal overlay
     already on the page, plus guarantees background scroll is locked.
  ═════════════════════════════════════════════════════════════ */
  const Modals = {
    /** Call once per modal overlay id — adapts it for mobile without altering the page's own open/close logic. */
    makeResponsive (overlaySelector, sheetSelector) {
      const overlay = document.querySelector(overlaySelector);
      const sheet = sheetSelector ? document.querySelector(sheetSelector) : overlay?.firstElementChild;
      if (!overlay || !sheet) return;

      const observer = new MutationObserver(() => {
        const isShown = overlay.classList.contains('show');
        document.body.style.overflow = isShown ? 'hidden' : '';
        if (isShown && Device.isMobile()) sheet.classList.add('nh-mobile-sheet');
        else sheet.classList.remove('nh-mobile-sheet');
      });
      observer.observe(overlay, { attributes: true, attributeFilter: ['class'] });
    },
  };

  /* ═════════════════════════════════════════════════════════════
     NETWORK AWARENESS
  ═════════════════════════════════════════════════════════════ */
  const Network = {
    getInfo () {
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (!conn) return { supported: false };
      return {
        supported: true,
        effectiveType: conn.effectiveType,
        saveData: !!conn.saveData,
        downlink: conn.downlink,
      };
    },

    isSlow () {
      const info = Network.getInfo();
      return info.supported && (info.saveData || ['slow-2g', '2g', '3g'].includes(info.effectiveType));
    },

    /** Shows the slow-connection notice at most once per page load. */
    warnIfSlow () {
      if (connectionWarningShown || !Network.isSlow()) return;
      connectionWarningShown = true;

      const banner = document.createElement('div');
      banner.setAttribute('role', 'status');
      banner.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9998;background:#a16207;color:#fff;text-align:center;font-size:.78rem;font-weight:600;padding:.5rem 1rem;';
      banner.textContent = 'Your connection seems slow. Some media may take longer to load.';
      document.body.prepend(banner);
      setTimeout(() => banner.remove(), 6000);
    },
  };

  /* ═════════════════════════════════════════════════════════════
     ORIENTATION
  ═════════════════════════════════════════════════════════════ */
  const Orientation = {
    get () {
      if (screen.orientation) return screen.orientation.type.includes('portrait') ? 'portrait' : 'landscape';
      return window.innerHeight >= window.innerWidth ? 'portrait' : 'landscape';
    },
    onChange (callback) {
      const handler = () => callback(Orientation.get());
      window.addEventListener('orientationchange', handler);
      window.addEventListener('resize', debounce(handler, 200), { passive: true });
    },
  };

  /* ═════════════════════════════════════════════════════════════
     MOBILE PROPERTY CARDS
     Purely defensive CSS-class helpers — the actual card styling
     lives in each page's own stylesheet; this just guards against
     common overflow issues on very small screens.
  ═════════════════════════════════════════════════════════════ */
  const Cards = {
    guardOverflow (cardSelector = '.property-card, [data-property-card]') {
      document.querySelectorAll(cardSelector).forEach(card => {
        card.style.maxWidth = '100%';
        const title = card.querySelector('h3, .card-title, [class*="title"]');
        if (title) { title.style.overflow = 'hidden'; title.style.textOverflow = 'ellipsis'; }
      });
    },
  };

  /* ═════════════════════════════════════════════════════════════
     UTILITIES
  ═════════════════════════════════════════════════════════════ */
  function debounce (fn, delay = 200) {
    let t;
    return function (...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), delay); };
  }
  function throttle (fn, limit = 200) {
    let waiting = false;
    return function (...args) {
      if (waiting) return;
      fn.apply(this, args);
      waiting = true;
      setTimeout(() => { waiting = false; }, limit);
    };
  }

  /* ═════════════════════════════════════════════════════════════
     AUTO-INIT — only the safe, universally-beneficial defaults.
     Anything page-specific (gallery swipe, modal sheets, etc.) is
     opt-in via the public API, not run automatically here.
  ═════════════════════════════════════════════════════════════ */
  function autoInit () {
    Nav.enhance();
    Media.handleImageErrors();
    if (Network.isSlow()) Network.warnIfSlow();
    document.documentElement.dataset.deviceClass = Device.getClass();
    Device.onChange(cls => { document.documentElement.dataset.deviceClass = cls; });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoInit);
  else autoInit();

  /* ═════════════════════════════════════════════════════════════
     PUBLIC NAMESPACE
  ═════════════════════════════════════════════════════════════ */
  global.NyumbaHubMobile = {
    Device, Nav, Touch, Media, Forms, Modals, Network, Orientation, Cards,
    debounce, throttle,
  };

})(window);