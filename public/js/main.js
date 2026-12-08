/* Tulivu SACCO — shared public-site behaviour (vanilla JS) */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    /* ---------- Mobile navigation ---------- */
    var toggle = document.querySelector('.nav-toggle');
    var nav = document.querySelector('.nav');
    if (toggle && nav) {
      toggle.addEventListener('click', function () {
        var open = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      nav.querySelectorAll('a').forEach(function (link) {
        link.addEventListener('click', function () {
          nav.classList.remove('open');
          toggle.setAttribute('aria-expanded', 'false');
        });
      });
    }

    /* ---------- Auto year in footer ---------- */
    var yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    /* ---------- Marketing tracking events (Facebook acquisition) ---------- */
    function trackMarketingEvent(eventType, payload) {
      try {
        if (window.__tulivuMarketingTracked && window.__tulivuMarketingTracked[eventType + '-' + location.pathname]) {
          return; // one event per page per type
        }
        if (!window.__tulivuMarketingTracked) window.__tulivuMarketingTracked = {};
        var key = eventType + '-' + location.pathname;
        if (window.__tulivuMarketingTracked[key]) return;
        window.__tulivuMarketingTracked[key] = true;
        var body = {
          source: 'facebook',
          fbEventId: (window.FB_DATA && window.FB_DATA.eventID) || ('TULIVU_' + eventType + '_' + location.pathname + '_' + Date.now()),
          eventType: eventType,
          payload: payload || {}
        };
        if (window.FB_DATA && window.FB_DATA.campaignId) body.fbCampaignId = window.FB_DATA.campaignId;
        if (window.FB_DATA && window.FB_DATA.visitorId) body.visitorId = window.FB_DATA.visitorId;
        var xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/v1/marketing/events', true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.onreadystatechange = function () {
          if (xhr.readyState === 4) {
            try { JSON.parse(xhr.responseText); } catch (e) { /* noop */ }
          }
        };
        xhr.send(JSON.stringify(body));
      } catch (e) { /* analytics must never break the page */ }
    }

    function trackPageView() {
      var key = 'PageView-' + location.pathname;
      if (window.__tulivuMarketingTracked && window.__tulivuMarketingTracked[key]) return;
      if (window.__tulivuMarketingTracked) window.__tulivuMarketingTracked[key] = true;
      trackMarketingEvent('PageView', {});
    }

    function trackViewContent(path) {
      trackMarketingEvent('ViewContent', { path: path });
    }

    function trackInitiateCheckout(path) {
      trackMarketingEvent('InitiateCheckout', { path: path });
    }

    trackPageView();
    if (document.body && document.body.dataset && document.body.dataset.page) {
      trackViewContent(document.body.dataset.page);
    }
    var checkoutIntent = document.querySelector('[data-checkout-event]');
    if (checkoutIntent) {
      checkoutIntent.addEventListener('click', function () {
        trackInitiateCheckout(document.body.dataset ? document.body.dataset.page || location.pathname : location.pathname);
      });
    }

    /* ---------- Smooth anchor scrolling ---------- */
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href');
        if (id && id.length > 1) {
          var target = document.querySelector(id);
          if (target) {
            e.preventDefault();
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      });
    });

    /* ---------- Share calculator (public site) ---------- */
    var calcAmount = document.getElementById('calc-amount');
    var calcResult = document.getElementById('calc-result');
    var calcResultLabel = document.getElementById('calc-result-label');
    if (calcAmount && calcResult) {
      var SHARE_PRICE = 0.50;
      function updateShares() {
        var amount = parseFloat(calcAmount.value);
        if (isNaN(amount) || amount < 0) {
          calcResult.textContent = '0';
          calcResultLabel.textContent = 'shares';
          return;
        }
        var shares = Math.floor(amount / SHARE_PRICE);
        calcResult.textContent = shares;
        calcResultLabel.textContent = 'shares · KSh ' + (amount || 0).toFixed(2);
      }
      calcAmount.addEventListener('input', updateShares);
      updateShares();
    }

    /* ---------- Share purchase: M-Pesa STK Push (member area) ---------- */
    var stkPushBtn = document.getElementById('share-stk-push');
    if (stkPushBtn) {
      stkPushBtn.addEventListener('click', async function () {
        var amountEl = document.getElementById('share-amount');
        var phoneEl = document.getElementById('share-phone');
        var amount = parseFloat(amountEl && amountEl.value);
        var phone = phoneEl && phoneEl.value;
        if (!amount || amount < 100) { alert('Enter a valid amount (minimum KSh 100).'); return; }
        stkPushBtn.disabled = true;
        try {
          var res = await fetch('/api/v1/payments/mpesa/stk-push', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone, amount, memberId: null })
          });
          var data = await res.json();
          alert('STK Push initiated: ' + (data.checkoutRequestId || data.paymentRef || data.status || 'unknown'));
        } catch (e) {
          alert('Payment initiation failed. Please try again.');
        } finally { stkPushBtn.disabled = false; }
      });
    }

    /* ---------- Share calculator on buy page ---------- */
    var shareAmount = document.getElementById('share-amount');
    var shareResult = document.getElementById('share-shares');
    var shareResultLabel = document.getElementById('share-shares-label');
    if (shareAmount && shareResult) {
      var SHARE_PRICE = 0.50;
      function updateSharePurchaseCalc() {
        var amount = parseFloat(shareAmount.value);
        if (isNaN(amount) || amount < 0) { shareResult.textContent = '0'; shareResultLabel.textContent = 'shares'; return; }
        var shares = Math.floor(amount / SHARE_PRICE);
        shareResult.textContent = shares;
        shareResultLabel.textContent = 'shares · KSh ' + (amount || 0).toFixed(2);
      }
      shareAmount.addEventListener('input', updateSharePurchaseCalc);
      updateSharePurchaseCalc();
    }

    /* ---------- Indicative loan calculator (public site) ---------- */
    var loanAmount = document.getElementById('loan-amount');
    var loanTenure = document.getElementById('loan-tenure');
    var loanResult = document.getElementById('loan-result');
    var loanResultSub = document.getElementById('loan-result-sub');
    var loanCalcBtn = document.getElementById('loan-calc-btn');

    function formatKes(value) {
      return 'KSh ' + Math.round(value).toLocaleString('en-KE');
    }

    function runIndicativeLoanCalc() {
      if (!loanAmount || !loanResult) return;
      var amount = parseFloat(loanAmount.value);
      if (isNaN(amount) || amount <= 0) {
        loanResult.textContent = 'KSh 0';
        loanResultSub.textContent = 'Enter a valid amount.';
        return;
      }
      // Indicative demo calculation: share-based limit (150% of share capital) vs affordability.
      // Replace with real engine output once member-level assessment APIs are live.
      var shares = amount / 0.50;
      var shareBasedLimit = shares * 0.50 * 1.5; // indicative LTV
      var monthlyIncome = 80000;
      var monthlyObligations = 20000;
      var monthlyCapacity = Math.max(0, (monthlyIncome * 0.33) - monthlyObligations);
      var affordabilityLimit = monthlyCapacity * (parseInt(loanTenure && loanTenure.value, 10) || 12);
      var indicative = Math.min(shareBasedLimit, affordabilityLimit);
      loanResult.textContent = formatKes(indicative);
      loanResultSub.textContent = formatKes(amount) + ' requested · tenure ' + (loanTenure ? loanTenure.value : 12) + ' months · indicative only';
    }

    if (loanCalcBtn) loanCalcBtn.addEventListener('click', runIndicativeLoanCalc);
    if (loanAmount) loanAmount.addEventListener('input', runIndicativeLoanCalc);
    runIndicativeLoanCalc();

    /* ---------- Loan application submission ---------- */
    var loanApplyForm = document.getElementById('loan-apply-form');
    if (loanApplyForm) {
      loanApplyForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var purposeEl = document.getElementById('loan-purpose');
        var amountEl = document.getElementById('loan-amount');
        var descEl = document.getElementById('loan-description');
        var purpose = purposeEl ? purposeEl.value : '';
        var amount = parseFloat(amountEl && amountEl.value);
        var description = descEl ? descEl.value : '';
        if (!purpose || !amount || amount < 1000) { alert('Select a purpose and enter a valid amount (minimum KSh 1,000).'); return; }
        var btn = loanApplyForm.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;
        try {
          var res = await fetch('/api/v1/loans/applications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ purpose: purpose, amount: amount, description: description })
          });
          var data = await res.json().catch(function () { return {}; });
          var msgEl = document.getElementById('loan-apply-msg');
          if (msgEl) {
            msgEl.textContent = res.ok ? 'Application submitted successfully (status: ' + (data.status || 'submitted') + ').' : 'Application could not be submitted. ' + (data.error && data.error.message ? data.error.message : '');
            msgEl.style.color = res.ok ? 'var(--success-700)' : 'var(--danger-700)';
          } else { alert('Application submitted: ' + JSON.stringify(data)); }
        } catch (err) {
          if (btn) btn.disabled = false;
          alert('Loan application submission failed. Please try again.');
        }
        if (btn) btn.disabled = false;
      });
    }
  });
})();
