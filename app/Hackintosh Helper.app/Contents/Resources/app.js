// Version 3 classic Macintosh look. The Task Manager alone is styled like Windows 7 Resource Monitor.
ObjC.import('Cocoa');

var ui = {};
function rgb(r, g, b) { return $.NSColor.colorWithCalibratedRedGreenBlueAlpha(r / 255, g / 255, b / 255, 1); }
function font(s, bold) {
  const f = $.NSFont.fontWithNameSize('Monaco', s - 1);
  return f.isNil() ? $.NSFont.userFixedPitchFontOfSize(s - 1) : f;
}
function box(p, x, y, w, h, color) {
  const b = $.NSBox.alloc.initWithFrame($.NSMakeRect(x, y, w, h));
  b.boxType = 4; b.titlePosition = 0; b.borderWidth = 0; b.cornerRadius = 0; b.fillColor = color;
  p.addSubview(b);
  return b;
}
// classic Macintosh box: black outline, and a hard drop shadow when raised
function outline(p, x, y, w, h, fill) {
  const b = box(p, x, y, w, h, fill);
  b.borderWidth = 2; b.borderColor = rgb(0, 0, 0);
  return b;
}
function bevel(p, x, y, w, h, sunken, fill) {
  if (!sunken) box(p, x + 3, y - 3, w, h, rgb(0, 0, 0));
  return outline(p, x, y, w, h, fill || rgb(255, 255, 255));
}
function label(p, text, x, y, w, h, size, bold, color) {
  const l = $.NSTextField.labelWithString(text);
  l.frame = $.NSMakeRect(x, y, w, h);
  l.font = font(size, bold);
  l.textColor = color || rgb(0, 0, 0);
  l.lineBreakMode = 4;
  p.addSubview(l);
  return l;
}
function button(p, title, x, y, w, h, tag, action, fill) {
  bevel(p, x, y, w, h, false, fill);
  const b = $.NSButton.alloc.initWithFrame($.NSMakeRect(x, y, w, h));
  b.bordered = false; b.title = title; b.font = font(12, false); b.tag = tag;
  b.target = ui.handler; b.action = action;
  p.addSubview(b);
  return b;
}
// pinstriped title bar with a name plate
function banner(p, y, w, text) {
  outline(p, 8, y, w - 16, 28, rgb(255, 255, 255));
  for (let i = 0; i < 6; i++) box(p, 16, y + 5 + i * 4, w - 32, 1, rgb(0, 0, 0));
  box(p, w / 2 - 120, y + 3, 240, 22, rgb(255, 255, 255));
  label(p, text, w / 2 - 120, y + 5, 240, 18, 14, false).alignment = $.NSTextAlignmentCenter;
}
function scroller(p, x, y, w, h) {
  bevel(p, x - 2, y - 2, w + 4, h + 4, true, rgb(255, 255, 255));
  const s = $.NSScrollView.alloc.initWithFrame($.NSMakeRect(x, y, w, h));
  s.hasVerticalScroller = true; s.scrollerStyle = 0; s.drawsBackground = true; s.backgroundColor = rgb(255, 255, 255);
  p.addSubview(s);
  return s;
}
function textArea(p, x, y, w, h) {
  const s = scroller(p, x, y, w, h);
  const t = $.NSTextView.alloc.initWithFrame($.NSMakeRect(0, 0, w - 18, h));
  t.editable = false; t.font = $.NSFont.userFixedPitchFontOfSize(11);
  t.textColor = rgb(0, 0, 0); t.backgroundColor = rgb(255, 255, 255);
  t.verticallyResizable = true; t.autoresizingMask = 2;
  s.documentView = t;
  return t;
}
function view(w, h) { return $.NSView.alloc.initWithFrame($.NSMakeRect(0, 0, w, h)); }
function window_(w, h, title, mask) {
  const win = $.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer($.NSMakeRect(0, 0, w, h), mask, 2, false);
  win.title = title;
  win.appearance = $.NSAppearance.appearanceNamed('NSAppearanceNameAqua');
  win.backgroundColor = rgb(219, 219, 219);
  return win;
}
function menus(app) {
  const bar = $.NSMenu.alloc.init;
  [['App', [['Quit', 'terminate:', 'q']]], ['Edit', [['Cut', 'cut:', 'x'], ['Copy', 'copy:', 'c'], ['Paste', 'paste:', 'v'], ['Select All', 'selectAll:', 'a']]]].forEach(function (m) {
    const top = $.NSMenuItem.alloc.init, sub = $.NSMenu.alloc.initWithTitle(m[0]);
    m[1].forEach(function (i) { sub.addItem($.NSMenuItem.alloc.initWithTitleActionKeyEquivalent(i[0], i[1], i[2])); });
    top.submenu = sub; bar.addItem(top);
  });
  app.mainMenu = bar;
}
function readFile(path) {
  let s = $.NSString.stringWithContentsOfFileEncodingError(path, 4, null);
  if (s.isNil()) s = $.NSString.stringWithContentsOfFileEncodingError(path, 30, null);
  return s.isNil() ? '' : s.js;
}

