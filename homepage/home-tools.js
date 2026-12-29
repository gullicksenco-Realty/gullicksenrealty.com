(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const services = document.querySelector('.services');
  const tabs = Array.from(services.querySelectorAll('[role="tab"]'));
  const useTab = (tab, reveal) => {
    for (const item of tabs) {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
      byId(item.getAttribute('aria-controls')).hidden = !selected;
    }
    if (reveal) {
      const box = services.getBoundingClientRect();
      if (box.bottom > window.innerHeight || box.top < 0) {
        services.scrollIntoView({ block: box.height > window.innerHeight ? 'start' : 'nearest' });
      }
    }
  };

  function followHash() {
    const tab = tabs.find(item => '#' + item.id === location.hash);
    if (tab) useTab(tab, false);
    if (!location.hash) useTab(tabs[0], false);
  }
  followHash();
  window.addEventListener('hashchange', followHash);
  for (const tab of tabs) {
    const activate = () => {
      if (location.hash !== '#' + tab.id) history.pushState(null, '', '#' + tab.id);
      useTab(tab, true);
    };
    tab.addEventListener('click', activate);
    tab.addEventListener('keydown', event => {
      const index = tabs.indexOf(tab);
      const next = {
        ArrowRight: (index + 1) % tabs.length,
        ArrowLeft: (index - 1 + tabs.length) % tabs.length,
        Home: 0,
        End: tabs.length - 1
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].focus({ preventScroll: true });
      tabs[next].click();
    });
  }

  // Send only the public search criteria to Georgia MLS. A blank area means Cherokee County.
  const search = byId('mls');
  const area = byId('location');
  const param = byId('location-param');
  const note = byId('results-note');
  const defaultNote = note.textContent;
  const cityName = /^[a-z][a-z .’'-]*$/i;
  const isZip = value => /^\d{5}$/.test(value);
  const stripState = value => value.trim().replace(/(?:,\s*|\s+)(GA|Georgia)$/i, '').trim();
  function updateArea() {
    const place = stripState(area.value) || 'Cherokee County';
    const isCounty = /\s+county$/i.test(place);
    const value = place.replace(/\s+county$/i, '');
    const valid = isZip(place) || (cityName.test(value) && value.length > 1);
    area.setCustomValidity(valid ? '' : 'Enter a Georgia city, county or five-digit ZIP code.');
    param.name = isZip(place) ? 'zip' : isCounty || /^bridgemill$/i.test(place) ? 'cnty' : 'city';
    param.value = /^bridgemill$/i.test(place) ? 'Cherokee' : value;
    note.textContent = valid ? 'Active listings for ' + place + ' open on Georgia MLS in a new tab.' :
      'Try Canton, Cherokee County or 30189.';
  }
  area.addEventListener('input', updateArea);
  search.addEventListener('submit', event => {
    updateArea();
    if (!search.reportValidity()) event.preventDefault();
  });
  search.addEventListener('formdata', event => {
    const data = event.formData;
    if (/^bridgemill$/i.test(stripState(area.value))) data.set('subd', 'BridgeMill');
    for (const key of ['lph', 'beds', 'bath']) if (!data.get(key)) data.delete(key);
  });
  search.addEventListener('reset', () => {
    area.setCustomValidity('');
    note.textContent = defaultNote;
    param.name = 'cnty';
    param.value = 'Cherokee';
  });
  window.addEventListener('pageshow', updateArea);

  // Keep details local until the visitor confirms the reviewed request.
  const request = byId('value-request');
  const review = byId('review');
  const town = byId('town');
  const send = byId('send');
  const result = byId('request-status');
  const sent = byId('sent');
  const hint = result.textContent;
  const value = id => byId(id).value.trim();
  let reviewed = null;
  function checkTown() {
    const place = stripState(town.value);
    town.setCustomValidity(isZip(place) || (cityName.test(place) && place.length > 1)
      ? '' : 'Enter a city or five-digit ZIP code.');
  }
  town.addEventListener('input', checkTown);
  request.addEventListener('submit', event => {
    event.preventDefault();
    checkTown();
    if (!request.reportValidity()) return;
    if (send.disabled || request.hidden || byId('botcheck').checked) return;
    result.textContent = hint;
    reviewed = {
      name: value('owner'),
      email: value('reply'),
      property: value('address') + ', ' + value('town'),
      details: value('notes')
    };
    byId('summary-property').textContent = reviewed.property;
    byId('summary-contact').textContent = reviewed.name + ' · ' + reviewed.email;
    byId('summary-notes').textContent = reviewed.details || 'No additional details';
    request.hidden = true;
    review.hidden = false;
    review.querySelector('h3').focus({ preventScroll: true });
    review.scrollIntoView({ block: 'nearest' });
  });
  request.addEventListener('reset', () => {
    reviewed = null;
    town.setCustomValidity('');
    for (const row of review.querySelectorAll('dd')) row.textContent = '';
  });
  function showForm() {
    reviewed = null;
    sent.hidden = true;
    review.hidden = true;
    request.hidden = false;
    byId('address').focus({ preventScroll: true });
    request.scrollIntoView({ block: 'nearest' });
  }
  byId('edit').addEventListener('click', showForm);
  byId('clear').addEventListener('click', () => {
    request.reset();
    showForm();
  });
  byId('again').addEventListener('click', showForm);

  // Same public form destination as the existing contact page.
  send.addEventListener('click', async () => {
    if (!reviewed || review.hidden || send.disabled || byId('botcheck').checked) return;
    const actions = review.querySelectorAll('button');
    for (const button of actions) button.disabled = true;
    result.textContent = 'Sending your request…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        credentials: 'omit',
        signal: controller.signal,
        body: JSON.stringify({
          access_key: '3bcf8ab9-c9c7-44d3-a05a-9a5ad7bfd1f1',
          from_name: 'Gullicksen Realty Website',
          subject: 'Home valuation request from Gullicksen Realty',
          interest: 'market-analysis',
          name: reviewed.name,
          email: reviewed.email,
          message: ['Property address: ' + reviewed.property, reviewed.details].filter(Boolean).join('\n\n')
        })
      });
      if (!response.ok || (await response.json()).success !== true) throw new Error('Unconfirmed');
      request.reset();
      review.hidden = true;
      sent.hidden = false;
      sent.querySelector('h3').focus({ preventScroll: true });
      sent.scrollIntoView({ block: 'nearest' });
    } catch {
      result.textContent = 'We couldn’t confirm delivery. Your details are still here. Please call Mike at (470) 602-1110 to check before trying again.';
      result.scrollIntoView({ block: 'nearest' });
    } finally {
      clearTimeout(timer);
      for (const button of actions) button.disabled = false;
    }
  });
  request.querySelector('[type=submit]').disabled = false;
})();
