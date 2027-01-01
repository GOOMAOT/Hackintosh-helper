ObjC.import('Cocoa');
function run(argv) {
  const res = argv[0];
  const sections = [
    ['Drive', [['Choose drive','drive','externaldrive'],['Open folder','folder','folder'],['Unmount','unmount_efi','eject'],['Eject USB','eject','eject.fill'],['Disk list','disks','list.bullet']]],
    ['Kexts & ACPI', [['On / off','kexts','switch.2'],['Add kext','add_kext','plus.circle'],['Update kext','update_kext','arrow.up.circle'],['Versions','versions','number'],['Drivers','drivers','cpu'],['OC tools','oc_tools','wrench'],['ACPI','acpi','cpu'],['Remove unused','unused','tray']]],
    ['Settings', [['Graphics','graphics','display'],['Audio layout','layout','speaker.wave.2'],['Boot-args','bootargs','terminal'],['Boot menu','boot_menu','power'],['Boot options','options','switch.2'],['Quirks','quirks','wrench'],['Remove boot-arg','remove_arg','terminal'],['Actions','actions','switch.2']]],
    ['Safety', [['Scan & fix','scanfix','stethoscope'],['Health check','health','stethoscope'],['Back up EFI','full_backup','archivebox'],['Restore config','restore','clock.arrow.circlepath'],['Compare','compare','doc.text.magnifyingglass'],['Clean junk','junk','trash'],['Trim backups','prune','trash'],['Zip backup','zip_backup','archivebox']]],
    ['Diagnostics', [['Crash logs','panics','exclamationmark.triangle'],['Graphics status','gpu','display'],['Audio chip','codec','waveform'],['Extras','extras','wrench']]],
    ['Share & help', [['USB to laptop','to_internal','internaldrive'],['Public copy','public_copy','square.and.arrow.up'],['System report','report','doc.text'],['Downloads','downloads','arrow.down.circle'],['Mount guide','guide','book'],['More tools','tools','wrench'],['Linux apps','linux','terminal'],['Restart','restart','restart']]]
  ];
  const acts = [];
  ObjC.registerSubclass({ name: 'TBHandler', methods: {
    'go:': { types: ['void', ['id']], implementation: function (sender) {
      const t = $.NSTask.alloc.init;
      t.launchPath = '/bin/bash';
      t.arguments = $([res + '/backend.sh', acts[Number(sender.tag)]]);
      t.launch;
    } },
    'applicationShouldTerminateAfterLastWindowClosed:': { types: ['bool', ['id']], implementation: function () { return true; } }
  } });
  const app = $.NSApplication.sharedApplication;
  app.setActivationPolicy($.NSApplicationActivationPolicyRegular);
  const handler = $.TBHandler.alloc.init;
  app.delegate = handler;
  const W = 873;
  let H = 118;
  sections.forEach(function (s) { H += 34 + Math.ceil(s[1].length / 4) * 38; });
  const black = $.NSColor.blackColor, white = $.NSColor.whiteColor;
  const platinum = $.NSColor.colorWithCalibratedWhiteAlpha(0.86, 1);
  const win = $.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer($.NSMakeRect(0, 0, W, H), 1 | 2 | 4, 2, false);
  win.title = 'Hackintosh Helper';
  win.appearance = $.NSAppearance.appearanceNamed('NSAppearanceNameAqua');
  win.backgroundColor = platinum;
  const bg = win.contentView;
  function font(size) {
    const f = $.NSFont.fontWithNameSize('Monaco', size);
    return f.isNil() ? $.NSFont.userFixedPitchFontOfSize(size) : f;
  }
  function box(x, y, w, h, fill, line) {
    const b = $.NSBox.alloc.initWithFrame($.NSMakeRect(x, y, w, h));
    b.boxType = 4;
    b.titlePosition = 0;
    b.fillColor = fill;
    b.borderColor = black;
    b.borderWidth = line;
    b.cornerRadius = 0;
    bg.addSubview(b);
  }
  function label(text, x, y, w, size) {
    const l = $.NSTextField.labelWithString(text);
    l.frame = $.NSMakeRect(x, y, w, size + 8);
    l.font = font(size);
    l.textColor = black;
    l.alignment = $.NSTextAlignmentCenter;
    bg.addSubview(l);
  }
  // pinstriped title bar with a name plate
  box(12, H - 40, W - 24, 30, white, 2);
  for (let i = 0; i < 6; i++) box(20, H - 35 + i * 4, W - 40, 1, black, 0);
  box(W / 2 - 130, H - 37, 260, 24, white, 0);
  label('Hackintosh Helper', W / 2 - 130, H - 36, 260, 14);
  // welcome panel
  box(16, H - 106, W - 24, 56, black, 0);
  box(12, H - 102, W - 24, 56, white, 2);
  const logo = $.NSImage.alloc.initWithContentsOfFile(res + '/icon.png');
  app.applicationIconImage = logo;
  const view = $.NSImageView.alloc.initWithFrame($.NSMakeRect(22, H - 98, 48, 48));
  view.image = logo;
  view.imageScaling = 3;
  bg.addSubview(view);
  label('Welcome to Hackintosh Helper.', 80, H - 72, W - 110, 15);
  label('Choose a drive first. Test on a USB.', 80, H - 94, W - 110, 11);
  let y = H - 112;
  sections.forEach(function (s) {
    y -= 30;
    box(12, y + 9, W - 24, 1, black, 0);
    box(24, y, 190, 20, platinum, 0);
    label(s[0], 24, y, 190, 12);
    y -= 4;
    s[1].forEach(function (it, i) {
      const x = 16 + (i % 4) * 213;
      const by = y - 32 - Math.floor(i / 4) * 38;
      box(x + 3, by - 3, 202, 30, black, 0);
      box(x, by, 202, 30, white, 2);
      const b = $.NSButton.alloc.initWithFrame($.NSMakeRect(x, by, 202, 30));
      b.bordered = false;
      b.title = it[0];
      b.font = font(12);
      b.tag = acts.length;
      acts.push(it[1]);
      b.target = handler;
      b.action = 'go:';
      bg.addSubview(b);
    });
    y -= Math.ceil(s[1].length / 4) * 38;
  });
  win.center;
  win.makeKeyAndOrderFront(null);
  app.activateIgnoringOtherApps(true);
  app.run;
}
