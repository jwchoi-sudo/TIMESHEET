(function () {
  function isConnected(mark) {
    return mark.classList.contains('is-continues')
      || mark.classList.contains('is-continued')
      || mark.classList.contains('is-edge-left')
      || mark.classList.contains('is-edge-right');
  }

  function find(parent, index) {
    var root = index;
    while (parent[root] !== root) root = parent[root];
    return root;
  }

  function groupsForLane(columns, lane) {
    var parent = [0, 1, 2, 3, 4, 5, 6];
    var day;
    var lower;
    for (day = 0; day < columns.length; day += 1) {
      for (lower = lane; lower < columns[day].length; lower += 1) {
        var mark = columns[day][lower];
        var next = columns[day + 1] && columns[day + 1][lower];
        if (!mark || !next || !isConnected(mark) || !isConnected(next)) continue;
        if (mark.getAttribute('aria-label') !== next.getAttribute('aria-label')) continue;
        parent[find(parent, day)] = find(parent, day + 1);
      }
    }
    var grouped = {};
    for (day = 0; day < columns.length; day += 1) {
      var root = find(parent, day);
      if (!grouped[root]) grouped[root] = [];
      grouped[root].push(day);
    }
    return Object.keys(grouped).map(function (key) { return grouped[key]; }).filter(function (days) {
      return days.length > 1;
    });
  }

  function alignWeek(week) {
    var columns = week.map(function (day) {
      return Array.prototype.slice.call(day.querySelectorAll('.calendar-mark'));
    });
    columns.forEach(function (marks) {
      marks.forEach(function (mark) { mark.style.height = ''; });
    });
    var laneCount = columns.reduce(function (max, marks) {
      return Math.max(max, marks.length);
    }, 0);
    var lane;
    for (lane = 0; lane < laneCount; lane += 1) {
      groupsForLane(columns, lane).forEach(function (indexes) {
        var marks = indexes.map(function (index) { return columns[index][lane]; }).filter(Boolean);
        var tallest = 0;
        marks.forEach(function (mark) {
          tallest = Math.max(tallest, mark.getBoundingClientRect().height);
        });
        marks.forEach(function (mark) {
          mark.style.height = tallest + 'px';
        });
      });
    }
  }

  function alignCalendarLanes() {
    var days = Array.prototype.slice.call(document.querySelectorAll('.calendar-grid .calendar-day'));
    if (!days.length || days[0].offsetParent === null) return;
    var start;
    for (start = 0; start < days.length; start += 7) alignWeek(days.slice(start, start + 7));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', alignCalendarLanes);
  else alignCalendarLanes();
  window.addEventListener('resize', alignCalendarLanes);
}());