// ---------- dialogs used by the scripts: info, confirm, list, input, view ----------
function dialog(args) {
  const type = args[0], msg = args[1] || '', items = args.slice(2);
  const app = $.NSApplication.sharedApplication;
  app.setActivationPolicy($.NSApplicationActivationPolicyAccessory);
  menus(app);
  let answer = '', field = null;
  ObjC.registerSubclass({ name: 'HHDialog', methods: {
    'ok:': { types: ['void', ['id']], implementation: function (s) {
      const tag = Number(s.tag);
      answer = type === 'list' ? items[tag] : type === 'input' ? field.stringValue.js : 'Yes';
      app.stopModal;
    } },
    'no:': { types: ['void', ['id']], implementation: function () { answer = type === 'confirm' ? 'No' : ''; app.stopModal; } }
  } });
  ui.handler = $.HHDialog.alloc.init;
  const W = type === 'view' ? 720 : 520, H = type === 'view' ? 520 : type === 'list' ? 470 : type === 'input' ? 200 : 380;
  const win = window_(W, H, 'Hackintosh Helper', 1);
  const v = win.contentView;
  banner(v, H - 34, W, type === 'confirm' ? 'Please confirm' : type === 'list' ? 'Choose one' : 'Hackintosh Helper');
  if (type === 'list') {
    label(v, msg, 14, H - 70, W - 28, 30, 12).cell.wraps = true;
    const s = scroller(v, 14, 54, W - 28, H - 130);
    const height = Math.max(H - 130, items.length * 26);
    const doc = view(W - 46, height);
    items.forEach(function (t, i) {
      const b = button(doc, t, 2, height - (i + 1) * 26 + 1, W - 52, 24, i, 'ok:', rgb(255, 255, 255));
      b.alignment = 0;
    });
    s.documentView = doc;
    doc.scrollPoint($.NSMakePoint(0, height));
    button(v, 'Cancel', W - 114, 12, 100, 28, 0, 'no:');
  } else if (type === 'input') {
    label(v, msg, 14, H - 64, W - 28, 20, 12);
    bevel(v, 12, H - 108, W - 24, 30, true, rgb(255, 255, 255));
    field = $.NSTextField.alloc.initWithFrame($.NSMakeRect(16, H - 104, W - 32, 22));
    field.bordered = false; field.font = font(12); field.stringValue = items[0] || '';
    field.textColor = rgb(0, 0, 0); field.backgroundColor = rgb(255, 255, 255);
    v.addSubview(field);
    button(v, 'OK', W - 224, 12, 100, 28, 0, 'ok:');
    button(v, 'Cancel', W - 114, 12, 100, 28, 0, 'no:');
  } else {
    textArea(v, 14, 54, W - 28, H - 100).string = type === 'view' ? (readFile(msg) || 'Nothing to show.') : msg;
    if (type === 'confirm') {
      button(v, 'Yes', W - 224, 12, 100, 28, 0, 'ok:');
      button(v, 'No', W - 114, 12, 100, 28, 0, 'no:');
    } else button(v, 'OK', W - 114, 12, 100, 28, 0, 'ok:');
  }
  win.center;
  win.makeKeyAndOrderFront(null);
  app.activateIgnoringOtherApps(true);
  app.runModalForWindow(win);
  win.orderOut(null);
  return answer;
}

