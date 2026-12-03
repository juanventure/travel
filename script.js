/* ==============================================
   HORIZON VOYAGES — SCRIPT
   ============================================== */

// ── Backend / integration config ──
// Values come from config.js (window.APP_CONFIG), loaded before this script so
// they can be swapped per environment without touching app code. Fallbacks keep
// the app working if config.js is missing.
const _cfg = window.APP_CONFIG || {};
const API_BASE = _cfg.API_BASE || 'http://localhost:8000';
const API_KEY = _cfg.API_KEY || 'dev-secret-key-12345';
const TURNSTILE_SITE_KEY = _cfg.TURNSTILE_SITE_KEY || '1x00000000000000000000AA';

// ── Navbar scroll effect ──
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 40);
}, { passive: true });

// ── Mobile hamburger ──
const hamburger = document.getElementById('hamburger');
const navLinks  = document.getElementById('nav-links');
function setMobileMenu(open) {
  hamburger.classList.toggle('open', open);
  navLinks.classList.toggle('mobile-open', open);
  // `nav-open` on <body> neutralises the navbar's backdrop-filter while the menu
  // is open. After scrolling, the navbar gains backdrop-filter, which would trap
  // the menu's position:fixed inside the navbar box (a ~72px sliver) and freeze
  // the page. See the matching CSS rule.
  document.body.classList.toggle('nav-open', open);
  document.body.style.overflow = open ? 'hidden' : '';
}
hamburger.addEventListener('click', () => {
  setMobileMenu(!navLinks.classList.contains('mobile-open'));
});
navLinks.querySelectorAll('a').forEach(a => {
  a.addEventListener('click', () => setMobileMenu(false));
});

// ── Scroll reveal ──
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry, i) => {
    if (entry.isIntersecting) {
      // stagger siblings
      const siblings = entry.target.parentElement.querySelectorAll('[data-reveal]');
      let delay = 0;
      siblings.forEach((el, idx) => { if (el === entry.target) delay = idx * 80; });
      setTimeout(() => entry.target.classList.add('visible'), delay);
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('[data-reveal]').forEach(el => revealObserver.observe(el));

// ── Testimonial carousel ──
(function initTestimonials() {
  const track = document.getElementById('testi-track');
  const dotsContainer = document.getElementById('testi-dots');
  if (!track) return;

  const cards = track.querySelectorAll('.testi-card');
  const total = cards.length;
  let current = 0;
  let autoTimer;

  // Build dots
  cards.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.className = 'testi-dot' + (i === 0 ? ' active' : '');
    dot.setAttribute('aria-label', `Go to testimonial ${i + 1}`);
    dot.addEventListener('click', () => goTo(i));
    dotsContainer.appendChild(dot);
  });

  function updateDots() {
    dotsContainer.querySelectorAll('.testi-dot').forEach((d, i) => {
      d.classList.toggle('active', i === current);
    });
  }

  function getVisibleCount() {
    return window.innerWidth <= 768 ? 1 : 2;
  }

  function goTo(index) {
    const visible = getVisibleCount();
    const max = Math.max(0, total - visible);
    current = Math.max(0, Math.min(index, max));
    const cardWidth = cards[0].offsetWidth + 24; // gap = 24px
    track.style.transform = `translateX(-${current * cardWidth}px)`;
    updateDots();
  }

  document.getElementById('testi-prev').addEventListener('click', () => {
    goTo(current - 1);
    resetAuto();
  });
  document.getElementById('testi-next').addEventListener('click', () => {
    goTo(current + 1);
    resetAuto();
  });

  function resetAuto() {
    clearInterval(autoTimer);
    autoTimer = setInterval(() => {
      const visible = getVisibleCount();
      const max = Math.max(0, total - visible);
      goTo(current >= max ? 0 : current + 1);
    }, 5000);
  }

  resetAuto();
  window.addEventListener('resize', () => goTo(current), { passive: true });
})();

