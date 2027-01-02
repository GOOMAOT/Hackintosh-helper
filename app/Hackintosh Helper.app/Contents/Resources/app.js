// One retro (1998 desktop) look for the main window, Task Manager and every dialog.
ObjC.import('Cocoa');

var ui = {};
function rgb(r, g, b) { return $.NSColor.colorWithCalibratedRedGreenBlueAlpha(r / 255, g / 255, b / 255, 1); }
function font(s, bold) {
  const f = $.NSFont.fontWithNameSize(bold ? 'Tahoma-Bold' : 'Tahoma', s);
  return f.isNil() ? $.NSFont.systemFontOfSize(s) : f;
}
function box(p, x, y, w, h, color) {
  const b = $.NSBox.alloc.initWithFrame($.NSMakeRect(x, y, w, h));
  b.boxType = 4; b.titlePosition = 0; b.borderWidth = 0; b.cornerRadius = 0; b.fillColor = color;
  p.addSubview(b);
  return b;
}
// bevelled edge: raised for buttons and panels, sunken for fields and lists
function bevel(p, x, y, w, h, sunken, fill) {
  const light = rgb(255, 255, 255), dark = rgb(64, 64, 64);
  box(p, x, y, w, h, sunken ? light : dark);
  box(p, x, y + 1, w - 1, h - 1, sunken ? dark : light);
  return box(p, x + 1, y + 1, w - 2, h - 2, fill || rgb(192, 192, 192));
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
function banner(p, y, w, text) {
  box(p, 4, y, w - 8, 28, rgb(0, 0, 128));
  label(p, text, 12, y + 5, w - 30, 18, 13, true, rgb(255, 255, 255));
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
  win.backgroundColor = rgb(192, 192, 192);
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
  let shown = [], task = null, taskName = '', procs = [], selected = null, ticks = 0, last = null;
  let listScroll, output, search, drive, toolsPage, monPage, resultPage, resultTitle, endLabel;
  function show(page) { [toolsPage, monPage, resultPage].forEach(function (p) { p.hidden = p !== page; }); }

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
    const row = 48, height = Math.max(Number(listScroll.contentSize.height), shown.length * row);
    const doc = view(LW - 18, height);
    shown.forEach(function (t, i) {
      const y = height - (i + 1) * row;
      bevel(doc, 2, y + 2, LW - 22, row - 4, false, rgb(212, 208, 200));
      const changes = t.kind === 'do' || t.kind === 'admin';
      label(doc, t.name + (changes ? '  (changes a setting)' : ''), 12, y + 23, LW - 44, 18, 13, true);
      label(doc, t.help, 12, y + 6, LW - 44, 16, 11);
      const b = $.NSButton.alloc.initWithFrame($.NSMakeRect(2, y + 2, LW - 22, row - 4));
      b.transparent = true; b.tag = i; b.target = ui.handler; b.action = 'open:';
      doc.addSubview(b);
    });
    if (!shown.length) label(doc, 'No tool matches your search.', 12, height - 30, 300, 18, 12);
    listScroll.documentView = doc;
    doc.scrollPoint($.NSMakePoint(0, height));
  }

  // ----- Task Manager -----
  let graphs, procDoc, procScroll, netLabel;
  function graph(p, x, y, w) {
    const title = label(p, '', x, y + 88, w, 18, 12, true);
    bevel(p, x, y, w, 84, true, rgb(0, 0, 0));
    for (let g = 1; g < 4; g++) box(p, x + 2, y + 2 + g * 20, w - 4, 1, rgb(0, 80, 0));
    const N = 60, step = (w - 4) / N, bars = [], hist = new Array(N).fill(0);
    for (let i = 0; i < N; i++) bars.push(box(p, x + 2 + i * step, y + 2, step - 1, 0, rgb(0, 255, 0)));
    return function (pct, text) {
      hist.push(Math.max(0, Math.min(100, pct))); hist.shift();
      hist.forEach(function (v, i) { bars[i].frame = $.NSMakeRect(x + 2 + i * step, y + 2, step - 1, v * 0.8); });
      title.stringValue = text;
    };
  }
  function drawProcs() {
    const row = 20, height = Math.max(Number(procScroll.contentSize.height), procs.length * row);
    const doc = view(460, height);
    procs.forEach(function (p, i) {
      const y = height - (i + 1) * row, on = selected === p.pid;
      if (on) box(doc, 0, y, 460, row, rgb(0, 0, 128));
      const c = on ? rgb(255, 255, 255) : rgb(0, 0, 0);
      label(doc, p.name, 6, y + 2, 250, 16, 11, false, c);
      label(doc, p.pid, 262, y + 2, 60, 16, 11, false, c);
      label(doc, p.cpu + '%', 330, y + 2, 60, 16, 11, false, c);
      label(doc, p.mem + '%', 398, y + 2, 60, 16, 11, false, c);
      const b = $.NSButton.alloc.initWithFrame($.NSMakeRect(0, y, 460, row));
      b.transparent = true; b.tag = i; b.target = ui.handler; b.action = 'pick:';
      doc.addSubview(b);
    });
    const at = procScroll.contentView.bounds.origin.y, old = procScroll.documentView;
    const top = old.isNil() ? height : at;
    procScroll.documentView = doc;
    doc.scrollPoint($.NSMakePoint(0, top));
  }
  const cores = Number(sh('sysctl -n hw.logicalcpu')) || 1;
  const ram = Number(sh('sysctl -n hw.memsize')) || 1;
  const cpuName = sh('sysctl -n machdep.cpu.brand_string');
  const tempTool = sh('PATH="$PATH:/usr/local/bin:/opt/homebrew/bin" command -v osx-cpu-temp');
  function update() {
    const cpu = sh('ps -A -o %cpu=').split(/[\r\n]+/).reduce(function (a, l) { return a + (parseFloat(l.replace(',', '.')) || 0); }, 0) / cores;
    const vm = sh('vm_stat');
    const size = Number((vm.match(/page size of (\d+)/) || [0, 4096])[1]);
    const used = ['Pages active', 'Pages wired down', 'Pages occupied by compressor'].reduce(function (a, n) {
      return a + Number((vm.match(new RegExp(n + ':\\s+(\\d+)')) || [0, 0])[1]);
    }, 0) * size;
    const g = sh("ioreg -r -c IOAccelerator -w0 | grep -o '\"Device Utilization %\"=[0-9]*' | head -1").split('=')[1];
    let temp = 'Temperature: not available. Install osx-cpu-temp (brew install osx-cpu-temp) and use SMCProcessor.kext.';
    if (tempTool) {
      const t = parseFloat(sh(quote(tempTool)));
      temp = t > 0 ? 'CPU temperature: ' + t.toFixed(0) + ' C' + (t > 90 ? '  (very hot!)' : '') : 'Temperature: no sensor reading. Check SMCProcessor.kext.';
    }
    graphs[0](cpu, 'CPU ' + cpu.toFixed(0) + '%   ' + cpuName);
    graphs[1](used / ram * 100, 'Memory ' + (used / 1073741824).toFixed(1) + ' of ' + (ram / 1073741824).toFixed(0) + ' GB in use');
    graphs[2](Number(g) || 0, g === undefined ? 'Graphics usage: not reported by your driver' : 'Graphics ' + g + '%');
    const net = sh("netstat -ib | awk '$1 ~ /^en/ && $3 ~ /Link/ {i+=$(NF-4); o+=$(NF-1)} END {printf \"%.0f %.0f\", i, o}'").split(' ').map(Number);
    const now = Date.now();
    if (last) {
      const s = (now - last.t) / 1000;
      netLabel.stringValue = 'Network: down ' + Math.max(0, (net[0] - last.i) / s / 1024).toFixed(0) + ' KB/s, up ' + Math.max(0, (net[1] - last.o) / s / 1024).toFixed(0) + ' KB/s';
    }
    last = { t: now, i: net[0], o: net[1] };
    endLabel.stringValue = temp + '     ' + sh("df -h / | awk 'NR==2{print \"Disk: \" $4 \" free\"}'");
    procs = sh('ps -Aro pid=,%cpu=,%mem=,comm= | head -60').split(/[\r\n]+/).map(function (l) {
      const m = l.trim().match(/^(\d+)\s+([\d.,]+)\s+([\d.,]+)\s+(.*)$/);
      return m ? { pid: m[1], cpu: m[2], mem: m[3], name: m[4].split('/').pop() } : null;
    }).filter(Boolean);
    drawProcs();
  }

  ObjC.registerSubclass({ name: 'HHMain', methods: {
    'open:': { types: ['void', ['id']], implementation: function (s) { open(shown[Number(s.tag)]); } },
    'home:': { types: ['void', ['id']], implementation: function () { search.stringValue = ''; fill(); show(toolsPage); } },
    'mon:': { types: ['void', ['id']], implementation: function () { show(monPage); update(); } },
    'controlTextDidChange:': { types: ['void', ['id']], implementation: function () { fill(); show(toolsPage); } },
    'pick:': { types: ['void', ['id']], implementation: function (s) { selected = procs[Number(s.tag)].pid; drawProcs(); } },
    'end:': { types: ['void', ['id']], implementation: function () {
      const p = procs.filter(function (x) { return x.pid === selected; })[0];
      if (!p) { dialog_('info', 'Click a program in the list first.'); return; }
      if (dialog_('confirm', 'End ' + p.name + '?\n\nUnsaved work in it will be lost. Ending a system program can log you out.') === 'Yes') sh('kill ' + Number(p.pid));
      selected = null; update();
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
        if (!monPage.hidden) update();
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

  resultPage = view(W, H - 112);
  resultPage.hidden = true;
  v.addSubview(resultPage);
  resultTitle = label(resultPage, '', LX, H - 134, LW - 230, 20, 14, true);
  button(resultPage, 'Copy', LX + LW - 220, H - 138, 100, 28, 0, 'copy_:');
  button(resultPage, 'Back', LX + LW - 106, H - 138, 100, 28, 0, 'home:');
  output = textArea(resultPage, LX, 40, LW, H - 188);

  monPage = view(W, H - 112);
  monPage.hidden = true;
  v.addSubview(monPage);
  graphs = [graph(monPage, 166, 434, 320), graph(monPage, 166, 318, 320), graph(monPage, 166, 202, 320)];
  netLabel = label(monPage, 'Network: measuring...', 166, 172, 320, 18, 12);
  label(monPage, 'Program', 506, H - 136, 250, 16, 11, true);
  label(monPage, 'PID', 768, H - 136, 60, 16, 11, true);
  label(monPage, 'CPU', 836, H - 136, 50, 16, 11, true);
  label(monPage, 'Memory', 904, H - 136, 60, 16, 11, true);
  procScroll = scroller(monPage, 500, 112, 466, H - 252);
  endLabel = label(monPage, '', 166, 82, 800, 18, 12);
  button(monPage, 'End Task', W - 124, 40, 110, 30, 0, 'end:');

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
