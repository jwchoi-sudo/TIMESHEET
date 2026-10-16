(function calendarForm() {
  var form = document.getElementById('calendar-form');
  if (!form) return;

  function selectedProjectName() {
    var project = form.querySelector('[name="projectCode"]');
    var option = project.options[project.selectedIndex];
    return option && option.getAttribute('data-name') ? option.getAttribute('data-name') : '';
  }

  function currentTitle() {
    var client = form.querySelector('[name="clientAlias"]').value;
    var projectName = selectedProjectName();
    var people = Array.prototype.map.call(
      form.querySelectorAll('[name="employees"]:checked'),
      function (input) { return input.getAttribute('data-alias') || input.value; },
    );
    var title = client && projectName ? client + ' ' + projectName : 'Client Project (initials)';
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

  function paintColor() {
    var chosen = form.querySelector('[name="color"]:checked');
    var key = chosen ? chosen.value : 'basil';
    Array.prototype.forEach.call(form.querySelectorAll('.calendar-tick'), function (tick) {
      tick.className = 'calendar-tick cal-' + key;
    });
  }

  function refreshMarks() {
    var title = currentTitle();
    var selected = selectedDates();
    var node = document.getElementById('schedule-title');
    if (node) node.textContent = title;
    Array.prototype.forEach.call(form.querySelectorAll('.calendar-day[data-iso]'), function (day) {
      var iso = day.getAttribute('data-iso');
      var label = day.querySelector('.calendar-mark-title');
      if (!label) return;
      label.textContent = selected[iso] && !selected[shiftDay(iso, -1)] ? title : '';
    });
    paintColor();
  }

  form.addEventListener('change', refreshMarks);

  Array.prototype.forEach.call(document.querySelectorAll('[data-calendar-month]'), function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      var url = new URL(link.href, window.location.origin);
      var data = new FormData(form);
      ['clientAlias', 'projectCode', 'color'].forEach(function (name) {
        var value = data.get(name);
        if (value) url.searchParams.set(name, value);
      });
      data.getAll('employees').forEach(function (value) {
        url.searchParams.append('employees', value);
      });
      data.getAll('dates').forEach(function (value) {
        url.searchParams.append('dates', value);
      });
      data.getAll('colorKey').forEach(function (value) {
        url.searchParams.append('colorKey', value);
      });
      data.getAll('colorName').forEach(function (value) {
        url.searchParams.append('colorName', value);
      });
      window.location = url.toString();
    });
  });
}());
