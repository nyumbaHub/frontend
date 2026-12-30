(function () {
  'use strict';

  if (document.getElementById('nhDashboardAssistant')) return;

  const role = (document.body.dataset.dashboardRole || document.body.dataset.nhRole || 'NyumbaHub user')
    .replace(/[-_]+/g, ' ');
  const root = document.createElement('div');
  root.id = 'nhDashboardAssistant';
  root.innerHTML = `
    <button class="nh-da-launcher" id="nhDaToggle" type="button" aria-expanded="false" aria-controls="nhDaPanel">
      <span class="nh-da-launcher__icon" aria-hidden="true"><i class="fa-solid fa-robot"></i></span><span>Ask AI</span>
    </button>
    <section class="nh-da-panel" id="nhDaPanel" role="dialog" aria-labelledby="nhDaTitle" aria-modal="false" hidden>
      <header class="nh-da-header">
        <span class="nh-da-header__icon" aria-hidden="true"><i class="fa-solid fa-wand-magic-sparkles"></i></span>
        <div class="nh-da-header__copy"><strong id="nhDaTitle">NyumbaHub AI Assistant</strong><span></span></div>
        <button class="nh-da-close" id="nhDaClose" type="button" aria-label="Close assistant"><i class="fa-solid fa-xmark"></i></button>
      </header>
      <div class="nh-da-prompts" aria-label="Suggested questions">
        <button class="nh-da-prompt" type="button" data-prompt="How do I publish a property listing?">Publish a listing</button>
        <button class="nh-da-prompt" type="button" data-prompt="What commission applies to my listing?">Commission rates</button>
        <button class="nh-da-prompt" type="button" data-prompt="How do I manage a booking?">Manage a booking</button>
      </div>
      <div class="nh-da-log" id="nhDaLog" role="log" aria-live="polite" aria-relevant="additions text"></div>
      <form class="nh-da-form" id="nhDaForm">
        <input id="nhDaInput" type="text" maxlength="1000" autocomplete="off" placeholder="Ask about listings, bookings or payments…" aria-label="Message the NyumbaHub AI assistant">
        <button id="nhDaSend" type="submit" aria-label="Send message"><i class="fa-solid fa-paper-plane"></i></button>
      </form>
      <p class="nh-da-note">The assistant can help with NyumbaHub features and policies.</p>
    </section>`;
  document.body.appendChild(root);

  const toggle = root.querySelector('#nhDaToggle');
  const close = root.querySelector('#nhDaClose');
  const panel = root.querySelector('#nhDaPanel');
  const log = root.querySelector('#nhDaLog');
  const form = root.querySelector('#nhDaForm');
  const input = root.querySelector('#nhDaInput');
  const sendButton = root.querySelector('#nhDaSend');
  root.querySelector('.nh-da-header__copy span').textContent = `Help for your ${role} dashboard`;

  function setOpen (open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  }

  function addMessage (message, kind, isPending) {
    const item = document.createElement('div');
    item.className = `nh-da-message nh-da-message--${kind}`;
    if (isPending) item.classList.add('nh-da-message--pending');
    item.textContent = message;
    log.appendChild(item);
    log.scrollTop = log.scrollHeight;
    return item;
  }

  addMessage(`Hi! I can help with listings, bookings, payments, and account steps on your ${role} dashboard. What would you like to do?`, 'assistant');
  toggle.addEventListener('click', () => setOpen(panel.hidden));
  close.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) setOpen(false);
  });

  async function send (message) {
    const question = String(message || '').trim();
    if (!question || sendButton.disabled) return;
    addMessage(question, 'user');
    const pending = addMessage('Checking that for you…', 'assistant', true);
    input.value = '';
    sendButton.disabled = true;
    try {
      if (typeof window.nhApi !== 'function') throw new Error('Assistant service is not available.');
      const result = await window.nhApi('/ai-assistant', {
        method: 'POST',
        body: JSON.stringify({ message: `I'm using NyumbaHub as a ${role}. ${question}` }),
      });
      pending.textContent = result.reply || 'I could not find an answer for that yet. Please open Help & Support for more help.';
      pending.classList.remove('nh-da-message--pending');
    } catch (error) {
      pending.textContent = 'I can’t reach the assistant right now. Please try again shortly or open Help & Support.';
      pending.classList.remove('nh-da-message--pending');
    } finally {
      sendButton.disabled = false;
      log.scrollTop = log.scrollHeight;
      input.focus();
    }
  }

  form.addEventListener('submit', event => { event.preventDefault(); send(input.value); });
  root.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => send(button.dataset.prompt)));
})();