// ── Smooth anchor scroll ──
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', e => {
    const href = link.getAttribute('href');
    if (!href || href === '#') return; // bare "#" (e.g. the logo) is not a scroll target
    const target = document.querySelector(href);
    if (!target) return;
    e.preventDefault();
    // Defer one frame so that closing the mobile menu (removing the fixed
    // overlay and releasing the body scroll-lock) settles BEFORE we measure and
    // scroll. Measuring mid-teardown is what made nav links appear dead on mobile.
    requestAnimationFrame(() => {
      const offset = 80;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });
});

// ── Consultation form ──
const form    = document.getElementById('consult-form');
const success = document.getElementById('form-success');
const submitBtn = document.getElementById('form-submit');
const formError = document.getElementById('form-error');

if (form) {
  // Render the Turnstile bot-protection widget into the form.
  const consultCaptchaEl = document.getElementById('consult-captcha');
  let consultCaptchaToken = null;
  let consultCaptchaWidgetId = null;

  function renderConsultCaptcha() {
    if (consultCaptchaWidgetId !== null || !window.turnstile || !consultCaptchaEl) return;
    consultCaptchaWidgetId = window.turnstile.render(consultCaptchaEl, {
      sitekey: TURNSTILE_SITE_KEY,
      callback: (token) => { consultCaptchaToken = token; },
      'expired-callback': () => { consultCaptchaToken = null; },
      'error-callback': () => { consultCaptchaToken = null; },
    });
  }
  // Turnstile's async script may not be ready when this runs; retry briefly.
  if (window.turnstile) {
    renderConsultCaptcha();
  } else {
    const t = setInterval(() => {
      if (window.turnstile) { renderConsultCaptcha(); clearInterval(t); }
    }, 300);
    setTimeout(() => clearInterval(t), 10000);
  }

  function showFormError(msg) {
    if (!formError) return;
    formError.textContent = msg;
    formError.hidden = false;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btnText = submitBtn.querySelector('.btn-text');
    const btnLoad = submitBtn.querySelector('.btn-loading');
    if (formError) formError.hidden = true;

    // Simple validation
    const required = form.querySelectorAll('[required]');
    let valid = true;
    required.forEach(field => {
      field.style.borderColor = '';
      if (!field.value.trim()) {
        field.style.borderColor = '#e05c5c';
        valid = false;
      }
    });
    if (!valid) return;

    // Email format check
    const emailField = form.querySelector('#email');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailField.value)) {
      emailField.style.borderColor = '#e05c5c';
      return;
    }

    const formData = new FormData(form);
    const payload = {
      fname: formData.get('fname'),
      lname: formData.get('lname'),
      email: formData.get('email'),
      phone: formData.get('phone'),
      destination: formData.get('destination'),
      budget: formData.get('budget'),
      num_passengers: formData.get('passengers'),
      cruise_length: formData.get('length'),
      travel_dates: formData.get('dates'),
      message: formData.get('message'),
      captcha_token: consultCaptchaToken,
    };

    btnText.hidden = true;
    btnLoad.hidden = false;
    submitBtn.disabled = true;

    try {
      const resp = await fetch(`${API_BASE}/api/consultation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': API_KEY },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        throw new Error(resp.status === 403
          ? 'Please complete the verification challenge and try again.'
          : `Request failed (${resp.status}).`);
      }
      form.hidden = true;
      success.hidden = false;
    } catch (err) {
      console.error(err);
      showFormError(`${err.message || 'Something went wrong.'} Please try again, or email us directly.`);
      btnText.hidden = false;
      btnLoad.hidden = true;
      submitBtn.disabled = false;
      // Reset the (single-use) Turnstile token so the user can retry.
      if (consultCaptchaWidgetId !== null && window.turnstile) {
        window.turnstile.reset(consultCaptchaWidgetId);
        consultCaptchaToken = null;
      }
    }
  });

  // Live field validation reset
  form.querySelectorAll('input, select, textarea').forEach(field => {
    field.addEventListener('input', () => { field.style.borderColor = ''; });
  });
}

// ── Parallax on hero image ──
const heroImg = document.getElementById('hero-img');
if (heroImg) {
  window.addEventListener('scroll', () => {
    const scrolled = window.scrollY;
    if (scrolled < window.innerHeight) {
      heroImg.style.transform = `scale(1) translateY(${scrolled * 0.25}px)`;
    }
  }, { passive: true });
}

// ── Destination card cursor sparkle effect ──
document.querySelectorAll('.dest-card').forEach(card => {
  card.addEventListener('mousemove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top)  / rect.height) * 100;
    card.style.setProperty('--mouse-x', `${x}%`);
    card.style.setProperty('--mouse-y', `${y}%`);
  });
});

// ── AI Chat Widget ──
const chatToggle = document.getElementById('chat-toggle');
const chatWindow = document.getElementById('chat-window');
const chatClose = document.getElementById('chat-close');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatMessages = document.getElementById('chat-messages');

if (chatToggle && chatWindow) {
  // Initialize the CruiseChatClient pointing to the configured backend
  const chatClient = new CruiseChatClient(API_BASE, API_KEY);

  // ── Cloudflare Turnstile bot protection ──
  const captchaEl = document.getElementById('chat-captcha');
  let captchaToken = null;
  let captchaWidgetId = null;
  // Once the first message succeeds, the backend remembers this session, so the
  // widget is hidden. This is presentation only — it must never stop us getting
  // a fresh token, because the server can forget the session (restart, cache
  // eviction, 24h expiry) and then asks for the bot check again mid-conversation.
  let captchaVerified = false;
  // Set while we're waiting on Turnstile for a replacement token.
  let pendingTokenResolve = null;

  function showCaptcha(visible) {
    if (captchaEl) captchaEl.style.display = visible ? '' : 'none';
  }

  function deliverToken(token) {
    captchaToken = token;
    if (pendingTokenResolve) {
      const resolve = pendingTokenResolve;
      pendingTokenResolve = null;
      resolve(token);
    }
  }

  function renderCaptcha() {
    if (captchaWidgetId !== null || !captchaEl) return;
    // Turnstile's script loads async; if it isn't ready yet, retry shortly so the
    // widget always renders (otherwise the chat + callback have no token).
    if (!window.turnstile) { setTimeout(renderCaptcha, 300); return; }
    captchaWidgetId = window.turnstile.render(captchaEl, {
      sitekey: TURNSTILE_SITE_KEY,
      callback: (token) => {
        deliverToken(token);
        // Human confirmed — let the "Success!" tick show briefly, then collapse
        // the widget so it doesn't clutter the chat.
        setTimeout(() => { if (captchaToken) showCaptcha(false); }, 1000);
      },
      'expired-callback': () => { captchaToken = null; if (!captchaVerified) showCaptcha(true); },
      'error-callback': () => { deliverToken(null); if (!captchaVerified) showCaptcha(true); },
    });
  }

  /**
   * Ask Turnstile for a new token, resolving with it (or null if we can't get
   * one in time). Used to recover when the server has forgotten this session.
   */
  function freshCaptchaToken(timeoutMs = 15000) {
    return new Promise((resolve) => {
      if (!window.turnstile || captchaWidgetId === null) { resolve(null); return; }
      captchaToken = null;
      pendingTokenResolve = resolve;
      showCaptcha(true);
      try {
        window.turnstile.reset(captchaWidgetId);
      } catch (e) {
        pendingTokenResolve = null;
        resolve(null);
        return;
      }
      setTimeout(() => {
        if (pendingTokenResolve === resolve) {
          pendingTokenResolve = null;
          resolve(captchaToken);
        }
      }, timeoutMs);
    });
  }

  chatToggle.addEventListener('click', () => {
    chatWindow.hidden = !chatWindow.hidden;
    if (!chatWindow.hidden) {
      chatInput.focus();
      renderCaptcha(); // render lazily the first time the chat opens
      maybeShowCallbackBar(); // offer a live advisor during business hours
    }
  });

  chatClose.addEventListener('click', () => {
    chatWindow.hidden = true;
  });

  // Render text into `el`, turning http(s) URLs into safe clickable links.
  // Uses DOM nodes (never innerHTML) so model output cannot inject markup.
  const URL_RE = /https?:\/\/[^\s<>"')\]]+/g;
  const renderWithLinks = (el, text) => {
    let last = 0;
    for (const m of text.matchAll(URL_RE)) {
      // Trailing sentence punctuation is not part of the URL.
      const url = m[0].replace(/[.,;:!?]+$/, '');
      el.appendChild(document.createTextNode(text.slice(last, m.index)));
      const a = document.createElement('a');
      a.href = url;
      a.textContent = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      el.appendChild(a);
      last = m.index + url.length;
    }
    el.appendChild(document.createTextNode(text.slice(last)));
  };

  const appendMessage = (text, type = 'ai-msg') => {
    const msgDiv = document.createElement('div');
    msgDiv.className = `chat-msg ${type}`;
    const contentDiv = document.createElement('div');
    contentDiv.className = 'msg-content';
    if (type.includes('ai-msg') && !type.includes('thought-msg')) {
      renderWithLinks(contentDiv, text);
    } else {
      contentDiv.textContent = text;
    }
    msgDiv.appendChild(contentDiv);
    chatMessages.appendChild(msgDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return msgDiv;
  };

  chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;

    appendMessage(text, 'user-msg');
    chatInput.value = '';
    
    const thoughtMsg = appendMessage('Thinking...', 'ai-msg thought-msg');

    // Streams one exchange. Returns true on success.
    // If the stream closes without ever delivering a message, something failed
    // server-side mid-stream — throw so the catch below shows the guest an
    // error rather than leaving "Thinking..." on screen forever.
    const stream = async (token) => {
      let gotMessage = false;
      for await (const chunk of chatClient.sendMessage(text, token)) {
        if (chunk.type === 'thought') {
          thoughtMsg.querySelector('.msg-content').textContent = chunk.content;
        } else if (chunk.type === 'message') {
          gotMessage = true;
          thoughtMsg.remove();
          appendMessage(chunk.content, 'ai-msg');
        }
      }
      if (!gotMessage) {
        const err = new Error('Stream ended with no reply');
        err.status = 0;
        throw err;
      }
      return true;
    };

    try {
      await stream(captchaToken);
      // The exchange verified this session server-side, so the widget can stay
      // hidden — until the server tells us otherwise, handled below.
      captchaVerified = true;
      captchaToken = null;
      showCaptcha(false);
    } catch (err) {
      // A 403 means the bot check needs redoing: either this is the first
      // message and the token was missing/stale, or the server has forgotten a
      // session it previously verified. Both are recoverable — get a fresh
      // token and retry once rather than stranding the conversation.
      if (err && err.status === 403) {
        thoughtMsg.querySelector('.msg-content').textContent = 'One moment — just confirming you’re human…';
        const retryToken = await freshCaptchaToken();
        if (retryToken) {
          try {
            await stream(retryToken);
            captchaVerified = true;
            captchaToken = null;
            showCaptcha(false);
            return;
          } catch (retryErr) {
            console.error(retryErr);
          }
        }
        thoughtMsg.remove();
        appendMessage(
          'I could not confirm this session. Please complete the check below and send that again.',
          'ai-msg'
        );
        captchaVerified = false;
        showCaptcha(true);
        return;
      }

      console.error(err);
      thoughtMsg.remove();
      appendMessage(
        'Sorry — I could not reach our system just then. Please try again, or use the "Talk to a live advisor" button above.',
        'ai-msg'
      );
      if (!captchaVerified && captchaWidgetId !== null && window.turnstile) {
        window.turnstile.reset(captchaWidgetId);
        captchaToken = null;
        showCaptcha(true);
      }
    }
  });

  // ── Live advisor callback (business hours: 9:30am–8:30pm Central) ──
  const callbackBar = document.getElementById('chat-callback');
  const callbackBtn = document.getElementById('chat-callback-btn');
  let callbackHandled = false;

  function ctMinutesNow() {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago', hour: 'numeric', minute: 'numeric', hour12: false,
    }).formatToParts(new Date());
    let h = 0, m = 0;
    parts.forEach(p => {
      if (p.type === 'hour') h = (+p.value) % 24;
      if (p.type === 'minute') m = +p.value;
    });
    return h * 60 + m;
  }
  const withinAdvisorHours = () => { const t = ctMinutesNow(); return t >= 570 && t <= 1230; };

  function maybeShowCallbackBar() {
    if (callbackBar && !callbackHandled) callbackBar.hidden = !withinAdvisorHours();
  }

  if (callbackBtn) {
    callbackBtn.addEventListener('click', () => {
      if (callbackHandled) return;
      callbackHandled = true;
      callbackBar.hidden = true;

      const wrap = appendMessage('', 'ai-msg');
      wrap.querySelector('.msg-content').innerHTML =
        '<p style="margin:0 0 8px">Share your name and number — an advisor will call you shortly.</p>' +
        '<input type="text" class="cb-name" placeholder="Your name" />' +
        '<input type="tel" class="cb-phone" placeholder="Best phone number" />' +
        '<button type="button" class="cb-submit">Request my call</button>' +
        '<p class="cb-error" hidden></p>';
      chatMessages.scrollTop = chatMessages.scrollHeight;

      const nameI = wrap.querySelector('.cb-name');
      const phoneI = wrap.querySelector('.cb-phone');
      const submitB = wrap.querySelector('.cb-submit');
      const errP = wrap.querySelector('.cb-error');

      submitB.addEventListener('click', async () => {
        const name = nameI.value.trim();
        const phone = phoneI.value.trim();
        if (!name || phone.replace(/\D/g, '').length < 7) {
          errP.textContent = 'Please enter your name and a valid phone number.';
          errP.hidden = false;
          return;
        }
        errP.hidden = true;
        submitB.disabled = true;
        submitB.textContent = 'Requesting…';
        const userMsgs = [...chatMessages.querySelectorAll('.user-msg .msg-content')]
          .map(e => e.textContent.trim()).filter(Boolean);
        // Grab a valid Turnstile token at submit time (widgets share the site key,
        // so the backend accepts it); fall back to the chat's stored token.
        let cbToken = '';
        try {
          if (window.turnstile) {
            if (captchaWidgetId !== null) cbToken = window.turnstile.getResponse(captchaWidgetId) || '';
            // If the chat widget hasn't solved yet, fall back to any solved widget
            // on the page (they share the site key, so the backend accepts it).
            if (!cbToken) cbToken = window.turnstile.getResponse() || '';
          }
        } catch (e) { /* fall through */ }
        if (!cbToken) cbToken = captchaToken || '';
        try {
          const resp = await fetch(`${API_BASE}/api/callback-request`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-API-Key': API_KEY },
            body: JSON.stringify({
              name, phone,
              trip_summary: userMsgs.join(' | ').slice(0, 1000),
              session_id: chatClient.sessionId,
              captcha_token: cbToken,
            }),
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok) throw new Error('API ' + resp.status);
          wrap.querySelector('.msg-content').textContent =
            data.message || "You're all set — an advisor will call you shortly.";
        } catch (err) {
          console.error(err);
          submitB.disabled = false;
          submitB.textContent = 'Request my call';
          errP.textContent = 'Sorry, something went wrong. Please try again.';
          errP.hidden = false;
        }
      });
    });
  }
}
