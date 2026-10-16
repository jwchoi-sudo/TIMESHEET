(function calendarForm() {
  var form = document.getElementById('calendar-form');
  if (!form) return;

  function selectedWork() {
    var work = form.querySelector('[name="work"]');
    return work && work.value ? work.value : '';
  }

  function noticeText() {
    var input = form.querySelector('[name="notice"]');
    return input ? input.value.replace(/\s+/g, ' ').trim() : '';
  }

  function checkedPeople() {
    return Array.prototype.map.call(
      form.querySelectorAll('[name="employees"]:checked'),
      function (input) {
        return {
          code: input.value,
          alias: input.getAttribute('data-alias') || input.value,
          color: input.getAttribute('data-color') || '',
        };
      },
    );
  }

  function orderedPeople(people) {
    var lead = form.querySelector('[name="inCharge"]');
    var leadCode = lead ? lead.value : '';
    var head = [];
    var middle = [];
    var tail = [];
    people.forEach(function (person) {
      if (person.code === leadCode) head.push(person);
      else if (String(person.alias).toUpperCase() === 'SJH') tail.push(person);
      else middle.push(person);
    });
    return head.concat(middle, tail);
  }

  function currentTitle() {
    var notice = noticeText();
    if (notice) return notice;
    var client = form.querySelector('[name="clientAlias"]').value;
    var work = selectedWork();
    var people = orderedPeople(checkedPeople()).map(function (person) { return person.alias; });
    if (!client && people.length === 0) return work || '업무';
    var title = client && work ? client + ' ' + work : 'Client 업무 (initials)';
    if (people.length) title += ' (' + people.join(', ') + ')';
    return title;
  }

  function shiftDay(iso, delta) {
    var parts = iso.split('-');
    var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    date.setUTCDate(date.getUTCDate() + delta);
    var month = String(date.getUTCMonth() + 1);
    var day = String(date.getUTCDate());
    if (month.length < 2) month = '0' + month;
    if (day.length < 2) day = '0' + day;
    return date.getUTCFullYear() + '-' + month + '-' + day;
  }

  function selectedDates() {
    var selected = {};
    Array.prototype.forEach.call(form.querySelectorAll('input[name="dates"]'), function (input) {
      if (input.type === 'hidden' || input.checked) selected[input.value] = true;
    });
    return selected;
  }

  function inChargeColor() {
    var lead = form.querySelector('[name="inCharge"]');
    if (!lead || !lead.value) return '';
    var box = form.querySelector('[name="employees"][value="' + lead.value + '"]');
    return box ? (box.getAttribute('data-color') || '') : '';
  }

  function paintColor() {
    var client = form.querySelector('[name="clientAlias"]').value;
    var key = noticeText() || (!client && checkedPeople().length === 0) ? 'notice' : inChargeColor();
    Array.prototype.forEach.call(form.querySelectorAll('.calendar-tick, .calendar-link'), function (node) {
      var kind = node.classList.contains('calendar-link') ? 'calendar-link' : 'calendar-tick';
      node.className = kind + (key ? ' cal-' + key : '');
    });
  }

  function syncInCharge() {
    var select = form.querySelector('[name="inCharge"]');
    if (!select) return;
    var previous = select.value;
    var people = checkedPeople();
    select.innerHTML = '';
    var placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Select in-charge';
    select.appendChild(placeholder);
    people.forEach(function (person) {
      var option = document.createElement('option');
      option.value = person.code;
      option.textContent = person.alias;
      option.setAttribute('data-color', person.color);
      select.appendChild(option);
    });
    var stillThere = people.some(function (person) { return person.code === previous; });
    select.value = stillThere ? previous : (people[0] ? people[0].code : '');
  }

  function refreshMarks() {
    var title = currentTitle();
    var selected = selectedDates();
    var node = document.getElementById('schedule-title');
    if (node) node.textContent = title;
    Array.prototype.forEach.call(form.querySelectorAll('.calendar-day[data-iso]'), function (day) {
      var iso = day.getAttribute('data-iso');
      var label = day.querySelector('.calendar-mark-title');
      var mark = day.querySelector('.calendar-mark');
      if (!label || !mark) return;
      var dow = new Date(iso + 'T12:00:00Z').getUTCDay();
      var hasPrev = selected[iso] && selected[shiftDay(iso, -1)];
      var hasNext = selected[iso] && selected[shiftDay(iso, 1)];
      var continued = !!(hasPrev && dow !== 0);
      var continues = !!(hasNext && dow !== 6);
      var edgeLeft = !!(hasPrev && dow === 0);
      var edgeRight = !!(hasNext && dow === 6);
      label.textContent = selected[iso] && !selected[shiftDay(iso, -1)] ? title : '';
      mark.classList.toggle('is-continued', continued);
      mark.classList.toggle('is-continues', continues);
      mark.classList.toggle('is-edge-left', edgeLeft);
      mark.classList.toggle('is-edge-right', edgeRight);
      mark.classList.toggle('is-single', !!(selected[iso] && !continues && !continued && !edgeLeft && !edgeRight));
    });
    paintColor();
    lockClientAndWork();
  }

  function lockClientAndWork() {
    var locked = !!noticeText();
    var client = form.querySelector('[name="clientAlias"]');
    var work = form.querySelector('[name="work"]');
    if (client) client.disabled = locked;
    if (work) work.disabled = locked;
    if (newWork) newWork.disabled = locked;
    if (addWork) addWork.disabled = locked;
    var clientField = document.getElementById('clientField');
    var workControls = document.getElementById('workControls');
    if (clientField) clientField.classList.toggle('is-locked', locked);
    if (workControls) workControls.classList.toggle('is-locked', locked);
  }

  var newWork = document.getElementById('newWork');
  var addWork = document.getElementById('addWork');

  function addWorkOption(name) {
    var select = form.querySelector('[name="work"]');
    if (!select || !name) return;
    var existing = Array.prototype.find.call(select.options, function (option) {
      return option.value === name;
    });
    if (!existing) {
      existing = document.createElement('option');
      existing.value = name;
      existing.textContent = name;
      select.appendChild(existing);
    }
    select.value = name;
    refreshMarks();
  }

  if (addWork && newWork) {
    addWork.addEventListener('click', function () {
      var name = newWork.value.replace(/\s+/g, ' ').trim();
      if (!name) return;
      addWorkOption(name);
      newWork.value = '';
      var token = form.querySelector('[name="_csrf"]');
      var body = new URLSearchParams();
      body.set('_csrf', token ? token.value : '');
      body.set('name', name);
      fetch('/calendar/works', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
    });
    newWork.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      addWork.click();
    });
  }

  var noticeInput = form.querySelector('[name="notice"]');
  if (noticeInput) {
    noticeInput.addEventListener('input', refreshMarks);
    noticeInput.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return;
      event.preventDefault();
    });
  }

  form.addEventListener('change', function (event) {
    if (!event.target || event.target.name !== 'inCharge') syncInCharge();
    refreshMarks();
  });
  syncInCharge();
  refreshMarks();

  Array.prototype.forEach.call(document.querySelectorAll('[data-calendar-month]'), function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      var url = new URL(link.href, window.location.origin);
      var data = new FormData(form);
      ['clientAlias', 'work', 'notice', 'inCharge'].forEach(function (name) {
        var field = form.querySelector('[name="' + name + '"]');
        if (field && field.value) url.searchParams.set(name, field.value);
      });
      data.getAll('employees').forEach(function (value) {
        url.searchParams.append('employees', value);
      });
      data.getAll('dates').forEach(function (value) {
        url.searchParams.append('dates', value);
      });
      window.location = url.toString();
    });
  });
}());
