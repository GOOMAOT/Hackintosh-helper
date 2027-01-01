// Task-manager style monitor: live CPU and memory graphs, process list, End task.
ObjC.import('Cocoa');

function cpuPercent(psOut, cores) {
  const total = psOut.split(/[\r\n]+/).reduce(function (a, l) { return a + (parseFloat(l.replace(',', '.')) || 0); }, 0);
  return Math.max(0, Math.min(100, total / cores));
}
function memUsed(vm) {
  const size = Number((vm.match(/page size of (\d+)/) || [0, 4096])[1]);
  function pages(n) { return Number((vm.match(new RegExp(n + ':\\s+(\\d+)')) || [0, 0])[1]); }
  return (pages('Pages active') + pages('Pages wired down') + pages('Pages occupied by compressor')) * size;
}

function run() {
  const me = Application.currentApplication();
  me.includeStandardAdditions = true;
  function sh(c) { try { return me.doShellScript(c); } catch (e) { return ''; } }
  const cores = Number(sh('sysctl -n hw.logicalcpu')) || 1;
  const ram = Number(sh('sysctl -n hw.memsize')) || 1;
  const cpuName = sh('sysctl -n machdep.cpu.brand_string');
  const W = 640, H = 600, N = 60;

  const app = $.NSApplication.sharedApplication;
  app.setActivationPolicy($.NSApplicationActivationPolicyRegular);
  const win = $.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer($.NSMakeRect(0, 0, W, H), 1 | 2 | 4, 2, false);
  win.title = 'Task Monitor';
  const view = win.contentView;

  function text(s, x, y, w, h, size) {
    const l = $.NSTextField.labelWithString(s);
    l.frame = $.NSMakeRect(x, y, w, h);
    l.font = $.NSFont.userFixedPitchFontOfSize(size);
    view.addSubview(l);
    return l;
  }
  function box(x, y, w, h, color) {
    const b = $.NSBox.alloc.initWithFrame($.NSMakeRect(x, y, w, h));
    b.boxType = 4; b.titlePosition = 0; b.borderWidth = 0; b.fillColor = color;
    view.addSubview(b);
    return b;
  }
  function graph(y, color) {
    const title = text('', 20, y + 104, 600, 18, 12);
    box(20, y, 600, 100, $.NSColor.colorWithCalibratedWhiteAlpha(0.5, 0.15));
    const bars = [];
    for (let i = 0; i < N; i++) bars.push(box(20 + i * 10, y, 8, 0, color));
    const history = new Array(N).fill(0);
    return function (pct, label) {
      history.push(pct); history.shift();
      history.forEach(function (v, i) { bars[i].frame = $.NSMakeRect(20 + i * 10, y, 8, v); });
      title.stringValue = label;
    };
  }
  const cpu = graph(460, $.NSColor.systemBlueColor);
  const mem = graph(320, $.NSColor.systemPurpleColor);
  const disk = text('', 20, 292, 600, 18, 12);
  const procs = text('', 20, 50, 600, 232, 11);

  function update() {
    const c = cpuPercent(sh('ps -A -o %cpu='), cores);
    const used = memUsed(sh('vm_stat'));
    cpu(c, 'CPU ' + c.toFixed(0) + '%   ' + cpuName);
    mem(Math.min(100, used / ram * 100), 'Memory ' + (used / 1073741824).toFixed(1) + ' / ' + (ram / 1073741824).toFixed(0) + ' GB');
    disk.stringValue = sh("df -h / | awk 'NR==2{print \"Disk: \" $3 \" used, \" $4 \" free\"}'");
    procs.stringValue = sh("ps -Aro pid,%cpu,%mem,comm | head -15 | awk 'NR==1{print \"  PID  %CPU  %MEM  NAME\";next}{p=$1;c=$2;m=$3;$1=$2=$3=\"\";n=split($0,a,\"/\");printf \"%5s %5s %5s  %s\\n\",p,c,m,a[n]}'");
  }

  ObjC.registerSubclass({ name: 'MonHandler', methods: {
    'tick:': { types: ['void', ['id']], implementation: function () { update(); } },
    'end:': { types: ['void', ['id']], implementation: function () {
      const list = sh("ps -x -r -o pid=,comm= | head -30 | awk '{p=$1;$1=\"\";n=split($0,a,\"/\");print p\": \"a[n]}'").split(/[\r\n]+/);
      const c = me.chooseFromList(list, { withPrompt: 'End which task? Unsaved work in it is lost.' });
      if (!c) return;
      const pid = parseInt(c[0], 10);
      try {
        me.displayDialog('End ' + c[0] + '?', { buttons: ['No', 'Yes'], defaultButton: 'No' }).buttonReturned === 'Yes' && sh('kill ' + pid);
      } catch (e) {}
    } },
    'applicationShouldTerminateAfterLastWindowClosed:': { types: ['bool', ['id']], implementation: function () { return true; } }
  } });
  const handler = $.MonHandler.alloc.init;
  app.delegate = handler;
  const btn = $.NSButton.buttonWithTitleTargetAction('End task', handler, 'end:');
  btn.frame = $.NSMakeRect(510, 10, 110, 30);
  view.addSubview(btn);
  update();
  $.NSTimer.scheduledTimerWithTimeIntervalTargetSelectorUserInfoRepeats(1.5, handler, 'tick:', null, true);
  win.center;
  win.makeKeyAndOrderFront(null);
  app.activateIgnoringOtherApps(true);
  app.run;
}