// ---------- main window ----------
function parseTools(text) {
  return text.split('\n').filter(function (l) { return l.indexOf('@@') > 0; }).map(function (l) {
    const p = l.split('@@');
    return { cat: p[0], kind: p[1], name: p[2], help: p[3], cmd: p[4], home: p[5] === 'home' };
  });
}
// empty search: the important tools; typing searches everything
function findTools(tools, q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return tools.filter(function (t) {
    if (!words.length) return t.home;
    const text = (t.name + ' ' + t.help + ' ' + t.cat).toLowerCase();
    return words.every(function (w) { return text.indexOf(w) >= 0; });
  });
}
function quote(s) { return "'" + String(s).replace(/'/g, "'\\''") + "'"; }

function main(res) {
  const me = Application.currentApplication();
  me.includeStandardAdditions = true;
  function sh(c) { try { return me.doShellScript(c); } catch (e) { return ''; } }
  const tmp = sh('printf %s "${TMPDIR:-/tmp}"').replace(/\/$/, '');
  const tools = parseTools(readFile(res + '/tools.txt'));
  const W = 980, H = 660, LW = 760, LX = (W - LW) / 2;

  const app = $.NSApplication.sharedApplication;
  app.setActivationPolicy($.NSApplicationActivationPolicyRegular);
  menus(app);
  let picked = null, detailPage, dName, dHelp, dWhat, dCmd, dRun, shown = [], task = null, taskName = '', ticks = 0;
  let listScroll, output, search, drive, toolsPage, resultPage, resultTitle;
  function show(page) { [toolsPage, resultPage, detailPage].forEach(function (p) { p.hidden = p !== page; }); }

  function result(title, text) { resultTitle.stringValue = title; output.string = text; show(resultPage); }
  function run(cmd, name) {
    if (task && task.isRunning) { result(taskName, 'Please wait, ' + taskName + ' is still running.'); return; }
    const out = tmp + '/hh-output.txt';
    task = $.NSTask.alloc.init;
    task.launchPath = '/bin/bash';
    task.arguments = $(['-c', '{ ' + cmd + '\n} </dev/null >' + quote(out) + ' 2>&1']);
    taskName = name;
    result(name, 'Working...');
    task.launch;
  }
  function open(t) {
    if (t.kind === 'efi') {
      const p = $.NSTask.alloc.init;
      p.launchPath = '/bin/bash';
      p.arguments = $([res + '/backend.sh', t.cmd]);
      p.launch;
    } else if (t.kind === 'see') {
      run(t.cmd, t.name);
    } else {
      if (dialog_('confirm', t.name + '\n\n' + t.help + '\n\nThis will run:\n' + t.cmd) !== 'Yes') return;
      const cmd = t.kind === 'admin'
        ? "osascript -e 'on run a' -e 'do shell script (item 1 of a) with administrator privileges' -e 'end run' " + quote(t.cmd)
        : t.cmd;
      run('{ ' + cmd + '; } && echo Done.', t.name);
    }
  }
  function dialog_(type, msg) { return sh('osascript -l JavaScript ' + quote(res + '/app.js') + ' dialog ' + type + ' ' + quote(msg)); }

  function fill() {
    shown = findTools(tools, search.stringValue.js);
    const searching = search.stringValue.js.trim() !== '';
    const S = 132, GAP = 14, COLS = 5, X0 = 12;
    const groups = [];
    if (searching) groups.push(['Search results', shown]);
    else ['Start Here', 'My EFI', 'Fix Problems', 'Hardware', 'Network', 'Sleep and Power', 'Tweaks'].forEach(function (c) {
      const g = shown.filter(function (t) { return t.cat === c; });
      if (g.length) groups.push([c, g]);
    });
    const welcome = searching ? 0 : 84;
    let total = welcome + 10;
    groups.forEach(function (g) { total += 34 + Math.ceil(g[1].length / COLS) * (S + GAP); });
    const height = Math.max(Number(listScroll.contentSize.height), total);
    const doc = view(LW - 18, height);
    let y = height;
    if (welcome) {
      bevel(doc, X0, y - 70, LW - 46, 58, false);
      const logo = $.NSImageView.alloc.initWithFrame($.NSMakeRect(X0 + 10, y - 65, 48, 48));
      logo.image = $.NSImage.alloc.initWithContentsOfFile(res + '/icon.png');
      logo.imageScaling = 3;
      doc.addSubview(logo);
      label(doc, 'Welcome to Hackintosh Helper.', X0 + 70, y - 40, LW - 140, 20, 15);
      label(doc, 'Choose a drive first. Test on a USB.', X0 + 70, y - 62, LW - 140, 18, 11);
      y -= welcome;
    }
    groups.forEach(function (g) {
      y -= 30;
      box(doc, X0, y + 9, LW - 46, 1, rgb(0, 0, 0));
      box(doc, X0 + 12, y, 190, 20, rgb(255, 255, 255));
      label(doc, g[0], X0 + 12, y + 1, 190, 18, 12).alignment = $.NSTextAlignmentCenter;
      y -= 4;
      g[1].forEach(function (t, i) {
        const x = X0 + (i % COLS) * (S + GAP), by = y - S - Math.floor(i / COLS) * (S + GAP);
        bevel(doc, x, by, S, S, false);
        const name = label(doc, t.name, x + 8, by + 30, S - 16, 72, 12);
        name.cell.wraps = true; name.lineBreakMode = 0; name.alignment = $.NSTextAlignmentCenter;
        if (t.kind === 'do' || t.kind === 'admin') label(doc, 'changes Mac', x + 8, by + 8, S - 16, 14, 9).alignment = $.NSTextAlignmentCenter;
        const b = $.NSButton.alloc.initWithFrame($.NSMakeRect(x, by, S, S));
        b.transparent = true; b.tag = shown.indexOf(t); b.target = ui.handler; b.action = 'open:';
        b.toolTip = t.help;
        doc.addSubview(b);
      });
      y -= Math.ceil(g[1].length / COLS) * (S + GAP);
    });
    if (!shown.length) label(doc, 'No tool matches your search.', X0, height - 30, 300, 18, 12);
    listScroll.documentView = doc;
    doc.scrollPoint($.NSMakePoint(0, height));
  }
  // the page that opens when a box is clicked
  function detail(t) {
    picked = t;
    const what = t.kind === 'see' ? 'Only reads information. Nothing is changed.'
      : t.kind === 'efi' ? 'Opens its own steps. It asks before changing your EFI.'
      : t.kind === 'admin' ? 'Changes a Mac setting. It asks first, then needs your password.'
      : 'Changes a Mac setting. It asks first.';
    dName.stringValue = t.name;
    dHelp.stringValue = t.help;
    dWhat.stringValue = what;
    dCmd.stringValue = t.kind === 'efi' ? '' : 'Command: ' + t.cmd;
    dRun.title = t.kind === 'see' ? 'Show me' : t.kind === 'efi' ? 'Start' : 'Make change';
    show(detailPage);
  }

  // ----- Task Manager: Windows 7 Resource Monitor look, refreshed live -----
  const TW = 1080, TH = 700, BH = TH - 36;
  const TABS = ['Overview', 'CPU', 'Memory', 'Disk', 'Network', 'Performance'];
  let tm = null, body, filter, tab = 'Overview', res_ = 'CPU', sortBy = 'cpu', selected = null, procs = [], shownProcs = [], volumes = [], conns = [];
  const RES = ['CPU', 'Memory', 'GPU', 'Network', 'Disk'];
  const COLOR = { CPU: [17, 125, 187], Memory: [139, 18, 174], GPU: [17, 125, 187], Network: [167, 79, 1], Disk: [77, 166, 12] };
  const data = {};
  RES.forEach(function (r) { data[r] = { hist: new Array(60).fill(0), now: '', big: '', stats: [] }; });
  let cores = 1, ram = 1, cpuName = '', tempTool = '';

  function wfont(sz, bold) { return $.NSFont.systemFontOfSizeWeight(sz, bold ? 0.3 : 0); }
  function wtext(p, t, x, y, w, sz, bold, color) {
    const l = label(p, t, x, y, w, sz + 8, sz, false, color || rgb(27, 27, 27));
    l.font = wfont(sz, bold);
    return l;
  }
  function card(p, x, y, w, h, fill, line) {
    const b = box(p, x, y, w, h, fill);
    b.cornerRadius = 6;
    if (line) { b.borderWidth = 1; b.borderColor = line; }
    return b;
  }
  function hit(p, x, y, w, h, tag, action) {
    const b = $.NSButton.alloc.initWithFrame($.NSMakeRect(x, y, w, h));
    b.transparent = true; b.tag = tag; b.target = ui.handler; b.action = action;
    p.addSubview(b);
  }
  function chart(p, x, y, w, h, hist, c, max) {
    card(p, x, y, w, h, rgb(255, 255, 255), rgb(c[0], c[1], c[2]));
    for (let g = 1; g < 4; g++) box(p, x + 1, y + h * g / 4, w - 2, 1, rgb(232, 232, 232));
    const step = (w - 2) / hist.length;
    hist.forEach(function (v, i) {
      const tall = Math.max(0, Math.min(1, v / max)) * (h - 4);
      if (tall < 1) return;
      box(p, x + 1 + i * step, y + 1, step + 0.5, tall, $.NSColor.colorWithCalibratedRedGreenBlueAlpha(c[0] / 255, c[1] / 255, c[2] / 255, 0.16));
      box(p, x + 1 + i * step, y + tall, step + 0.5, 2, rgb(c[0], c[1], c[2]));
    });
  }
  function maxOf(r) { return r === 'Network' || r === 'Disk' ? Math.max.apply(null, data[r].hist.concat([r === 'Disk' ? 1 : 100])) : 100; }

  let lastNet = null, lastDisk = null;
  function push(r, v, now, big, stats) {
    const d = data[r];
    d.hist.push(v); d.hist.shift(); d.now = now; d.big = big; d.stats = stats;
  }
  function sample() {
    const cpu = sh('ps -A -o %cpu=').split(/[\r\n]+/).reduce(function (a, l) { return a + (parseFloat(l.replace(',', '.')) || 0); }, 0) / cores;
    let temp = 'Not available';
    if (tempTool) { const t = parseFloat(sh(quote(tempTool))); if (t > 0) temp = t.toFixed(0) + ' °C'; }
    const up = sh('uptime').replace(/^.*up\s+/, '').replace(/,\s+\d+ users?.*$/, '');
    const count = sh('ps -A -o pid= | wc -l').trim();
    push('CPU', Math.min(100, cpu), cpu.toFixed(0) + '%', cpuName, [['Utilisation', cpu.toFixed(0) + '%'], ['Temperature', temp], ['Processes', count], ['Logical processors', String(cores)], ['Up time', up]]);

    const vm = sh('vm_stat');
    const size = Number((vm.match(/page size of (\d+)/) || [0, 4096])[1]);
    function gb(n) { return Number((vm.match(new RegExp(n + ':\\s+(\\d+)')) || [0, 0])[1]) * size / 1073741824; }
    const used = gb('Pages active') + gb('Pages wired down') + gb('Pages occupied by compressor');
    const total = ram / 1073741824;
    push('Memory', used / total * 100, used.toFixed(1) + '/' + total.toFixed(0) + ' GB', total.toFixed(0) + ' GB', [['In use', used.toFixed(1) + ' GB'], ['Available', Math.max(0, total - used).toFixed(1) + ' GB'], ['Compressed', gb('Pages occupied by compressor').toFixed(1) + ' GB'], ['Wired', gb('Pages wired down').toFixed(1) + ' GB']]);

    const g = sh("ioreg -r -c IOAccelerator -w0 | grep -o '\"Device Utilization %\"=[0-9]*' | head -1").split('=')[1];
    push('GPU', Number(g) || 0, g === undefined ? 'Not reported' : g + '%', 'Graphics', [['Utilisation', g === undefined ? 'Your driver does not report it' : g + '%']]);

    const net = sh("netstat -ib | awk '$1 ~ /^en/ && $3 ~ /Link/ {i+=$(NF-4); o+=$(NF-1)} END {printf \"%.0f %.0f\", i, o}'").split(' ').map(Number);
    const now = Date.now();
    let down = 0, upk = 0;
    if (lastNet) { const s = (now - lastNet.t) / 1000; down = Math.max(0, (net[0] - lastNet.i) / s / 1024) || 0; upk = Math.max(0, (net[1] - lastNet.o) / s / 1024) || 0; }
    lastNet = { t: now, i: net[0], o: net[1] };
    push('Network', down + upk, down.toFixed(0) + ' KB/s', 'Wi-Fi and Ethernet', [['Receive', down.toFixed(0) + ' KB/s'], ['Send', upk.toFixed(0) + ' KB/s']]);

    const mb = Number(sh("iostat -Id disk0 | awk 'NR==3{print $3}'")) || 0;
    let rate = 0;
    if (lastDisk) rate = Math.max(0, (mb - lastDisk.mb) / ((now - lastDisk.t) / 1000)) || 0;
    lastDisk = { t: now, mb: mb };
    const df = sh("df -h / | awk 'NR==2{print $2\"|\"$4}'").split('|');
    push('Disk', rate, rate.toFixed(1) + ' MB/s', 'Disk 0', [['Transfer rate', rate.toFixed(1) + ' MB/s'], ['Capacity', df[0] || '?'], ['Free', df[1] || '?']]);

    volumes = sh("df -h | awk 'NR>1 && $1 ~ /^\\/dev/ {m=$9; for(i=10;i<=NF;i++) m=m\" \"$i; print $1\"|\"$2\"|\"$4\"|\"$5\"|\"m}'").split(/[\r\n]+/).filter(Boolean).map(function (l) { return l.split('|'); });
    conns = sh("lsof -nP -iTCP -sTCP:ESTABLISHED 2>/dev/null | awk 'NR>1{print $1\"|\"$2\"|\"$9}' | head -40").split(/[\r\n]+/).filter(Boolean).map(function (l) { return l.split('|'); });
    procs = sh('ps -A -o pid=,%cpu=,%mem=,comm=').split(/[\r\n]+/).map(function (l) {
      const m = l.trim().match(/^(\d+)\s+([\d.,]+)\s+([\d.,]+)\s+(.*)$/);
      return m ? { pid: m[1], cpu: parseFloat(m[2].replace(',', '.')), mem: parseFloat(m[3].replace(',', '.')), name: m[4].split('/').pop() } : null;
    }).filter(Boolean);
  }

  function line(x, y, w, h, color) { box(body, x, y, w, h, color); }
  // Windows 7 section bar with its live summary, then column titles and rows
  function panel(title, summary, x, y, w, h, cols, rows, pickable) {
    card(body, x, y, w, h, rgb(255, 255, 255), rgb(170, 184, 200));
    card(body, x, y + h - 24, w, 24, rgb(218, 230, 244), rgb(170, 184, 200));
    wtext(body, title, x + 10, y + h - 22, 90, 12, true, rgb(30, 57, 91));
    wtext(body, summary, x + 104, y + h - 22, w - 114, 11, false, rgb(30, 57, 91));
    let cx = x + 10;
    cols.forEach(function (c, i) {
      wtext(body, c[0], cx, y + h - 43, c[1], 11, false, rgb(76, 96, 122));
      if (c[2]) hit(body, cx, y + h - 43, c[1], 18, ['name', 'pid', 'cpu', 'mem'].indexOf(c[2]), 'sort:');
      cx += c[1];
    });
    line(x + 1, y + h - 45, w - 2, 1, rgb(210, 220, 232));
    const max = Math.max(0, Math.floor((h - 48) / 18));
    rows.slice(0, max).forEach(function (r, i) {
      const ry = y + h - 64 - i * 18;
      if (pickable && selected === r[1]) card(body, x + 3, ry, w - 6, 18, rgb(193, 220, 252), rgb(125, 162, 206));
      let rx = x + 10;
      cols.forEach(function (c, j) { wtext(body, String(r[j]), rx, ry, c[1] - 6, 11); rx += c[1]; });
      if (pickable) hit(body, x + 3, ry, w - 6, 18, shownProcs.findIndex(function (p) { return p.pid === r[1]; }), 'pick:');
    });
  }
  function graph7(title, right, hist, max, x, y, w, h) {
    wtext(body, title, x, y + h - 16, w - 90, 11, true, rgb(30, 57, 91));
    wtext(body, right, x + w - 90, y + h - 16, 90, 10, false, rgb(76, 96, 122)).alignment = $.NSTextAlignmentRight;
    const gh = h - 20;
    box(body, x, y, w, gh, rgb(0, 0, 0));
    for (let i = 1; i < 5; i++) line(x, y + gh * i / 5, w, 1, rgb(0, 70, 0));
    for (let i = 1; i < 8; i++) line(x + w * i / 8, y, 1, gh, rgb(0, 70, 0));
    const step = w / hist.length;
    hist.forEach(function (v, i) {
      const tall = Math.max(0, Math.min(1, v / max)) * (gh - 3);
      if (tall < 1) return;
      box(body, x + i * step, y, step + 0.5, tall, $.NSColor.colorWithCalibratedRedGreenBlueAlpha(0, 0.75, 0, 0.45));
      line(x + i * step, y + tall, step + 0.5, 2, rgb(80, 255, 80));
    });
  }
  function draw() {
    const old = body.subviews.js.slice();
    old.forEach(function (x) { x.removeFromSuperview; });
    if (tab === 'Performance') {
      const W2 = TW;
      RES.forEach(function (r, i) {
        const y = BH - 130 - i * 82, d = data[r];
        if (r === res_) card(body, 10, y, 220, 76, rgb(229, 229, 229));
        chart(body, 18, y + 14, 70, 48, d.hist.slice(-30), COLOR[r], maxOf(r));
        wtext(body, r, 98, y + 38, 125, 14, true);
        wtext(body, d.now, 98, y + 18, 125, 11, false, rgb(96, 96, 96));
        hit(body, 10, y, 220, 76, i, 'res:');
      });
      const d = data[res_], x = 250, w = W2 - x - 20;
      wtext(body, res_, x, BH - 92, 160, 26, false);
      wtext(body, d.big, x + 170, BH - 88, w - 170, 12, false).alignment = $.NSTextAlignmentRight;
      wtext(body, res_ === 'Network' ? 'Throughput, peak ' + maxOf(res_).toFixed(0) + ' KB/s' : res_ === 'Disk' ? 'Transfer rate, peak ' + maxOf(res_).toFixed(1) + ' MB/s' : '% Utilisation', x, BH - 116, 300, 11, false, rgb(96, 96, 96));
      chart(body, x, 190, w, BH - 310, d.hist, COLOR[res_], maxOf(res_));
      d.stats.forEach(function (st, i) {
        const sx = x + (i % 3) * 200, sy = 130 - Math.floor(i / 3) * 62;
        wtext(body, st[0], sx, sy + 24, 190, 11, false, rgb(96, 96, 96));
        wtext(body, st[1], sx, sy, 190, st[1].length > 18 ? 12 : 18, false);
      });
      return;
    }
    const q = filter.stringValue.js.toLowerCase();
    shownProcs = procs.filter(function (p) { return p.name.toLowerCase().indexOf(q) >= 0; })
      .sort(function (a, b) { return sortBy === 'name' ? a.name.localeCompare(b.name) : b[sortBy] - a[sortBy]; }).slice(0, 40);
    const W = TW - 300;
    const pcols = [['Image', 330, 'name'], ['PID', 100, 'pid'], ['CPU %', 140, 'cpu'], ['Memory %', 120, 'mem']];
    const prow = shownProcs.map(function (p) { return [p.name, p.pid, p.cpu.toFixed(1), p.mem.toFixed(1)]; });
    const dcols = [['Volume', 140], ['Size', 90], ['Free', 90], ['Used', 70], ['Mounted on', 300]];
    const ncols = [['Image', 160], ['PID', 70], ['Connection', 470]];
    const sum = { CPU: data.CPU.now + ' CPU usage', Memory: data.Memory.now + ' in use', Disk: data.Disk.now + ' disk activity', Network: data.Network.now + ' received' };
    if (tab === 'Overview') {
      panel('CPU', sum.CPU, 8, BH - 228, W, 220, pcols, prow, true);
      panel('Disk', sum.Disk, 8, BH - 344, W, 110, dcols, volumes, false);
      panel('Network', sum.Network, 8, BH - 492, W, 142, ncols, conns, false);
      panel('Memory', sum.Memory, 8, 8, W, BH - 506, pcols, prow.slice().sort(function (a, b) { return b[3] - a[3]; }), true);
    } else if (tab === 'CPU') panel('Processes', sum.CPU, 8, 8, W, BH - 16, pcols, prow, true);
    else if (tab === 'Memory') panel('Processes', sum.Memory, 8, 8, W, BH - 16, pcols, prow.slice().sort(function (a, b) { return b[3] - a[3]; }), true);
    else if (tab === 'Disk') panel('Volumes', sum.Disk, 8, 8, W, BH - 16, dcols, volumes, false);
    else panel('TCP Connections', sum.Network, 8, 8, W, BH - 16, ncols, conns, false);
    // graph column, like Resource Monitor
    card(body, TW - 284, 8, 276, BH - 16, rgb(240, 245, 251), rgb(170, 184, 200));
    const gh = (BH - 70) / 4;
    [['CPU', '100%'], ['Disk', maxOf('Disk').toFixed(1) + ' MB/s'], ['Network', maxOf('Network').toFixed(0) + ' KB/s'], ['Memory', '100%']].forEach(function (g, i) {
      graph7(g[0] + '  ' + data[g[0]].now, g[1], data[g[0]].hist, maxOf(g[0]), TW - 274, BH - 20 - (i + 1) * (gh + 4), 256, gh);
    });
    const temp = data.CPU.stats[1] ? data.CPU.stats[1][1] : '';
    wtext(body, 'Temp: ' + temp + '   GPU: ' + data.GPU.now, TW - 274, 14, 256, 11, false, rgb(30, 57, 91));
  }

  function openManager() {
    if (!tm) {
      cores = Number(sh('sysctl -n hw.logicalcpu')) || 1;
      ram = Number(sh('sysctl -n hw.memsize')) || 1;
      cpuName = sh('sysctl -n machdep.cpu.brand_string');
      tempTool = sh('PATH="$PATH:/usr/local/bin:/opt/homebrew/bin" command -v osx-cpu-temp');
      tm = window_(TW, TH, 'Resource Monitor', 1 | 2 | 4);
      tm.releasedWhenClosed = false;
      tm.backgroundColor = rgb(240, 240, 240);
      const c = tm.contentView;
      box(c, 0, TH - 36, TW, 36, rgb(228, 236, 247));
      ui.tabMark = card(c, 8, TH - 34, 92, 30, rgb(255, 255, 255), rgb(140, 160, 190));
      TABS.forEach(function (t, i) {
        wtext(c, t, 8 + i * 96, TH - 28, 92, 12).alignment = $.NSTextAlignmentCenter;
        hit(c, 8 + i * 96, TH - 34, 92, 30, i, 'tab:');
      });
      wtext(c, 'Filter:', TW - 400, TH - 28, 50, 12);
      card(c, TW - 350, TH - 31, 200, 26, rgb(255, 255, 255), rgb(140, 160, 190));
      filter = $.NSTextField.alloc.initWithFrame($.NSMakeRect(TW - 344, TH - 27, 188, 18));
      filter.bordered = false; filter.focusRingType = 1; filter.font = wfont(12);
      filter.textColor = rgb(27, 27, 27); filter.backgroundColor = rgb(255, 255, 255);
      c.addSubview(filter);
      card(c, TW - 136, TH - 32, 128, 28, rgb(255, 255, 255), rgb(140, 160, 190));
      wtext(c, 'End Process', TW - 136, TH - 27, 128, 12).alignment = $.NSTextAlignmentCenter;
      hit(c, TW - 136, TH - 32, 128, 28, 0, 'end:');
      body = view(TW, BH);
      c.addSubview(body);
      tm.center;
    }
    sample(); draw();
    tm.makeKeyAndOrderFront(null);
  }

  ObjC.registerSubclass({ name: 'HHMain', methods: {
    'open:': { types: ['void', ['id']], implementation: function (s) { detail(shown[Number(s.tag)]); } },
    'go:': { types: ['void', ['id']], implementation: function () { if (picked) open(picked); } },
    'home:': { types: ['void', ['id']], implementation: function (s) { if (s.title && s.title.js === 'Home') { search.stringValue = ''; fill(); } show(toolsPage); } },
    'mon:': { types: ['void', ['id']], implementation: function () { openManager(); } },
    'tab:': { types: ['void', ['id']], implementation: function (s) {
      tab = TABS[Number(s.tag)];
      ui.tabMark.frame = $.NSMakeRect(8 + Number(s.tag) * 96, TH - 34, 92, 30);
      draw();
    } },
    'res:': { types: ['void', ['id']], implementation: function (s) { res_ = RES[Number(s.tag)]; draw(); } },
    'sort:': { types: ['void', ['id']], implementation: function (s) { sortBy = ['name', 'pid', 'cpu', 'mem'][Number(s.tag)]; draw(); } },
    'controlTextDidChange:': { types: ['void', ['id']], implementation: function () { fill(); show(toolsPage); } },
    'pick:': { types: ['void', ['id']], implementation: function (s) { selected = shownProcs[Number(s.tag)].pid; draw(); } },
    'end:': { types: ['void', ['id']], implementation: function () {
      const p = procs.filter(function (x) { return x.pid === selected; })[0];
      if (!p) { dialog_('info', 'Click a program in the list first.'); return; }
      if (dialog_('confirm', 'End ' + p.name + '?\n\nUnsaved work in it will be lost. Ending a system program can log you out.') === 'Yes') sh('kill ' + Number(p.pid));
      selected = null; sample(); draw();
    } },
    'copy_:': { types: ['void', ['id']], implementation: function () { sh('printf %s ' + quote(output.string.js) + ' | pbcopy'); } },
    'test:': { types: ['void', ['id']], implementation: function () {
      const cmds = tools.filter(function (t) { return t.kind === 'see' && t.cmd.indexOf('ping ') !== 0; }).map(function (t) {
        return '( ' + t.cmd + ' ) >/dev/null 2>&1 || echo ' + quote('No result: ' + t.name);
      });
      run(cmds.join('\n') + '\necho "Self-test finished. Tools listed above gave no result on this computer."', 'Self-test');
    } },
    'tick:': { types: ['void', ['id']], implementation: function () {
      if (task && !task.isRunning) { output.string = readFile(tmp + '/hh-output.txt') || (taskName + ': nothing to show.'); task = null; }
      ticks++;
      if (ticks % 4 === 0) {
        const c = readFile(tmp + '/efitoolbox.state').trim();
        drive.stringValue = c ? 'Working on: ' + c.replace('/EFI/OC/config.plist', '') : 'No drive chosen yet. Click Choose my drive.';
        if (tm && tm.isVisible) { sample(); draw(); }
      }
    } },
    'applicationShouldTerminateAfterLastWindowClosed:': { types: ['bool', ['id']], implementation: function () { return true; } }
  } });
  ui.handler = $.HHMain.alloc.init;
  app.delegate = ui.handler;

  const win = window_(W, H, 'Hackintosh Helper', 1 | 2 | 4);
  const v = win.contentView;
  banner(v, H - 32, W, 'Hackintosh Helper');
  button(v, 'Home', 14, H - 70, 80, 30, 0, 'home:');
  bevel(v, LX, H - 70, LW - 120, 30, true, rgb(255, 255, 255));
  search = $.NSTextField.alloc.initWithFrame($.NSMakeRect(LX + 8, H - 65, LW - 136, 20));
  search.bordered = false; search.focusRingType = 1; search.font = font(13);
  search.textColor = rgb(0, 0, 0); search.backgroundColor = rgb(255, 255, 255);
  search.placeholderString = 'Search all tools: sound, sleep, kext, wifi...';
  search.delegate = ui.handler;
  v.addSubview(search);
  button(v, 'Task Manager', LX + LW - 110, H - 70, 110, 30, 0, 'mon:');
  button(v, 'Self-test', W - 94, H - 70, 80, 30, 0, 'test:');
  bevel(v, 4, 6, W - 8, 24, true);
  drive = label(v, 'No drive chosen yet. Click Choose my drive.', 12, 10, W - 30, 16, 11);

  toolsPage = view(W, H - 112);
  v.addSubview(toolsPage);
  listScroll = scroller(toolsPage, LX, 40, LW, H - 122);

  detailPage = view(W, H - 112);
  detailPage.hidden = true;
  v.addSubview(detailPage);
  bevel(detailPage, LX, 60, LW, H - 196, false);
  function para(y, h, size) {
    const l = label(detailPage, '', LX + 30, y, LW - 60, h, size);
    l.cell.wraps = true; l.lineBreakMode = 0; l.alignment = $.NSTextAlignmentCenter;
    return l;
  }
  dName = para(H - 200, 30, 20);
  dHelp = para(H - 280, 60, 14);
  dWhat = para(H - 350, 40, 12);
  dCmd = para(170, 90, 10);
  dRun = button(detailPage, 'Start', LX + LW / 2 - 170, 100, 160, 38, 0, 'go:');
  button(detailPage, 'Back', LX + LW / 2 + 10, 100, 160, 38, 0, 'home:');

  resultPage = view(W, H - 112);
  resultPage.hidden = true;
  v.addSubview(resultPage);
  resultTitle = label(resultPage, '', LX, H - 134, LW - 230, 20, 14, true);
  button(resultPage, 'Copy', LX + LW - 220, H - 138, 100, 28, 0, 'copy_:');
  button(resultPage, 'Back', LX + LW - 106, H - 138, 100, 28, 0, 'home:');
  output = textArea(resultPage, LX, 40, LW, H - 188);

  fill();
  $.NSTimer.scheduledTimerWithTimeIntervalTargetSelectorUserInfoRepeats(0.5, ui.handler, 'tick:', null, true);
  win.center;
  win.makeKeyAndOrderFront(null);
  app.activateIgnoringOtherApps(true);
  app.run;
}

function run(argv) {
  if (argv[0] === 'dialog') return dialog(argv.slice(1));
  main(argv[0]);
}
