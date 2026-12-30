'use strict';

(function (window, document) {
  const API_BASE = window.NYUMBAHUB_API_BASE || '/api';
  const seekerRoles = { residential: 'tenant', commercial: 'commercial_seeker', student: 'student', stay: 'airbnb_guest', sale: 'buyer', viewing: 'tenant' };
  let property = null;
  let currentType = 'viewing';
  let currentBooking = null;
  let bookingPoll = null;
  let countdownTick = null;
  let paymentBusy = false;
  const $ = (id) => document.getElementById(id);
  const token = () => (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token')) || '';
  async function api(path, options) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options?.headers || {});
    if (token()) headers.Authorization = 'Bearer ' + token();
    const response = await fetch(API_BASE + path, Object.assign({}, options || {}, { headers }));
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || 'The request could not be completed.');
    return data;
  }
  function categoryType(value) {
    const text = String(value || '').toLowerCase();
    if (/sale|purchase|buy/.test(text)) return 'sale';
    if (/airbnb|stay|short/.test(text)) return 'stay';
    if (/student|hostel|crib/.test(text)) return 'student';
    if (/commercial|office|shop|warehouse/.test(text)) return 'commercial';
    return 'residential';
  }
  function propertyId() { return property?.electronicId || new URLSearchParams(location.search).get('id') || ''; }
  function getDate(id) { return $(id)?.value || ''; }
  function price(value) { return 'KSh ' + Math.round(Number(value || 0)).toLocaleString('en-KE'); }
  function insertUnitPicker() {
    if ($('bookingUnitGroup')) return;
    const anchor = $('viewingFields') || $('airbnbFields') || $('bookingTypeToggle');
    const group = document.createElement('div'); group.className = 'bk-group'; group.id = 'bookingUnitGroup';
    group.innerHTML = '<label for="bookingUnit">Choose an available unit</label><select id="bookingUnit" required><option value="">Choose a unit…</option></select><small id="bookingUnitHint">Each reservation holds the exact unit you select.</small>';
    anchor?.parentNode.insertBefore(group, anchor.nextSibling);
  }
  function makeTypeButtons() {
    const toggle = $('bookingTypeToggle');
    if (!toggle || !property) return;
    const type = categoryType(property.category || property.purpose || property.propertyType);
    const buttonSpecs = [{ type: 'viewing', text: 'Request a Viewing' }, { type, text: type === 'stay' ? 'Book a Stay' : type === 'sale' ? 'Request to Buy' : type === 'student' ? 'Reserve Student Housing' : type === 'commercial' ? 'Reserve Commercial Space' : 'Reserve This Home' }];
    toggle.replaceChildren();
    for (const spec of buttonSpecs) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'bk-type-btn'; button.dataset.nhBookingType = spec.type;
      if (spec.type === 'viewing') button.classList.add('active');
      const icon = document.createElement('span'); icon.setAttribute('aria-hidden', 'true'); icon.textContent = spec.type === 'viewing' ? '◉' : spec.type === 'stay' ? '⌂' : spec.type === 'sale' ? '⌂' : '▦';
      const label = document.createElement('span'); label.className = 'bk-type-btn__label'; label.textContent = spec.text;
      button.append(icon, label); toggle.appendChild(button);
    }
    toggle.style.gridTemplateColumns = 'repeat(' + buttonSpecs.length + ', minmax(0, 1fr))';
    toggle.addEventListener('click', (event) => {
      const button = event.target.closest('[data-nh-booking-type]');
      if (button) selectType(button.dataset.nhBookingType);
    });
    const requested = new URLSearchParams(location.search).get('bookingType') || new URLSearchParams(location.search).get('type');
    if (requested && (requested === type || requested === 'airbnb' && type === 'stay' || requested === 'crib' && type === 'student')) selectType(type);
  }
  function selectType(type) {
    currentType = type;
    document.querySelectorAll('#bookingTypeToggle [data-nh-booking-type]').forEach((button) => button.classList.toggle('active', button.dataset.nhBookingType === type));
    const isViewing = type === 'viewing';
    const isStay = type === 'stay';
    const isUnitBooking = !isViewing && type !== 'sale';
    $('viewingFields')?.classList.toggle('active', isViewing);
    $('airbnbFields')?.classList.toggle('active', isStay);
    const unitGroup = $('bookingUnitGroup');
    if (unitGroup) { unitGroup.style.display = isUnitBooking ? '' : 'none'; $('bookingUnit').required = isUnitBooking; }
    const title = document.querySelector('.bk-form-card__title');
    if (title) title.textContent = isViewing ? 'Request a Viewing' : type === 'sale' ? 'Request to Buy' : 'Reserve ' + (property?.title || 'Property');
    const sub = document.querySelector('.bk-form-card__sub');
    if (sub) sub.textContent = isViewing ? 'Viewings are free and do not reserve a unit or start a payment timer.' : 'Choose the exact unit and review the current terms before continuing.';
    const label = $('submitBtnLabel'); if (label) label.textContent = isViewing ? 'Request a Free Viewing' : type === 'sale' ? 'Continue with Purchase Request' : 'Request Reservation';
    $('submitBookingBtn')?.removeAttribute('disabled');
  }
  function fillUnits() {
    insertUnitPicker();
    const select = $('bookingUnit'); if (!select) return;
    select.replaceChildren(new Option('Choose a unit…', ''));
    const units = Array.isArray(property?.units) ? property.units : [];
    for (const unit of units) {
      const available = unit.status === 'available' && !unit.archived_at;
      const option = new Option((unit.label || unit.electronic_id) + (unit.monthly_rent ? ' · ' + price(unit.monthly_rent) + '/month' : '') + (available ? '' : ' · Unavailable'), unit.electronic_id);
      option.disabled = !available; select.appendChild(option);
    }
    const hint = $('bookingUnitHint');
    if (hint) hint.textContent = units.length ? 'Only currently available units can be reserved. NyumbaHub rechecks availability when you submit.' : 'This property has no bookable units yet. Contact the owner or choose another property.';
  }
  async function loadProperty() {
    const id = new URLSearchParams(location.search).get('id');
    if (!id) throw new Error('This booking page needs a property ID. Open it from a property listing.');
    const data = await api('/properties/' + encodeURIComponent(id));
    property = data.property || data.data;
    if (!property) throw new Error('This property could not be loaded.');
    if ($('propIdText')) $('propIdText').textContent = property.electronicId || property.id;
    if ($('propTitleText')) $('propTitleText').textContent = property.title || '';
    if ($('propCatText')) $('propCatText').textContent = [property.propertyType, property.category].filter(Boolean).join(' · ');
    const pType = categoryType(property.category || property.purpose || property.propertyType);
    const value = pType === 'sale' ? property.salePrice || property.price : pType === 'stay' ? property.nightlyPrice || property.price : property.monthlyRent || property.price;
    if ($('propPriceText')) { $('propPriceText').textContent = price(value) + (pType === 'stay' ? ' / night' : pType === 'sale' ? '' : ' / month'); }
    if ($('propLocText')) $('propLocText').textContent = property.location || [property.town, property.county].filter(Boolean).join(', ');
    window.__nhProperty = property;
    makeTypeButtons(); fillUnits();
  }
  function renderReceipt(booking, receipt) {
    if ($('rcBookingId')) $('rcBookingId').textContent = receipt?.receiptNumber || booking.electronic_id;
    if ($('rcPropId')) $('rcPropId').textContent = property?.electronicId || propertyId();
    if ($('rcPropName')) $('rcPropName').textContent = property?.title || '';
    if ($('rcTenantName')) $('rcTenantName').textContent = $('bkName')?.value || '';
    if ($('rcBookingType')) $('rcBookingType').textContent = booking.booking_type || currentType;
    if ($('rcDate')) $('rcDate').textContent = booking.checkin || booking.view_date || '—';
    if ($('rcTime')) $('rcTime').textContent = booking.view_time || '—';
    if ($('rcGenerated')) $('rcGenerated').textContent = new Date().toLocaleString();
    if ($('rcTxnRef')) $('rcTxnRef').textContent = 'Booking receipt only — not payment proof';
    const paymentBox = document.querySelector('.bk-receipt-payment');
    if (paymentBox) paymentBox.innerHTML = '<div class="bk-receipt-note">This receipt confirms NyumbaHub recorded the booking request. It is not proof of payment. A separate payment receipt is issued only after the payment provider confirms funds.</div>';
    $('receiptModalOverlay')?.classList.add('open', 'show');
  }
  function setStatus(text) { const label = $('bookedStatusLabel'); if (label) label.textContent = text; }
  function showPayButton(show) {
    let button = $('bookingPayButton');
    if (!button) {
      button = document.createElement('button'); button.type = 'button'; button.id = 'bookingPayButton'; button.className = 'bk-btn-primary';
      const panel = $('stateBooked'); panel?.appendChild(button);
      button.addEventListener('click', beginPayment);
    }
    button.style.display = show ? '' : 'none';
  }
  function renderBooking(booking) {
    currentBooking = booking;
    $('statusPanel')?.classList.add('show');
    const isTimerType = ['residential', 'commercial', 'student', 'stay'].includes(booking.booking_type);
    const reservation = booking.reservation || {};
    const expires = reservation.expiresAt || booking.reservation_expires_at || booking.reserved_until;
    const paymentDone = booking.payment_status === 'success';
    if (booking.booking_type === 'viewing') {
      setStatus(booking.status === 'confirmed' ? 'Viewing confirmed' : 'Viewing request sent');
      if ($('timerLabel')) $('timerLabel').textContent = 'Viewing request';
      if ($('timerDesc')) $('timerDesc').textContent = 'Viewings are free. A viewing does not lock a unit or start the 48-hour payment deadline.';
      ['timerHours', 'timerMinutes', 'timerSeconds'].forEach((id) => { if ($(id)) $(id).textContent = '—'; });
      showPayButton(false); return;
    }
    if (booking.status === 'pending_owner') {
      setStatus('Waiting for owner approval');
      if ($('timerLabel')) $('timerLabel').textContent = 'No payment deadline yet';
      if ($('timerDesc')) $('timerDesc').textContent = 'The 48-hour deadline starts only after the owner approves and NyumbaHub locks this unit or the selected stay dates.';
      ['timerHours', 'timerMinutes', 'timerSeconds'].forEach((id) => { if ($(id)) $(id).textContent = '—'; });
      showPayButton(false); return;
    }
    if (paymentDone) {
      const review = booking.payment_reconciliation === 'manual_review';
      setStatus(review ? 'Payment received; reconciliation in progress' : 'Payment verified; booking confirmed');
      if ($('timerLabel')) $('timerLabel').textContent = review ? 'Payment under review' : 'Payment confirmed';
      if ($('timerDesc')) $('timerDesc').textContent = review ? 'The provider confirmed payment. NyumbaHub is reviewing it before confirming the booking or releasing inventory.' : 'The provider has confirmed payment. A separate payment receipt is available in your account.';
      showPayButton(false); return;
    }
    if (booking.status === 'expired' || booking.status === 'cancelled' || booking.status === 'rejected') {
      setStatus('Reservation ' + booking.status);
      if ($('timerLabel')) $('timerLabel').textContent = 'Reservation closed';
      if ($('timerDesc')) $('timerDesc').textContent = booking.reconciliation_required ? 'A payment response is being checked before the selected unit or dates are released.' : 'This reservation is closed. Ask the owner to submit a new request if the property is still available.';
      showPayButton(false); return;
    }
    if (isTimerType && expires) {
      const seconds = Math.max(0, Math.ceil((new Date(expires).getTime() - Date.now()) / 1000));
      if ($('timerHours')) $('timerHours').textContent = String(Math.floor(seconds / 3600)).padStart(2, '0');
      if ($('timerMinutes')) $('timerMinutes').textContent = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
      if ($('timerSeconds')) $('timerSeconds').textContent = String(seconds % 60).padStart(2, '0');
      if ($('timerLabel')) $('timerLabel').textContent = seconds ? 'Time left to pay' : 'Payment deadline reached';
      if ($('timerDesc')) $('timerDesc').textContent = seconds ? 'This deadline began when NyumbaHub locked your selected inventory. Payment must be verified by the provider before it expires.' : 'The reservation is expiring. A pending provider response must be reconciled before inventory is released.';
      setStatus(booking.status === 'payment_pending' ? 'Payment request pending' : 'Unit or dates temporarily reserved');
      showPayButton(seconds > 0 && booking.payment_status !== 'pending');
      const button = $('bookingPayButton'); if (button) button.textContent = 'Pay ' + price(booking.amount_due) + ' securely';
      return;
    }
    setStatus(booking.status === 'confirmed' ? 'Booking confirmed' : 'Booking request received');
    if ($('timerLabel')) $('timerLabel').textContent = 'No 48-hour timer';
    if ($('timerDesc')) $('timerDesc').textContent = 'Property sales do not use the 48-hour reservation deadline. NyumbaHub will show the required purchase payment here when the request is approved.';
    showPayButton(booking.status === 'payment_pending' && booking.payment_status !== 'pending');
    const button = $('bookingPayButton'); if (button) button.textContent = 'Continue with purchase payment';
  }
  async function refreshBooking() {
    if (!currentBooking?.electronic_id) return;
    try { const data = await api('/bookings/' + encodeURIComponent(currentBooking.electronic_id)); renderBooking(data.booking); }
    catch (error) { console.warn('[booking] status refresh failed', error.message); }
  }
  function watchBooking(booking) {
    currentBooking = booking; renderBooking(booking);
    clearInterval(bookingPoll); clearInterval(countdownTick);
    bookingPoll = setInterval(refreshBooking, 8000);
    countdownTick = setInterval(() => currentBooking && renderBooking(currentBooking), 1000);
  }
  async function beginPayment() {
    if (!currentBooking || paymentBusy) return;
    const amount = Number(currentBooking.amount_due || 0);
    if (amount < 1) { alert('NyumbaHub could not calculate the required payment. Contact support before proceeding.'); return; }
    if (!window.NHPay?.open) { alert('Secure checkout is unavailable. Please refresh and try again.'); return; }
    paymentBusy = true;
    try {
      await window.NHPay.open({
        purpose: currentBooking.booking_type === 'stay' ? 'stay' : currentBooking.booking_type === 'sale' ? 'purchase' : 'first_month_rent',
        label: (property?.title || 'NyumbaHub property') + ' · ' + currentBooking.electronic_id,
        amount, phone: $('bkPhone')?.value || '', payerRole: seekerRoles[currentBooking.booking_type] || 'tenant',
        bookingId: currentBooking.electronic_id, propertyId: propertyId(),
        onSuccess: async () => { await refreshBooking(); alert('Payment verified by the provider. Your booking status has been updated.'); },
        onReview: async () => { await refreshBooking(); alert('The provider confirmed payment. NyumbaHub is reconciling it before the booking is confirmed.'); },
        onPending: async () => { await refreshBooking(); alert('Payment is still awaiting the provider response. Your existing deadline has not been reset.'); },
        onFail: (result) => { if (result?.resultDesc) alert(result.resultDesc); },
      });
    } catch (error) { alert(error.message); }
    finally { paymentBusy = false; }
  }
  async function submitBooking(event) {
    event.preventDefault();
    if (!token()) { alert('Please log in before booking.'); location.href = 'login.html'; return; }
    if (!property) { alert('The property details have not finished loading. Please try again.'); return; }
    const isViewing = currentType === 'viewing';
    const role = seekerRoles[currentType] || 'tenant';
    if (currentType !== 'viewing' && currentType !== 'sale' && !$('bookingUnit')?.value) { alert('Choose an available unit before continuing.'); return; }
    if (currentType === 'stay' && (!getDate('bkCheckin') || !getDate('bkCheckout') || getDate('bkCheckout') <= getDate('bkCheckin'))) { alert('Choose valid check-in and check-out dates.'); return; }
    if (isViewing && !getDate('bkViewDate')) { alert('Choose a viewing date.'); return; }
    let agreements;
    try { agreements = await window.NHAgreements.review({ activity: isViewing ? 'viewing' : 'booking', role, propertyId: propertyId() }); }
    catch (error) { alert(error.message); return; }
    if (!agreements) return;
    const button = $('submitBookingBtn'); const oldText = $('submitBtnLabel')?.textContent || 'Continue';
    if (button) button.disabled = true;
    if ($('submitBtnLabel')) $('submitBtnLabel').textContent = 'Submitting…';
    try {
      const data = await api('/bookings', { method: 'POST', body: JSON.stringify({
        propertyId: propertyId(), bookingType: currentType, unitId: currentType !== 'viewing' && currentType !== 'sale' ? $('bookingUnit').value : null,
        name: $('bkName')?.value, idNumber: $('bkIdNumber')?.value, phone: $('bkPhone')?.value, email: $('bkEmail')?.value,
        viewDate: isViewing ? getDate('bkViewDate') : null, viewTime: isViewing ? $('bkViewTime')?.value : null,
        checkin: currentType === 'stay' ? getDate('bkCheckin') : null, checkout: currentType === 'stay' ? getDate('bkCheckout') : null,
        guests: $('bkGuests')?.value, emergencyContact: $('bkEmergency')?.value, specialRequests: $('bkRequests')?.value, agreements,
      }) });
      const booking = data.booking; renderReceipt(booking, data.bookingReceipt); watchBooking(booking);
      $('statusPanel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (booking.status === 'temporarily_reserved' || booking.status === 'payment_pending') setTimeout(beginPayment, 350);
    } catch (error) { alert(error.message); }
    finally { if (button) button.disabled = false; if ($('submitBtnLabel')) $('submitBtnLabel').textContent = oldText; }
  }
  document.addEventListener('DOMContentLoaded', async () => {
    const termsBox = $('termsBox');
    if (termsBox) termsBox.innerHTML = '<strong>Agreement required</strong><p style="margin:.4rem 0 0">NyumbaHub will show the current role-specific terms before you submit. You must review them, tick the agreement box and press “AGREE AND PROCEED”.</p><a href="terms.html" target="_blank" rel="noopener">Read Terms and Conditions</a> · <a href="refunds.html" target="_blank" rel="noopener">Refund Policy</a>';
    $('submitBookingBtn')?.removeAttribute('disabled');
    const today = new Date().toISOString().slice(0, 10);
    if ($('bkViewDate')) $('bkViewDate').min = today;
    if ($('bkCheckin')) $('bkCheckin').min = today;
    $('bookingForm')?.addEventListener('submit', submitBooking);
    $('confirmArrivalBtn')?.remove();
    $('resetFormBtn')?.addEventListener('click', () => $('bookingForm')?.reset());
    $('cancelFormBtn')?.addEventListener('click', () => { location.href = 'property.html?id=' + encodeURIComponent(propertyId()); });
    $('reportForm')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      try { await api('/reports/listing', { method: 'POST', body: JSON.stringify({ propertyId: $('reportPropId')?.value, reason: 'viewing_fee', details: $('reportDetails')?.value }) }); alert('Report submitted. Thank you.'); $('reportModalOverlay')?.classList.remove('open', 'show'); }
      catch (error) { alert(error.message); }
    });
    try { await loadProperty(); }
    catch (error) { const sub = document.querySelector('.bk-form-card__sub'); if (sub) sub.textContent = error.message; }
  });
})(window, document);