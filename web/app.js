// =========================================================================
// HOUNDDOG OS // INTERACTIVE DOCUMENTATION ENGINE (AR / EN BILINGUAL)
// =========================================================================

let currentLang = 'ar';
let protonActive = false;
let activeCfg = 'torrc';
let scriptFilter = 'all';
let clFilter = 'all';

// 1. Live UTC Clock
function updateClock() {
  const now = new Date();
  const t = [now.getUTCHours(), now.getUTCMinutes(), now.getUTCSeconds()]
    .map(n => String(n).padStart(2, '0')).join(':');
  const el = document.getElementById('hud-clock');
  if (el) el.textContent = `UTC ${t}`;
}
setInterval(updateClock, 1000);
updateClock();

// 2. HUD Dual-Mode Toggle
function toggleMode() {
  protonActive = !protonActive;
  const btn = document.getElementById('hud-mode-btn');
  if (protonActive) {
    btn.style.background = 'rgba(139, 92, 246, 0.18)';
    btn.style.borderColor = '#8b5cf6';
    btn.style.color = '#a78bfa';
    btn.textContent = 'MODE: PROTON VPN | PROTON: nl-free-160 (88ms)';
    showToast('HUD Switched → PROTON VPN (tun0 + Dynamic DNS)');
  } else {
    btn.style.background = 'rgba(255, 30, 39, 0.16)';
    btn.style.borderColor = '#ff1e27';
    btn.style.color = '#ff1e27';
    btn.textContent = 'MODE: TOR GHOST | Tor obfs4 Circuit #4';
    showToast('HUD Switched → TOR GHOST (TransPort 9040 + obfs4)');
  }
}

// 3. Rotate Tor IP Simulation
const exitNodes = [
  '185.220.101.44 (DE - Germany)',
  '192.42.116.198 (NL - Netherlands)',
  '109.70.100.23 (AT - Austria)',
  '171.25.193.77 (SE - Sweden)'
];
let exitIdx = 0;
function rotateTorIp() {
  exitIdx = (exitIdx + 1) % exitNodes.length;
  showToast(`SIGNAL NEWNYM → New Exit: ${exitNodes[exitIdx]}`);
}

// 4. Plymouth Boot Replay
function replayBoot() {
  const bar = document.getElementById('boot-bar');
  const txt = document.getElementById('boot-text');
  bar.classList.remove('boot-progress-fill');
  void bar.offsetWidth;
  txt.textContent = 'INITIALIZING ISOLATED RAM ENVIRONMENT...';
  bar.classList.add('boot-progress-fill');
  setTimeout(() => {
    txt.textContent = 'NETNS LOCKED • TOR & PROTON READY';
  }, 3000);
}

// 5. Panic Wipe Modal Simulation
function openPanicModal() {
  const modal = document.getElementById('panic-modal');
  const box = document.getElementById('panic-steps');
  modal.classList.add('open');
  box.innerHTML = '';
  const lines = [
    '[1/6] rfkill block bluetooth -> Bluetooth/RF hardware blocked',
    '[2/6] nftables priority -500 -> IPv4 + IPv6 + FORWARD dropped',
    '[3/6] pkill -9 -> Tor, OpenVPN, Firefox, Burp, Xephyr killed',
    '[4/6] hounddog-sanitize -> /tmp, /var/tmp, ~/.cache wiped',
    '[5/6] sdmem -fll -> Volatile RAM pages overwritten',
    '[6/6] echo o > /proc/sysrq-trigger -> Immediate poweroff'
  ];
  lines.forEach((line, i) => {
    setTimeout(() => {
      const div = document.createElement('div');
      div.textContent = line;
      box.appendChild(div);
    }, i * 320);
  });
}
function closePanicModal() {
  document.getElementById('panic-modal').classList.remove('open');
}

// 6. Config & nftables Tabbed Viewer
const configBlocks = {
  torrc: `# /etc/tor/hounddog-torrc (Runs inside ns_tor_gateway as debian-tor)
User debian-tor
DataDirectory /var/lib/tor-hounddog
TransPort 10.200.1.1:9040
DNSPort 10.200.1.1:5353

SocksPort 10.200.1.1:9050 IsolateSOCKSAuth IsolateClientAddr IsolateDestAddr IsolateDestPort
SocksPort 10.200.1.1:9052 IsolateSOCKSAuth IsolateClientAddr IsolateDestAddr IsolateDestPort
SocksPort 10.200.1.1:9054 IsolateSOCKSAuth IsolateClientAddr IsolateDestAddr IsolateDestPort

AutomapHostsOnResolve 1
VirtualAddrNetworkIPv4 10.192.0.0/10
ClientRejectInternalAddresses 1
AvoidDiskWrites 1

UseBridges 1
ClientTransportPlugin obfs4 exec /usr/bin/obfs4proxy
Bridge obfs4 5.83.150.60:62981 <fingerprint1> cert=... iat-mode=0
Bridge obfs4 188.155.6.66:8008 <fingerprint2> cert=... iat-mode=0
Bridge obfs4 51.89.231.85:24526 <fingerprint3> cert=... iat-mode=0
Bridge obfs4 51.89.228.250:21668 <fingerprint4> cert=... iat-mode=0

ControlPort 127.0.0.1:9051
ControlSocket /run/tor-hounddog/control GroupWritable RelaxDirModeCheck
CookieAuthentication 1
CookieAuthFile /run/tor-hounddog/control.authcookie
CookieAuthFileGroupReadable 1
ClientUseIPv6 0
DisableDebuggerAttachment 1`,
  gw_tor: `table inet tor_gateway_fw {
  chain prerouting {
    type nat hook prerouting priority dstnat;
    iifname "veth-gw-lan" udp dport 53 redirect to :5353
    iifname "veth-gw-lan" tcp dport { 1-52, 54-9049, 9051, 9053-65535 } redirect to :9040
  }
  chain input {
    type filter hook input priority filter; policy drop;
    iif "lo" accept; ct state established,related accept;
    iifname "veth-gw-lan" tcp dport { 9040, 9050, 9052, 9054 } accept
    iifname "veth-gw-lan" udp dport 5353 accept
  }
  chain forward { type filter hook forward priority filter; policy drop; }
  chain output {
    type filter hook output priority filter; policy drop;
    oif "lo" accept; ct state established,related accept;
    meta skuid "debian-tor" accept
  }
}`,
  gw_proton: `table inet tor_gateway_fw {
  chain dns_nat {
    type nat hook prerouting priority dstnat;
    iifname "veth-gw-lan" ip daddr 10.200.1.1 udp dport 53 dnat ip to <VPN_DNS>:53
    iifname "veth-gw-lan" ip daddr 10.200.1.1 tcp dport 53 dnat ip to <VPN_DNS>:53
  }
  chain postrouting { type nat hook postrouting priority srcnat; oifname "tun0" masquerade; }
  chain input { type filter hook input priority filter; policy drop; iif "lo" accept; ct state established,related accept; }
  chain forward {
    type filter hook forward priority filter; policy drop;
    iifname "veth-gw-lan" oifname "tun0" accept
    iifname "tun0" oifname "veth-gw-lan" ct state established,related accept
  }
  chain output {
    type filter hook output priority filter; policy drop;
    oif "lo" accept; ct state established,related accept;
    oifname "veth-gw-wan" ip daddr <VPN_SERVER_IPS> tcp dport { 443, 1194, 4569, 5060, 7770, 8443 } accept
    oifname "veth-gw-wan" ip daddr <VPN_SERVER_IPS> udp dport { 443, 1194, 4569, 5060, 7770, 8443 } accept
    oifname "tun0" accept
  }
}`,
  orch: `table inet orchestrator_fw {
  chain input { type filter hook input priority filter; policy drop; iif "lo" accept; ct state established,related accept; }
  chain forward {
    type filter hook forward priority filter; policy drop;
    ct state established,related accept
    iifname "veth-orch-lan" oifname "veth-orch-wan" tcp dport { 1-52, 54-65535 } accept
    iifname "veth-orch-lan" oifname "veth-orch-wan" udp dport 53 accept
  }
  chain postrouting { type nat hook postrouting priority srcnat; oifname "veth-orch-wan" masquerade; }
}`,
  host: `table inet hounddog_host {
  chain forward {
    type filter hook forward priority filter; policy drop;
    iifname "veth-host" oifname != "lo" ip saddr 10.200.0.2 accept
    iifname != "lo" oifname "veth-host" ip daddr 10.200.0.2 ct state established,related accept
  }
  chain postrouting {
    type nat hook postrouting priority srcnat;
    iifname "veth-host" oifname != "lo" ip saddr 10.200.0.2 masquerade
  }
}`,
  panic: `# Dual-stack emergency lockdown applied by /usr/local/sbin/hd-panic
rfkill block bluetooth 2>/dev/null || true
nft add table inet hd_panic_lock
nft add chain inet hd_panic_lock input   '{ type filter hook input   priority -500; policy drop; }'
nft add chain inet hd_panic_lock forward '{ type filter hook forward priority -500; policy drop; }'
nft add chain inet hd_panic_lock output  '{ type filter hook output  priority -500; policy drop; }'
nft add table inet6 hd_panic_lock6
nft add chain inet6 hd_panic_lock6 input   '{ type filter hook input   priority -500; policy drop; }'
nft add chain inet6 hd_panic_lock6 forward '{ type filter hook forward priority -500; policy drop; }'
nft add chain inet6 hd_panic_lock6 output  '{ type filter hook output  priority -500; policy drop; }'`
};

function switchCfgTab(key) {
  activeCfg = key;
  document.querySelectorAll('[id^="cfg-tab-"]').forEach(b => b.classList.remove('active'));
  document.getElementById(`cfg-tab-${key}`).classList.add('active');
  document.getElementById('cfg-viewer').textContent = configBlocks[key];
}

function copyCurrentCfg() {
  copyText(configBlocks[activeCfg], `Copied ${activeCfg}`);
}

// 7. Bilingual Content Dictionary
const i18n = {
  ar: {
    heroSubtitle: "الدليل الهندسي والتقني الشامل — توزيعة أمن سيبراني واختبار اختراق تعمل بالكامل في الذاكرة العشوائية",
    nav: ["01. الرام والنواة", "02. العزل الشبكي", "03. التحول والسجن", "04. جرد السكربتات (48)", "05. الخدمات والهوكس", "06. سجل الإصلاحات (26)", "07. اختبارات QEMU", "08. أوامر المشغل"],
    titles: [
      "الإقلاع الصامت في الذاكرة وتحصين النواة والعتاد",
      "هندسة العزل الشبكي رباعية الطبقات والجدار الناري المغلق",
      "التحول المعماري إلى البنية المزدوجة وسجن التطبيقات",
      "الجرد الكامل لجميع السكربتات والأدوات المخصصة (48 أداة)",
      "خدمات النظام، خطافات البناء الـ 14، وقوائم الحزم",
      "سجل الإصلاحات الهندسية الكامل (التجربة الحية + تدقيق QEMU)",
      "نتائج التدقيق الاستاتيكي ومصفوفة الاختبار الحية في QEMU",
      "مرجع أوامر المشغل السريع وتخصيصات الواجهة اليومية"
    ],
    netDiagTitle: "مخطط تدفق البيانات عبر مساحات الأسماء المعزولة (Chained NetNS Topology)",
    searchPlaceholder: "ابحث باسم السكربت أو المسار أو الوظيفة (مثل: hd-ns-enter, hd-panic, burp, bluetooth, watchdog)...",
    panicDesc: 'محاكاة تنفيذ <code class="inline-code" dir="ltr">sudo -n /usr/local/sbin/hd-panic</code> — قفل جميع المنافذ الشبكية والبلوتوث، مسح الذاكرة العشوائية، وإيقاف الطاقة فوراً:',
    panicClose: "إغلاق المحاكاة والعودة للتوثيق",
    sec01Cards: [
      {
        kicker: "LAYER 1 & 2 // MEMORY & ZERO-SWAP",
        color: "#10b981",
        title: "التشغيل الكامل في الرامات وتعطيل Swap",
        body: 'تمرر قائمة الإقلاع معاملات <code class="inline-code" dir="ltr">toram noswap</code> لنسخ <code class="inline-code" dir="ltr">filesystem.squashfs</code> بالكامل إلى <code class="inline-code" dir="ltr">tmpfs</code> داخل الرامات. كما تم ربط <code class="inline-code" dir="ltr">zramswap.service -> /dev/null</code> لضمان <strong style="color:#10b981;">0 active swap</strong>، مع تفعيل معاملات تسميم وتصفير الذاكرة <code class="inline-code" dir="ltr">init_on_alloc=1</code> و<code class="inline-code" dir="ltr">init_on_free=1</code> و<code class="inline-code" dir="ltr">page_poison=1</code> و<code class="inline-code" dir="ltr">slab_nomerge</code> وتعطيل Core Dumps.'
      },
      {
        kicker: "LAYER 3 & 5 // KERNEL & IDENTITY GUARD",
        color: "#38bdf8",
        title: "عزل العمليات وإغلاق ثغرات البروتوكولات",
        body: 'تعطيل <code class="inline-code" dir="ltr">ipv6.disable=1</code> بالكامل على مستوى النواة، وتصفير <code class="inline-code" dir="ltr">net.ipv4.tcp_timestamps=0</code> لمنع حساب مدة تشغيل الجهاز، وتركيب <code class="inline-code" dir="ltr">/proc</code> بخيار <code class="inline-code" dir="ltr">hidepid=2</code> (<code class="inline-code" dir="ltr">hidepid=invisible</code>). كما يقوم خطاف <code class="inline-code" dir="ltr">999-hounddog-identity-guard</code> بتفريغ <code class="inline-code" dir="ltr">/etc/machine-id</code> وربطه بـ <code class="inline-code" dir="ltr">/var/lib/dbus/machine-id</code> وتثبيت التوقيت العالمي <code class="inline-code" dir="ltr">UTC</code>.'
      },
      {
        kicker: "LAYER 4 & 6 // HARDWARE, DISKS & AIRPODS",
        color: "#f59e0b",
        title: "تمويه MAC وعزل الأقراص ودعم البلوتوث",
        body: 'تغيير عناوين MAC عشوائياً قبل الشبكة عبر <code class="inline-code" dir="ltr">hd-macspoof.service</code>، وإخفاء جميع الأقراص الصلبة الداخلية (<code class="inline-code" dir="ltr">UDISKS_IGNORE=1</code> عبر <code class="inline-code" dir="ltr">99-hounddog-no-automount.rules</code>)، ومراقبة سحب الفلاشة (<code class="inline-code" dir="ltr">hd-usb-check</code>). تم تفعيل <strong style="color:#a78bfa;">Bluetooth + AirPods</strong> (<code class="inline-code" dir="ltr">bluez</code>, <code class="inline-code" dir="ltr">blueman</code>, <code class="inline-code" dir="ltr">libspa-0.2-bluetooth</code>) مع ربطه بـ <code class="inline-code" dir="ltr">rfkill block bluetooth</code> في <code class="inline-code" dir="ltr">hd-panic</code>.'
      }
    ],
    sec01Zatoona: `
      <div style="color:#ff1e27;font-weight:800;font-size:15px;margin-bottom:4px;">⚡ الزتونة (الشرح المبسط):</div>
      <p style="margin:0;font-size:14.5px;color:#e6edf3;">
        تخيل إن النظام كله بيتحمل جوه الرامات زي السبورة الذكية ومفيش أي Swap أو ZRAM ممكن يكتب حرف واحد على هارد اللابتوب. هارداتك الداخلية مخفية تماماً كأنها مش راكبة، كارت الواي فاي بياخد MAC وهمي مع كل إقلاع، وسماعاتك الـ AirPods شغالة بالبلوتوث عادي جداً—لكن لو دست زرار <strong style="color:#ff1e27;">PANIC WIPE</strong> أو شدّيت الفلاشة من اللابتوب، النظام بيفصل النت والبلوتوث، يفرم الرامات بـ <code class="inline-code" dir="ltr">sdmem -fll</code>، ويفصل الكهرباء في أقل من ثانية.
      </p>`,
    pivotHtml: `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
        <span class="mono" dir="ltr" style="color:#a78bfa;font-size:12px;font-weight:800;">ARCHITECTURAL PIVOT // VPN-OVER-TOR (hd-pivot) ➔ DUAL-MODE (TOR ↔ PROTON)</span>
        <span class="hud-badge mono" dir="ltr" style="border-color:rgba(139,92,246,0.5);color:#a78bfa;">Why We Redesigned Routing</span>
      </div>
      <h3 style="margin:0 0 8px 0;font-size:17.5px;color:#ffffff;">لماذا انتقل النظام من نفق OpenVPN-over-Tor المتداخل إلى البنية المزدوجة المستقلة (Dual-Mode)؟</h3>
      <p style="margin:0 0 14px 0;font-size:14px;color:#cbd5e1;">
        في الإصدار الأولي، اعتمد النظام على تمرير نفق OpenVPN داخل شبكة Tor (<code class="inline-code" dir="ltr">hd-pivot</code> داخل <code class="inline-code" dir="ltr">ns_hounddog_tools</code>). ورغم قوة التخفي، كشفت الاختبارات العملية ثلاث عقبات هندسية أدت إلى الانتقال الكامل إلى بنية <strong>Dual-Mode</strong> المفصولة ذرياً:
      </p>
      <div class="table-wrap">
        <table class="tactical-table">
          <thead>
            <tr>
              <th>معيار المقارنة</th>
              <th>النموذج السابق: OpenVPN-over-Tor (<code class="inline-code" dir="ltr">hd-pivot</code>)</th>
              <th>النموذج الحالي: Dual-Mode (<code class="inline-code" dir="ltr">Tor Ghost ↔ Proton VPN</code>)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>الأداء وزمن الاستجابة (Latency)</strong></td>
              <td>مشكلة <strong>TCP-over-TCP Meltdown</strong>؛ تضاعف التأخير وانهيار الاتصال عند الفحص الكثيف أو استخدام التطبيقات الحية.</td>
              <td><strong>سرعة كاملة واستقرار تام</strong>: نفق OpenVPN مستقل عبر <code class="inline-code" dir="ltr">tun0</code> في <code class="inline-code" dir="ltr">ns_tor_gateway</code> عند تفعيل Proton، وتوجيه بصلي مباشر عند تفعيل Tor.</td>
            </tr>
            <tr>
              <td><strong>تجاوز الحجب وعقد الخروج</strong></td>
              <td>الاعتماد الدائم على استقرار دوائر Tor وحظر عقد الخروج في كثير من المنصات وخدمات الويب.</td>
              <td><strong>مرونة تشغيلية بضغطة زر</strong>: وضع <code class="inline-code" dir="ltr">Tor Ghost</code> (مع 4 جسور <code class="inline-code" dir="ltr">obfs4</code>) للتخفي الأقصى، ووضع <code class="inline-code" dir="ltr">Proton VPN</code> لتجاوز حظر Tor.</td>
            </tr>
            <tr>
              <td><strong>العزل ومنع التسريب عند السقوط</strong></td>
              <td>تشابك قواعد <code class="inline-code" dir="ltr">hd_pivot_guard</code> مع توجيه Tor الشفاف في نفس النطاق.</td>
              <td><strong>تبديل ذري وحارس قتل (&lt;3s)</strong>: <code class="inline-code" dir="ltr">hd-mode-switch</code> يقتل التطبيقات الشبكية، يعيد بناء <code class="inline-code" dir="ltr">nftables</code>، ويحقن DNS المدفوع ديناميكياً عبر <code class="inline-code" dir="ltr">hd-vpn-up</code>.</td>
            </tr>
          </tbody>
        </table>
      </div>`,
    dualmodeCards: [
      {
        border: "#ff1e27",
        title: 'وضع التخفي البصلي: <span class="mono" dir="ltr" style="color:#ff1e27;">TOR GHOST</span>',
        badge: "dog-tor.svg",
        badgeColor: "#ff1e27",
        items: [
          'يوجه كافة الاتصالات عبر شبكة Tor و4 جسور تمويه <code class="inline-code" dir="ltr">obfs4</code> لتجاوز الرقابة وحجب البصمة.',
          'عزل كامل للدوائر (<code class="inline-code" dir="ltr">IsolateSOCKSAuth IsolateClientAddr IsolateDestAddr IsolateDestPort</code>) على منافذ <code class="inline-code" dir="ltr">9050</code> و<code class="inline-code" dir="ltr">9054</code>.',
          'يمنع تشغيل <code class="inline-code" dir="ltr">hd-firefox-proton</code> نهائياً لحماية الجلسة من تسريب الهوية على عقد الخروج.'
        ]
      },
      {
        border: "#8b5cf6",
        title: 'وضع الاختراق السريع: <span class="mono" dir="ltr" style="color:#a78bfa;">PROTON VPN</span>',
        badge: "dog-proton.svg",
        badgeColor: "#a78bfa",
        items: [
          'ينشئ نفق OpenVPN مشفر (<code class="inline-code" dir="ltr">tun0</code>) من مصفوفة تضم 15 خادماً مع تدوير تلقائي لـ 3 دورات عبر الدول (<code class="inline-code" dir="ltr">NL → NO → US → MX</code>) بواسطة <code class="inline-code" dir="ltr">hd-vpn-watchdog</code>.',
          'يستخرج خادم DNS المدفوع من السيرفر عبر <code class="inline-code" dir="ltr">hd-vpn-up</code> إلى <code class="inline-code" dir="ltr">/run/hounddog-vpn-dns</code> ويوجهه ذرياً عبر <code class="inline-code" dir="ltr">dns_nat</code>.',
          'يسمح بتشغيل <code class="inline-code" dir="ltr">hd-firefox-proton</code> مع حارس يقتل المتصفح ويمسح <code class="inline-code" dir="ltr">~/.cache/hd-ff-proton</code> خلال أقل من 3 ثوانٍ عند انقطاع <code class="inline-code" dir="ltr">tun0</code>.'
        ]
      }
    ],
    sandboxCards: [
      {
        kicker: "PRIVILEGE ENTRY // /usr/local/sbin/hd-ns-enter",
        color: "#38bdf8",
        title: "بوابة الدخول المحصّنة ضد TOCTOU وتصعيد الصلاحيات",
        items: [
          '<strong>حماية TOCTOU عبر File Descriptor:</strong> يفتح مؤشر ملف مقفول <code class="inline-code" dir="ltr">exec {cmd_fd}&lt;"$CMD_PATH"</code> وينفذ مباشرة من <code class="inline-code" dir="ltr">/proc/self/fd/${cmd_fd}</code>.',
          '<strong>التحقق الثماني الصريح للملكية والصلاحيات:</strong> يتحقق من ملكية <code class="inline-code" dir="ltr">root:root</code> ويستخدم القناع الثماني <code class="inline-code" dir="ltr">(( 8#${file_mode} &amp; 8#0022 )) -eq 0</code> لقبول <code class="inline-code" dir="ltr">/usr/bin/bwrap</code> (<code class="inline-code" dir="ltr">4755</code>) بأمان.',
          '<strong>حل المسار الآمن ورفض الحقن:</strong> يثبت <code class="inline-code" dir="ltr">PATH</code> النظامي قبل <code class="inline-code" dir="ltr">readlink -f</code> ويرفض أي معاملات تحتوي على رموز حقن (<code class="inline-code" dir="ltr">; &amp; | ` $ &lt; &gt; ( )</code>).',
          '<strong>فرض <code class="inline-code" dir="ltr">NoNewPrivs=1</code>:</strong> يمرر التنفيذ عبر <code class="inline-code" dir="ltr">/usr/bin/setpriv --no-new-privs</code> لمنع اكتساب أي صلاحيات داخل السجن.'
        ]
      },
      {
        kicker: "APPLICATION SANDBOX // /usr/local/bin/hd-jail",
        color: "#10b981",
        title: "سجن Xephyr + Bubblewrap وقائمة الـ 46 أداة",
        items: [
          '<strong>سيرفر X11 متداخل (<code class="inline-code" dir="ltr">Xephyr :10..:99</code>):</strong> يعزل نوافذ المتصفحات والأدوات عن سطح المكتب الأساسي بملف مصادقة <code class="inline-code" dir="ltr">mcookie</code> مستقل و<code class="inline-code" dir="ltr">-nolisten tcp</code> لمنع التجسس على لوحة المفاتيح.',
          '<strong>حاوية <code class="inline-code" dir="ltr">bwrap</code>:</strong> تربط نظام الملفات للقراءة فقط (<code class="inline-code" dir="ltr">--ro-bind / /</code>)، وتعزل <code class="inline-code" dir="ltr">--unshare-pid --unshare-uts --unshare-ipc --unshare-cgroup --unshare-user --unshare-net</code>، وتسقط كافة القدرات (<code class="inline-code" dir="ltr">--cap-drop ALL</code>).',
          '<strong>قائمة السماح الصارمة (<code class="inline-code" dir="ltr">hd-tool-shell</code>):</strong> تفحص الأداة ضمن قائمة <strong style="color:#ffffff;">46 أداة هجومية معتمدة</strong> وترفض أي أمر غير مدرج <em>قبل</em> تشغيل <code class="inline-code" dir="ltr">Xephyr</code>.'
        ]
      }
    ],
    metricsLabels: [
      "26/26 فحصاً ناجحاً جاهز لبناء الـ ISO",
      "0 أخطاء صياغة • 0 مشاكل صلاحيات",
      "صلاحيات sudoers وكافة السكربتات سليمة"
    ],
    uxHotkeysHtml: `
      <div class="card">
        <h3 style="margin:0 0 8px 0;font-size:16.5px;color:#ffffff;">الهوية البصرية وتنظيم بيئة XFCE</h3>
        <ul style="margin:0;padding-inline-start:20px;font-size:13.5px;color:#cbd5e1;">
          <li>ثيم <code class="inline-code" dir="ltr">Adwaita-dark</code> مع أيقونات <code class="inline-code" dir="ltr">Papirus-Dark</code> وإشعارات <code class="inline-code" dir="ltr">Smoke</code>، وبارات شفافة (<code class="inline-code" dir="ltr">rgba(0.04, 0.04, 0.06, 0.78)</code>) مع إخفاء تلقائي للدوك السفلي لحماية شعار الخلفية.</li>
          <li>تنظيم سطح المكتب تلقائياً عبر <code class="inline-code" dir="ltr">hd-session-init</code> ونقل المستندات إلى <code class="inline-code" dir="ltr">~/Desktop/Docs</code> وتوثيق ملفات <code class="inline-code" dir="ltr">.desktop</code> بـ <code class="inline-code" dir="ltr">gio set metadata::trusted true</code>.</li>
          <li>تعيين <code class="inline-code" dir="ltr">Atril</code> عارضاً افتراضياً لملفات PDF و<code class="inline-code" dir="ltr">Ristretto</code> للصور مع دعم تعدد الشاشات عبر <code class="inline-code" dir="ltr">xrandr</code>.</li>
        </ul>
      </div>
      <div class="card">
        <h3 style="margin:0 0 8px 0;font-size:16.5px;color:#ffffff;">اختصارات لوحة المفاتيح للمشغل (Hotkeys)</h3>
        <div class="mono" dir="ltr" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;font-size:12px;">
          <div class="hud-badge"><strong>Super</strong> → Rofi Tactical Menu</div>
          <div class="hud-badge"><strong>Ctrl + Alt + G</strong> → Ghost Terminal</div>
          <div class="hud-badge"><strong>Alt + Shift</strong> → English / العربية (us,ara)</div>
          <div class="hud-badge"><strong>Print</strong> → Full Screenshot</div>
          <div class="hud-badge"><strong>Shift + Print</strong> → Region Screenshot</div>
          <div class="hud-badge" style="color:#ff1e27;"><strong>PANIC WIPE</strong> → Instant RAM Zero &amp; Halt</div>
        </div>
      </div>`
  },
  en: {
    heroSubtitle: "Comprehensive Engineering & Architectural Documentation — Amnesic RAM-Only Security & Privacy Linux Architecture",
    nav: ["01. RAM & Kernel", "02. NetNS Isolation", "03. Pivot & Sandbox", "04. Scripts (48)", "05. Services & Hooks", "06. Changelog (26)", "07. QEMU Matrix", "08. Operator CLI"],
    titles: [
      "Amnesic RAM-Only Boot & 6-Layer Kernel/Hardware Hardening",
      "4-Layer Network Namespace Architecture & Fail-Closed nftables",
      "Architectural Pivot (VPN-over-Tor ➔ Dual-Mode) & App Sandboxing",
      "Complete Inventory of Custom Scripts & Daemons (48 Executables)",
      "Systemd Units, 14 Live-Build Hooks & Package Lists",
      "Complete Engineering Changelog (Laptop Live Audit + QEMU Runtime)",
      "Static Audit Metrics & Interactive QEMU Runtime Verification Matrix",
      "Operator CLI Quick Reference & Tactical Dark UX"
    ],
    netDiagTitle: "Packet Flow Across Chained Isolated Network Namespaces (4-Layer NetNS)",
    searchPlaceholder: "Search scripts by name, path, or function (e.g., hd-ns-enter, hd-panic, burp, bluetooth, watchdog)...",
    panicDesc: 'Simulating <code class="inline-code" dir="ltr">sudo -n /usr/local/sbin/hd-panic</code> — blocking RF/Bluetooth, locking IPv4/IPv6/FORWARD, scrubbing RAM, and triggering immediate poweroff:',
    panicClose: "Close Simulation & Return to Documentation",
    sec01Cards: [
      {
        kicker: "LAYER 1 & 2 // MEMORY & ZERO-SWAP",
        color: "#10b981",
        title: "100% RAM Execution & Zero-Swap Enforcement",
        body: 'GRUB passes <code class="inline-code">toram noswap</code> to copy <code class="inline-code">filesystem.squashfs</code> completely into RAM (<code class="inline-code">tmpfs</code>). <code class="inline-code">zramswap.service</code> is masked to <code class="inline-code">/dev/null</code> guaranteeing <strong style="color:#10b981;">0 active swap</strong>, alongside <code class="inline-code">init_on_alloc=1</code>, <code class="inline-code">init_on_free=1</code>, <code class="inline-code">page_poison=1</code>, <code class="inline-code">slab_nomerge</code>, and disabled core dumps.'
      },
      {
        kicker: "LAYER 3 & 5 // KERNEL & IDENTITY GUARD",
        color: "#38bdf8",
        title: "Process Isolation & Protocol Leak Closure",
        body: 'Disables <code class="inline-code">ipv6.disable=1</code> at the kernel level, zeroes <code class="inline-code">net.ipv4.tcp_timestamps=0</code> to prevent uptime fingerprinting, and mounts <code class="inline-code">/proc</code> with <code class="inline-code">hidepid=2</code> (<code class="inline-code">hidepid=invisible</code>). Hook <code class="inline-code">999-hounddog-identity-guard</code> truncates <code class="inline-code">/etc/machine-id</code>, symlinks <code class="inline-code">/var/lib/dbus/machine-id</code>, and enforces <code class="inline-code">UTC</code> timezone.'
      },
      {
        kicker: "LAYER 4 & 6 // HARDWARE, DISKS & AIRPODS",
        color: "#f59e0b",
        title: "Pre-Network MAC Spoofing, Disk Masking & AirPods",
        body: 'Randomizes all NIC MAC addresses pre-network via <code class="inline-code">hd-macspoof.service</code>, masks all internal drives (<code class="inline-code">UDISKS_IGNORE=1</code> via <code class="inline-code">99-hounddog-no-automount.rules</code>), and monitors USB pull (<code class="inline-code">hd-usb-check</code>). Enables <strong style="color:#a78bfa;">Bluetooth + AirPods</strong> (<code class="inline-code">bluez</code>, <code class="inline-code">blueman</code>, <code class="inline-code">libspa-0.2-bluetooth</code>) linked to <code class="inline-code">rfkill block bluetooth</code> inside <code class="inline-code">hd-panic</code>.'
      }
    ],
    sec01Zatoona: `
      <div style="color:#ff1e27;font-weight:800;font-size:15px;margin-bottom:4px;">⚡ Executive Summary (TL;DR):</div>
      <p style="margin:0;font-size:14.5px;color:#e6edf3;">
        The entire OS lives strictly in volatile RAM with zero swap or ZRAM touching internal disks. Host drives are invisible via <code class="inline-code">udev</code>, MAC addresses randomize before every network bring-up, and wireless AirPods work seamlessly—while clicking <strong style="color:#ff1e27;">PANIC WIPE</strong> or pulling the USB drive kills RF/network, overwrites RAM via <code class="inline-code">sdmem -fll</code>, and cuts power in under a second.
      </p>`,
    pivotHtml: `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
        <span class="mono" style="color:#a78bfa;font-size:12px;font-weight:800;">ARCHITECTURAL PIVOT // VPN-OVER-TOR (hd-pivot) ➔ DUAL-MODE (TOR ↔ PROTON)</span>
        <span class="hud-badge mono" style="border-color:rgba(139,92,246,0.5);color:#a78bfa;">Why We Redesigned Routing</span>
      </div>
      <h3 style="margin:0 0 8px 0;font-size:17.5px;color:#ffffff;">Why HoundDog OS Migrated from Nested OpenVPN-over-Tor (hd-pivot) to Isolated Dual-Mode Routing</h3>
      <p style="margin:0 0 14px 0;font-size:14px;color:#cbd5e1;">
        Early builds routed an OpenVPN tunnel nested inside Tor (<code class="inline-code">hd-pivot</code> inside <code class="inline-code">ns_hounddog_tools</code>). Real-world testing exposed three critical bottlenecks that drove the architectural pivot to an atomically isolated <strong>Dual-Mode</strong> engine:
      </p>
      <div class="table-wrap">
        <table class="tactical-table">
          <thead>
            <tr>
              <th>Architectural Dimension</th>
              <th>Legacy Model: OpenVPN-over-Tor (<code class="inline-code">hd-pivot</code>)</th>
              <th>Current Model: Dual-Mode (<code class="inline-code">Tor Ghost ↔ Proton VPN</code>)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Throughput &amp; Latency</strong></td>
              <td>Suffered from <strong>TCP-over-TCP meltdown</strong>, compounding latency and causing timeouts during heavy scans or interactive web apps.</td>
              <td><strong>Full Wire Speed &amp; Stability</strong>: Dedicated OpenVPN <code class="inline-code">tun0</code> inside <code class="inline-code">ns_tor_gateway</code> in Proton mode, or direct onion routing in Tor mode.</td>
            </tr>
            <tr>
              <td><strong>Censorship &amp; Exit-Node Blocks</strong></td>
              <td>Permanently bound to Tor circuit stability and widespread Tor exit-node blocks across modern web services.</td>
              <td><strong>One-Click Operational Agility</strong>: <code class="inline-code">Tor Ghost</code> (with 4 <code class="inline-code">obfs4</code> bridges) for maximum anonymity; <code class="inline-code">Proton VPN</code> to bypass Tor blocks.</td>
            </tr>
            <tr>
              <td><strong>Fail-Closed Leak Prevention</strong></td>
              <td>Overlapping <code class="inline-code">hd_pivot_guard</code> rules competing with transparent Tor redirection in the same namespace.</td>
              <td><strong>Atomic Switching &amp; &lt;3s Watchdog</strong>: <code class="inline-code">hd-mode-switch</code> kills net apps, rewrites <code class="inline-code">nftables</code>, injects pushed VPN DNS via <code class="inline-code">hd-vpn-up</code>, and kills/wipes Firefox within 3s on drop.</td>
            </tr>
          </tbody>
        </table>
      </div>`,
    dualmodeCards: [
      {
        border: "#ff1e27",
        title: 'Onion Stealth Mode: <span class="mono" style="color:#ff1e27;">TOR GHOST</span>',
        badge: "dog-tor.svg",
        badgeColor: "#ff1e27",
        items: [
          'Routes all traffic through Tor and 4 <code class="inline-code">obfs4</code> pluggable transport bridges to defeat DPI and censorship.',
          'Full stream isolation (<code class="inline-code">IsolateSOCKSAuth IsolateClientAddr IsolateDestAddr IsolateDestPort</code>) on ports <code class="inline-code">9050</code> and <code class="inline-code">9054</code>.',
          'Strictly blocks <code class="inline-code">hd-firefox-proton</code> from launching in Tor mode to prevent exit-node correlation.'
        ]
      },
      {
        border: "#8b5cf6",
        title: 'High-Speed Mode: <span class="mono" style="color:#a78bfa;">PROTON VPN</span>',
        badge: "dog-proton.svg",
        badgeColor: "#a78bfa",
        items: [
          'Establishes an encrypted OpenVPN tunnel (<code class="inline-code">tun0</code>) from a 15-server pool with 3-cycle multi-country failover (<code class="inline-code">NL → NO → US → MX</code>) via <code class="inline-code">hd-vpn-watchdog</code>.',
          'Extracts server-pushed VPN DNS via <code class="inline-code">hd-vpn-up</code> to <code class="inline-code">/run/hounddog-vpn-dns</code> and enforces atomic <code class="inline-code">dns_nat</code> redirection.',
          'Enables <code class="inline-code">hd-firefox-proton</code> guarded by a 1-second watchdog that terminates the browser and wipes <code class="inline-code">~/.cache/hd-ff-proton</code> within &lt;3s if <code class="inline-code">tun0</code> drops.'
        ]
      }
    ],
    sandboxCards: [
      {
        kicker: "PRIVILEGE ENTRY // /usr/local/sbin/hd-ns-enter",
        color: "#38bdf8",
        title: "TOCTOU-Free & Kernel-Hardened Namespace Entry Gate",
        items: [
          '<strong>FD-Based TOCTOU Protection:</strong> Locks a file descriptor <code class="inline-code">exec {cmd_fd}&lt;"$CMD_PATH"</code> and executes directly via <code class="inline-code">/proc/self/fd/${cmd_fd}</code>.',
          '<strong>Explicit Octal Permission &amp; Ownership Checks:</strong> Verifies <code class="inline-code">root:root</code> ownership and uses explicit base-8 <code class="inline-code">(( 8#${file_mode} &amp; 8#0022 )) -eq 0</code> so setuid <code class="inline-code">/usr/bin/bwrap</code> (<code class="inline-code">4755</code>) passes safely.',
          '<strong>Safe PATH Resolution &amp; Injection Rejection:</strong> Pins system <code class="inline-code">PATH</code> before <code class="inline-code">readlink -f</code> and rejects shell metacharacters (<code class="inline-code">; &amp; | ` $ &lt; &gt; ( )</code>) in all arguments.',
          '<strong>Kernel <code class="inline-code">NoNewPrivs=1</code> Enforcement:</strong> Chains execution through <code class="inline-code">/usr/bin/setpriv --no-new-privs</code> to block privilege escalation inside the sandbox.'
        ]
      },
      {
        kicker: "APPLICATION SANDBOX // /usr/local/bin/hd-jail",
        color: "#10b981",
        title: "Nested Xephyr + Bubblewrap Jail & 46-Tool Allowlist",
        items: [
          '<strong>Nested X11 Server (<code class="inline-code">Xephyr :10..:99</code>):</strong> Isolates browser and tool windows from the host X11 display using a dedicated <code class="inline-code">mcookie</code> and <code class="inline-code">-nolisten tcp</code> to block keylogging.',
          '<strong><code class="inline-code">bwrap</code> Container:</strong> Mounts root read-only (<code class="inline-code">--ro-bind / /</code>), isolates <code class="inline-code">--unshare-pid --unshare-uts --unshare-ipc --unshare-cgroup --unshare-user --unshare-net</code>, and drops all capabilities (<code class="inline-code">--cap-drop ALL</code>).',
          '<strong>Pre-Spawn Allowlist (<code class="inline-code">hd-tool-shell</code>):</strong> Validates requested binaries against <strong style="color:#ffffff;">46 approved security tools</strong> and rejects unauthorized commands <em>before</em> spawning <code class="inline-code">Xephyr</code>.'
        ]
      }
    ],
    metricsLabels: [
      "26/26 Pre-Build Checks Passed — Ready for ISO",
      "0 Syntax Errors • 0 Permission Issues",
      "Sudoers Policy & All Shell Scripts Validated"
    ],
    uxHotkeysHtml: `
      <div class="card">
        <h3 style="margin:0 0 8px 0;font-size:16.5px;color:#ffffff;">Tactical Dark Visual Identity &amp; XFCE Automation</h3>
        <ul style="margin:0;padding-inline-start:20px;font-size:13.5px;color:#cbd5e1;">
          <li><code class="inline-code">Adwaita-dark</code> GTK theme, <code class="inline-code">Papirus-Dark</code> icons, <code class="inline-code">Smoke</code> notifications, translucent panels (<code class="inline-code">rgba(0.04, 0.04, 0.06, 0.78)</code>), and auto-hiding bottom dock to preserve the central emblem.</li>
          <li>Automated desktop organization via <code class="inline-code">hd-session-init</code> moving loose docs to <code class="inline-code">~/Desktop/Docs</code> and signing <code class="inline-code">.desktop</code> launchers via <code class="inline-code">gio set metadata::trusted true</code>.</li>
          <li>Default viewers configured (<code class="inline-code">Atril</code> for PDF, <code class="inline-code">Ristretto</code> for images) with multi-monitor wallpaper detection via <code class="inline-code">xrandr</code>.</li>
        </ul>
      </div>
      <div class="card">
        <h3 style="margin:0 0 8px 0;font-size:16.5px;color:#ffffff;">Operator Keyboard Shortcuts (Hotkeys)</h3>
        <div class="mono" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;font-size:12px;">
          <div class="hud-badge"><strong>Super</strong> → Rofi Tactical Menu</div>
          <div class="hud-badge"><strong>Ctrl + Alt + G</strong> → Ghost Terminal</div>
          <div class="hud-badge"><strong>Alt + Shift</strong> → English / العربية (us,ara)</div>
          <div class="hud-badge"><strong>Print</strong> → Full Screenshot</div>
          <div class="hud-badge"><strong>Shift + Print</strong> → Region Screenshot</div>
          <div class="hud-badge" style="color:#ff1e27;"><strong>PANIC WIPE</strong> → Instant RAM Zero &amp; Halt</div>
        </div>
      </div>`
  }
};

// 8. Complete Inventory of 48 Custom Scripts (Bilingual)
const allScripts = [
  { name: "hd", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd", ar: "واجهة التحكم الرئيسية الموحدة (torbrowser, burp, ip, panic, vpn, clean, windows, shell).", en: "Unified command dispatcher (torbrowser, burp, ip, panic, vpn, clean, windows, shell)." },
  { name: "hd-exec", dir: "bin", tags: ["net"], path: "/usr/local/bin/hd-exec", ar: "تنفيذ المشغلات المعتمدة داخل ns_hounddog_tools عبر بوابة hd-ns-enter.", en: "Executes allowlisted launchers inside ns_hounddog_tools via hd-ns-enter." },
  { name: "hd-shell", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-shell", ar: "تشغيل التيرمينال المعزول (xfce4-terminal) داخل ns_hounddog_tools مع HD_GHOST=1.", en: "Launches isolated xfce4-terminal inside ns_hounddog_tools with HD_GHOST=1." },
  { name: "hd-tool-shell", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-tool-shell", ar: "مشغل أدوات الاختراق مع التحقق من قائمة الـ 46 أداة ورفض الرموز الخاصة قبل Xephyr.", en: "Runs security tools against a 46-tool allowlist with pre-Xephyr metacharacter validation." },
  { name: "hd-jail", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-jail", ar: "سجن Xephyr (:10..:99) + Bubblewrap (--cap-drop ALL --unshare-*) داخل النطاق المعزول.", en: "Nested Xephyr (:10..:99) + Bubblewrap (--cap-drop ALL --unshare-*) application sandbox." },
  { name: "hd-torbrowser", dir: "bin", tags: ["net", "tools"], path: "/usr/local/bin/hd-torbrowser", ar: "تشغيل Tor Browser عبر SOCKS 10.200.1.1:9050 مع تعطيل WebRTC وبروفايل مؤقت.", en: "Launches Tor Browser over SOCKS 10.200.1.1:9050 with WebRTC disabled and ephemeral profile." },
  { name: "hd-firefox-proton", dir: "bin", tags: ["net", "tools"], path: "/usr/local/bin/hd-firefox-proton", ar: "متصفح Firefox ESR حصري لوضع Proton مع حارس قتل كل 1 ثانية ومسح البروفايل.", en: "Proton-exclusive Firefox ESR guarded by a 1s watchdog that kills & wipes profile on VPN drop." },
  { name: "hd-ghost-terminal", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-ghost-terminal", ar: "غلاف تشغيل Ghost Terminal عبر hd-jail xfce4-terminal.", en: "Wrapper launching Ghost Terminal inside hd-jail xfce4-terminal." },
  { name: "hd-new-ip", dir: "bin", tags: ["net"], path: "/usr/local/bin/hd-new-ip", ar: "تغيير دائرة Tor وعنوان الخروج فوراً عبر SIGNAL NEWNYM وعرض الدولة الجديدة.", en: "Rotates Tor circuit via SIGNAL NEWNYM and displays new exit IP + country." },
  { name: "hd-new-session", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-new-session", ar: "تنظيف الجلسة: مسح ~/.cache/hd-* وتطهير الحافظة وتدوير دائرة Tor.", en: "Wipes ~/.cache/hd-*, clears X11 clipboard, and rotates Tor circuit." },
  { name: "hd-status", dir: "bin", tags: ["net", "tools"], path: "/usr/local/bin/hd-status", ar: "نافذة تحكم تكتيكية (yad) تعرض حالة Tor/Proton وعنوان الخروج وأزرار التحكم.", en: "Tactical HUD popup (yad) showing tunnel status, exit IP, and quick action buttons." },
  { name: "hd-hud", dir: "bin", tags: ["net", "tools"], path: "/usr/local/bin/hd-hud", ar: "تغذية الشريط العلوي (genmon) بحالة النفق وعنوان الخروج والرامات.", en: "Feeds XFCE top panel genmon widget with live tunnel, server, RAM, and UTC status." },
  { name: "hd-proton-next", dir: "bin", tags: ["net"], path: "/usr/local/bin/hd-proton-next", ar: "الانتقال اليدوي السريع إلى خادم Proton VPN التالي في نفس الدولة.", en: "Manually rotates to the next Proton VPN server in the active country pool." },
  { name: "hd-vuln-intel", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-vuln-intel", ar: "جلب واستعلام ثغرات CVE داخل حاوية hd-jail المعزولة.", en: "Queries CVE/vulnerability intelligence inside the isolated hd-jail container." },
  { name: "hd-clipwipe", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-clipwipe", ar: "مسح الحافظة (Clipboard & Primary) تلقائياً كل 45 ثانية عبر تتبع SHA256.", en: "Auto-wipes X11 primary and clipboard selections after 45s idle via SHA256 tracking." },
  { name: "hd-drop", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-drop", ar: "حذف الملفات نهائياً عبر secure-delete (srm/shred) وتشفيرها بـ GPG.", en: "Securely shreds sensitive files (srm/shred) and encrypts payloads with GPG AES-256." },
  { name: "hd-press", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-press", ar: "فصل وحدات المايكروفون والكاميرا من النواة عبر modprobe -r.", en: "Hardware kill-switch unloading audio/webcam kernel modules via modprobe -r." },
  { name: "hd-mic", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-mic", ar: "كتم/تشغيل المايكروفون الافتراضي فوراً عبر pactl.", en: "Toggles default microphone mute state immediately via pactl." },
  { name: "hd-rofi / hd-rofi-*", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-rofi*", ar: "قوائم Rofi المصنفة (OpSec, Pentest, ISO, System) عند الضغط على Super.", en: "Categorized Rofi tactical launchers (OpSec, Pentest, ISO, System) bound to Super." },
  { name: "hd-launcher", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-launcher", ar: "مشغل التطبيقات الموحد داخل حاوية hd-jail.", en: "Unified application launcher routing GUI apps through hd-jail." },
  { name: "hd-session-init", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-session-init", ar: "تهيئة سطح المكتب، توثيق ملفات .desktop، وضبط الشاشات عند تسجيل الدخول.", en: "Initializes XFCE desktop, signs .desktop icons, and applies multi-monitor wallpapers." },
  { name: "hd-burp", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-burp", ar: "تشغيل BurpSuite معزولاً مع ضبط بروكسي Tor 9054 وتحديد الرامات -Xmx1280m.", en: "Runs BurpSuite inside hd-jail preconfigured for Tor SOCKS 9054 with -Xmx1280m RAM cap." },
  { name: "hd-anonmeta-gui", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-anonmeta-gui", ar: "واجهة رسومية لحذف البيانات الوصفية وEXIF من الصور والمستندات.", en: "Graphical wrapper for stripping EXIF and document metadata." },
  { name: "anonmeta", dir: "bin", tags: ["tools"], path: "/usr/local/bin/anonmeta", ar: "أداة Python لحذف البيانات الوصفية عبر exiftool (/opt/AnonMeta/anonmeta.py).", en: "Python CLI metadata scrubber powered by exiftool (/opt/AnonMeta/anonmeta.py)." },
  { name: "hd-apt", dir: "bin", tags: ["net", "tools"], path: "/usr/local/bin/hd-apt", ar: "تشغيل apt-get حصرياً عبر شبكة Tor المعزولة لتثبيت حزم مؤقتة في الرامات.", en: "Executes apt-get strictly over Tor inside ns_hounddog_tools for ephemeral RAM installs." },
  { name: "hd-windows-mode", dir: "bin", tags: ["tools"], path: "/usr/local/bin/hd-windows-mode", ar: "تمويه بصري يحوّل مظهر XFCE إلى واجهة Windows 10 عند الحاجة.", en: "Visual camouflage mode transforming XFCE into a Windows 10 decoy desktop." },
  { name: "nmap-tor", dir: "bin", tags: ["net", "tools"], path: "/usr/local/bin/nmap-tor", ar: "تغليف Nmap للعمل بمسح TCP Connect عبر بروكسي Tor 9054.", en: "Wraps Nmap for TCP Connect (-sT -Pn) scanning over Tor SOCKS 9054." },
  { name: "subfinder", dir: "bin", tags: ["tools"], path: "/usr/local/bin/subfinder", ar: "أداة استطلاع واكتشاف النطاقات الفرعية داخل بيئة العزل.", en: "Subdomain discovery tool pre-installed for isolated reconnaissance." },

  { name: "hd-ns-enter", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-ns-enter", ar: "بوابة الدخول المميزة للنطاق المعزول بحماية FD TOCTOU وفحص ثماني 8# وsetpriv --no-new-privs.", en: "Privileged NetNS entry gate with FD-based TOCTOU lock, base-8 perm check, and setpriv --no-new-privs." },
  { name: "hd-mode-switch", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-mode-switch", ar: "محرك التبديل الذري بين Tor وProton مع إنهاء التطبيقات وإعادة كتابة nftables.", en: "Atomic mode switcher (Tor ↔ Proton) killing net apps and rewriting nftables rulesets." },
  { name: "hd-vpn-watchdog", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-vpn-watchdog", ar: "حارس التعافي التلقائي لـ Proton VPN عبر 3 دورات (NL→NO→US→MX) مع قياس RTT.", en: "Proton VPN 3-cycle auto-failover daemon (NL→NO→US→MX) with RTT server scoring." },
  { name: "hd-vpn-up", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-vpn-up", ar: "استخراج DNS المدفوع من OpenVPN إلى /run/hounddog-vpn-dns وتحديث nftables.", en: "Extracts server-pushed VPN DNS into /run/hounddog-vpn-dns and updates nftables dns_nat." },
  { name: "hd-kill-net-apps", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-kill-net-apps", ar: "إنهاء جميع التطبيقات الشبكية في ns_hounddog_tools والجلسة عند تبديل الأوضاع.", en: "Terminates all networked processes in ns_hounddog_tools and user session on mode switch." },
  { name: "hd-tor-ctl", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-tor-ctl", ar: "وسيط التحكم في Tor ControlPort (9051) بقائمة أوامر بيضاء صارمة.", en: "Strict allowlist wrapper for Tor ControlPort (9051) cookie-authenticated commands." },
  { name: "hd-bridges", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-bridges", ar: "إدارة جسور obfs4 في hounddog-torrc (--gui, --list, --clear) وإعادة تحميل Tor.", en: "Manages obfs4 bridges in hounddog-torrc (--gui, --list, --clear) and reloads Tor." },
  { name: "hd-hud-probe", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-hud-probe", ar: "فحص حالة دوائر Tor وعنوان الخروج وسلامة مساحات الأسماء وجداول nftables.", en: "Probes Tor circuit readiness, exit IP, NetNS health, and active nftables tables." },
  { name: "hd-panic", dir: "sbin", tags: ["net", "tools"], path: "/usr/local/sbin/hd-panic", ar: "الإغلاق الطارئ: قفل IPv4/IPv6/FORWARD، قطع البلوتوث، مسح الرامات بـ sdmem، وإطفاء الطاقة.", en: "Emergency wipe: locks IPv4/IPv6/FORWARD, blocks Bluetooth, scrubs RAM via sdmem, and powers off." },
  { name: "hd-macspoof", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-macspoof", ar: "تغيير عناوين MAC عشوائياً عند الإقلاع قبل تفعيل بطاقات الشبكة.", en: "Randomizes hardware MAC addresses at boot prior to network initialization." },
  { name: "hd-mac-decoy", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-mac-decoy", ar: "توليد عناوين MAC صالحة بهويات شركات مصنعة حقيقية (Dell/Lenovo/Intel).", en: "Generates realistic vendor-OUI MAC addresses (Dell/Lenovo/Intel/Apple)." },
  { name: "hd-hw", dir: "sbin", tags: ["tools"], path: "/usr/local/sbin/hd-hw", ar: "جرد وفحص العتاد ومراقبة موارد المعالج والذاكرة والأقراص.", en: "Hardware inventory and CPU/RAM/storage telemetry reporter." },
  { name: "hd-usb-check", dir: "sbin", tags: ["tools"], path: "/usr/local/sbin/hd-usb-check", ar: "حارس سحب فلاشة الإقلاع (/dev/disk/by-label/HOUNDDOG) في وضع toram لتشغيل hd-panic.", en: "Monitors boot USB removal (/dev/disk/by-label/HOUNDDOG) in toram mode and triggers hd-panic." },
  { name: "hd-health", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-health", ar: "مراقبة دورية (كل 5 ثوانٍ) لاستمرارية Tor/VPN وسلامة قواعد الجدار الناري.", en: "5-second supervisor ensuring Tor/VPN liveness and nftables table integrity." },
  { name: "hd-nft-apply", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-nft-apply", ar: "التحقق الذري من قواعد nftables (nft -c -f) قبل تطبيقها.", en: "Validates nftables syntax (nft -c -f) before atomic ruleset reload." },
  { name: "hd-pivot", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hd-pivot", ar: "تشغيل نفق OpenVPN-over-Tor الاختياري مع حماية جدول inet hd_pivot_guard (تم استبداله في الوضع الافتراضي بـ Dual-Mode).", en: "Optional OpenVPN-over-Tor tunnel with hd_pivot_guard (superseded by Dual-Mode architecture)." },
  { name: "hounddog-sanitize", dir: "sbin", tags: ["tools"], path: "/usr/local/sbin/hounddog-sanitize", ar: "تطهير /tmp/hd-*، حالة Tor، وكاش المتصفحات عند الإغلاق أو الطوارئ.", en: "Wipes /tmp/hd-*, Tor state, and browser caches on shutdown or panic." },
  { name: "hounddog-watchdog.sh", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/hounddog-watchdog.sh", ar: "حارس التدقيق الأمني المستمر كل 5 ثوانٍ لمنع تسريب IPv6 أو تعديل DNS.", en: "5-second continuous security self-heal daemon enforcing IPv6 lock, NetNS, and DNS integrity." },
  { name: "hounddog-boot-harden.sh", dir: "sbin", tags: ["tools"], path: "/usr/local/sbin/hounddog-boot-harden.sh", ar: "تطبيق طبقات تحصين النواة الست قبل بدء الشبكة.", en: "Applies 6-layer memory, kernel, hidepid, hardware, and USB-guard hardening pre-network." },
  { name: "hounddog-panic-wipe.sh / init-hounddog-net.sh", dir: "sbin", tags: ["net"], path: "/usr/local/sbin/init-hounddog-net.sh", ar: "تهيئة مساحات الأسماء الثلاث وأزواج veth وتشغيل Tor، وسكربت المسح الطارئ.", en: "Initializes the 3 NetNS, veth pairs, nftables, and Tor bootstrap; plus panic wipe routine." }
];

function setScriptFilter(f) {
  scriptFilter = f;
  document.querySelectorAll('[id^="sfilt-"]').forEach(b => b.classList.remove('active'));
  document.getElementById(`sfilt-${f}`).classList.add('active');
  renderScripts();
}

function renderScripts() {
  const q = document.getElementById('script-search').value.toLowerCase().trim();
  const filtered = allScripts.filter(s => {
    const desc = s[currentLang];
    const matchCat = scriptFilter === 'all' || s.dir === scriptFilter || s.tags.includes(scriptFilter);
    const matchQ = !q || s.name.toLowerCase().includes(q) || s.path.toLowerCase().includes(q) || desc.toLowerCase().includes(q);
    return matchCat && matchQ;
  });
  document.getElementById('script-counter').textContent = `Showing ${filtered.length} / ${allScripts.length} Scripts`;
  document.getElementById('scripts-grid').innerHTML = filtered.map(s => `
    <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <span class="mono" dir="ltr" style="font-weight:700;font-size:13px;color:#38bdf8;">${s.name}</span>
          <span class="hud-badge mono" dir="ltr" style="font-size:10px;padding:2px 7px;">/${s.dir}</span>
        </div>
        <p style="margin:0;font-size:13.5px;color:#cbd5e1;">${s[currentLang]}</p>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:8px;border-top:1px solid #192130;" class="mono" dir="ltr">
        <span style="font-size:11px;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${s.path}</span>
        <button onclick="copyText('${s.path}', 'Copied: ${s.name}')" class="tab-btn" style="padding:2px 8px;font-size:10.5px;">Copy</button>
      </div>
    </div>
  `).join('');
}

// 9. Complete Changelog (26 Fixes: 11 QEMU & Pivot + 15 Laptop Live Audit)
const changelogItems = [
  { group: "qemu", arTitle: "Architectural Pivot: التحول من OpenVPN-over-Tor إلى Dual-Mode", enTitle: "Architectural Pivot: Migrated from OpenVPN-over-Tor to Dual-Mode", arFix: "فصل وضع Tor Ghost عن وضع Proton VPN عبر hd-mode-switch للقضاء على اختناق TCP-over-TCP وحظر عقد خروج Tor.", enFix: "Replaced nested hd-pivot with atomically isolated Tor Ghost ↔ Proton VPN modes to eliminate TCP-over-TCP meltdown and exit-node blocks." },
  { group: "qemu", arTitle: "hd-ns-enter: إصلاح الحساب الثماني (8#) لصلاحيات bwrap 4755", enTitle: "hd-ns-enter: Explicit Base-8 (8#) Octal Check for bwrap 4755", arFix: "استبدال ((file_mode & 0022)) بالحساب الثماني الصريح (( 8#${file_mode} & 8#0022 )) لمنع الرفض الخاطئ لملف bwrap (4755).", enFix: "Replaced mixed-base ((file_mode & 0022)) with explicit octal (( 8#${file_mode} & 8#0022 )) so setuid bwrap (4755) is accepted." },
  { group: "qemu", arTitle: "hd-ns-enter: حل مسار bwrap الآمن وفرض NoNewPrivs=1", enTitle: "hd-ns-enter: Safe PATH Resolution & Kernel NoNewPrivs=1", arFix: "تثبيت PATH النظامي قبل readlink -f وتمرير التنفيذ عبر /usr/bin/setpriv --no-new-privs وملف FD مقفول.", enFix: "Pinned system PATH before readlink -f and enforced kernel NoNewPrivs=1 via setpriv with FD-based execution." },
  { group: "qemu", arTitle: "hd-jail: إزالة --seccomp JSON و--proc المكرر و/dev/dri", enTitle: "hd-jail: Removed Invalid JSON --seccomp, Duplicate /proc & /dev/dri", arFix: "حذف تمرير ملف JSON إلى bwrap --seccomp وحذف /dev/dri لمنع انهيار سيرفر Xephyr داخل QEMU.", enFix: "Removed JSON --seccomp path, duplicate --proc /proc/self, and /dev/dri bind that crashed Xephyr in QEMU." },
  { group: "qemu", arTitle: "hd-firefox-proton: الخروج المباشر عبر tun0 وتصفير البروكسي", enTitle: "hd-firefox-proton: Direct tun0 Routing & Proxy Env Unset", arFix: "ضبط network.proxy.type=0 وحذف متغيرات ALL_PROXY/HTTP_PROXY وإضافة قواعد sudoers لفحص tun0.", enFix: "Set network.proxy.type=0, unset ALL_PROXY/HTTP_PROXY in hd-jail, and added sudoers rules for tun0 watchdog checks." },
  { group: "qemu", arTitle: "hd-mode-switch: الإنهاء النظيف لعملية Tor قبل إعادة التشغيل", enTitle: "hd-mode-switch: Clean Tor Termination via hounddog-torrc Match", arFix: "استخدام pkill -9 -f 'hounddog-torrc' مع مهلة 1 ثانية لمنع تعارض المنافذ 9040 و9051.", enFix: "Used pkill -9 -f 'hounddog-torrc' with a 1s settle delay to eliminate 'Address already in use' on ports 9040/9051." },
  { group: "qemu", arTitle: "hd-tool-shell: فحص قائمة الـ 46 أداة قبل تشغيل Xephyr", enTitle: "hd-tool-shell: Pre-Spawn Allowlist & Metacharacter Validation", arFix: "نقل التحقق من قائمة السماح ورفض الرموز الخاصة قبل فتح نافذة Xephyr لمنع الهدر أو الحقن.", enFix: "Moved 46-tool allowlist and metacharacter checks before spawning Xephyr to block unauthorized execution." },
  { group: "qemu", arTitle: "hd-bridges: إضافة خيار --list لعرض جسور obfs4", enTitle: "hd-bridges: Added --list Handler for Active obfs4 Bridges", arFix: "برمجة معالج --list لاستخراج وعرض أسطر جسور obfs4 النشطة من ملف hounddog-torrc.", enFix: "Implemented --list flag to parse and display active obfs4 bridge lines from hounddog-torrc." },
  { group: "qemu", arTitle: "zramswap.service: تعطيل Swap المضغوط في الرامات نهائياً", enTitle: "zramswap.service: Masked to /dev/null for Zero Swap", arFix: "ربط /etc/systemd/system/zramswap.service -> /dev/null لضمان 0 active swap عند الإقلاع.", enFix: "Symlinked /etc/systemd/system/zramswap.service -> /dev/null in boot hardening to guarantee 0 active swap." },
  { group: "qemu", arTitle: "Bluetooth & AirPods: تفعيل الصوت اللاسلكي وربطه بـ hd-panic", enTitle: "Bluetooth & AirPods Support Linked to hd-panic rfkill", arFix: "إضافة حزم bluez/blueman ومكتبات PipeWire/PulseAudio في هوك 098 مع إضافة rfkill block bluetooth لزر الطوارئ.", enFix: "Added bluez/blueman and PipeWire/PulseAudio BT modules in hook 098 plus rfkill block bluetooth in hd-panic." },
  { group: "qemu", arTitle: "Identity, Policies & Discord Scrub: توحيد المسارات والتنظيف", enTitle: "Ephemeral machine-id, Debian Firefox Policies & Discord Scrub", arFix: "تفريغ /etc/machine-id في هوك 999، تثبيت policies.json في /usr/share/firefox-esr/distribution/، وحذف بواقي Discord.", enFix: "Truncated /etc/machine-id in hook 999, placed policies.json in /usr/share/firefox-esr/distribution/, and purged Discord artefacts." },

  { group: "laptop", arTitle: "[#01] استكمال حزم التشغيل والأمان الأساسية", enTitle: "[#01] Added Missing Core Desktop & Security Packages", arFix: "إضافة xfce4-screenshooter, scrot, xdg-utils, file, openvpn, secure-delete, nftables, xxd, firefox-esr, atril, ristretto.", enFix: "Added xfce4-screenshooter, scrot, xdg-utils, file, openvpn, secure-delete, nftables, firefox-esr, atril, and ristretto." },
  { group: "laptop", arTitle: "[#02] منع تسرب UDP وتعطيل nftables.service الافتراضية", enTitle: "[#02] Prevented UDP Leaks & Disabled Stock nftables.service", arFix: "تثبيت nftables لتحويل منافذ Tor الشفافة (9040/5353) وحجب الخدمة الافتراضية لمنع مسح الجداول.", enFix: "Installed nftables for transparent Tor redirection (9040/5353) and disabled stock nftables.service." },
  { group: "laptop", arTitle: "[#03] إصلاح تبعيات openvpn لوضع النفق المشفر", enTitle: "[#03] Included openvpn Package in Chroot Lists", arFix: "تضمين حزمة openvpn في قوائم chroot لضمان عمل نفق OpenVPN وحمايته بجدار النواة.", enFix: "Included openvpn in chroot package lists to enable encrypted VPN tunnels." },
  { group: "laptop", arTitle: "[#04] منع انهيار Tor وتوحيد مسار كوكي التحكم", enTitle: "[#04] Fixed Tor Cookie Path & Masked Stock Tor Units", arFix: "حجب tor.service وtor@default.service وتوحيد مسار control.authcookie مع إعادة المحاولة في init-hounddog-net.sh.", enFix: "Masked stock tor units and unified control.authcookie path with bootstrap retry loop." },
  { group: "laptop", arTitle: "[#05] حماية أوامر sysctl net.ipv6 بعد تعطيل IPv6", enTitle: "[#05] Guarded sysctl net.ipv6 Calls When IPv6 Disabled", arFix: "فحص وجود /proc/sys/net/ipv6 وحماية الاستدعاءات بـ || true لمنع توقف سكربت الشبكة والـ Watchdog.", enFix: "Checked /proc/sys/net/ipv6 existence and guarded sysctl calls with || true so watchdog never aborts." },
  { group: "laptop", arTitle: "[#06] تصحيح قراءة hidepid=invisible في hd-harden status", enTitle: "[#06] Fixed hidepid=invisible Detection in hd-harden status", arFix: "دعم صيغة hidepid=invisible الحديثة وإظهار حالة Kernel Locked عند غياب شجرة IPv6.", enFix: "Added support for modern hidepid=invisible mount option and Kernel Locked IPv6 reporting." },
  { group: "laptop", arTitle: "[#07] فتح صلاحيات /etc/netns وتمرير X11 داخل hd-jail", enTitle: "[#07] Fixed /etc/netns Permissions & X11 Socket Forwarding", arFix: "ضبط صلاحيات قراءة /etc/netns وتمرير DISPLAY وXAUTHORITY و/tmp/.X11-unix بأمان.", enFix: "Set readable permissions on /etc/netns and safely bound DISPLAY, XAUTHORITY, and /tmp/.X11-unix." },
  { group: "laptop", arTitle: "[#08] تحصين إعدادات Firefox ESR ضد بصمة المتصفح وWebRTC", enTitle: "[#08] Hardened Firefox ESR Against WebRTC & Fingerprinting", arFix: "قفل إعدادات Firefox لمنع تسريب WebRTC وDNS وتفعيل privacy.resistFingerprinting.", enFix: "Locked Firefox preferences disabling WebRTC/DNS leaks and enabling privacy.resistFingerprinting." },
  { group: "laptop", arTitle: "[#09] تحديث حارس سحب الفلاشة hd-usb-check لوضع toram", enTitle: "[#09] Updated hd-usb-check Boot Media Guard for toram Mode", arFix: "مراقبة /dev/disk/by-label/HOUNDDOG وأمر blkid مباشرة بدلاً من فحص مسار tmpfs.", enFix: "Monitored /dev/disk/by-label/HOUNDDOG and blkid directly instead of tmpfs /run/live/medium." },
  { group: "laptop", arTitle: "[#10] إصلاح زر PANIC-WIPE.desktop بدون رسالة Timeout", enTitle: "[#10] Fixed PANIC-WIPE.desktop Instant Sudo Execution", arFix: "إضافة قاعدة sudoers بدون كلمة مرور وتنفيذ sudo -n /usr/local/sbin/hd-panic مباشرة.", enFix: "Configured passwordless sudoers rule for sudo -n /usr/local/sbin/hd-panic without terminal timeout." },
  { group: "laptop", arTitle: "[#11] إصلاح صلاحيات ip netns exec واستبدال العمليات", enTitle: "[#11] Fixed ip netns exec Privileges & /dev/shm Temp Files", arFix: "إضافة sudo -n لأوامر ip netns exec واستبدال >(cat) بملفات مؤقتة داخل /dev/shm.", enFix: "Added sudo -n to ip netns exec calls and replaced process substitution with /dev/shm files." },
  { group: "laptop", arTitle: "[#12] اكتشاف الشاشات الفيزيائية وتوثيق الاختصارات تلقائياً", enTitle: "[#12] Auto-Detected Multi-Monitor Outputs & Signed Icons", arFix: "اكتشاف مخارج الشاشات عبر xrandr وتوثيق ملفات .desktop تلقائياً عبر gio set metadata::trusted true.", enFix: "Detected connected outputs via xrandr and auto-signed .desktop launchers with gio metadata::trusted." },
  { group: "laptop", arTitle: "[#13] إخفاء الأقراص الداخلية وتعتيم أشرطة XFCE", enTitle: "[#13] Hidden Internal Disks & Darkened XFCE Panels", arFix: "تعيين UDISKS_IGNORE=1 في udev لإخفاء بارتيشنات الهارد وإزالة عبارة Debian Live user.", enFix: "Set UDISKS_IGNORE=1 via udev to hide host partitions and removed 'Debian Live user' label." },
  { group: "laptop", arTitle: "[#14] تفعيل شاشة الإقلاع Plymouth داخل initrd", enTitle: "[#14] Embedded Custom Plymouth Splash Theme into initrd", arFix: "إضافة خطاف 090/091 لإعادة بناء initrd مع ثيم hounddog وتفعيل quiet splash.", enFix: "Added hooks 090/091 rebuilding initramfs with custom HoundDog Plymouth theme and quiet splash." },
  { group: "laptop", arTitle: "[#15] الكيبورد العربي واختصارات الشاشة وعزل مستودعات Kali", enTitle: "[#15] Arabic/English Keyboard, Screenshot Hotkeys & Kali Isolation", arFix: "ضبط التبديل بين us,ara بـ Alt+Shift وربط Print بـ xfce4-screenshooter ومنع تسرب أي حزم Kali.", enFix: "Configured Alt+Shift (us,ara) layout toggle, Print screenshot bindings, and purged Kali sources." }
];

function filterChangelog(group) {
  clFilter = group;
  document.querySelectorAll('[id^="cl-"]').forEach(b => b.classList.remove('active'));
  document.getElementById(`cl-${group}`).classList.add('active');
  renderChangelog();
}

function renderChangelog() {
  const items = changelogItems.filter(c => clFilter === 'all' || c.group === clFilter);
  document.getElementById('changelog-grid').innerHTML = items.map(c => `
    <div class="card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
        <span class="hud-badge mono" dir="ltr" style="font-size:10px;color:${c.group === 'qemu' ? '#38bdf8' : '#f59e0b'};">
          ${c.group === 'qemu' ? 'QEMU & PIVOT FIX' : 'LIVE AUDIT PATCH'}
        </span>
        <span class="mono" dir="ltr" style="font-size:11px;color:#10b981;">✓ FIXED</span>
      </div>
      <h3 style="margin:0 0 6px 0;font-size:15px;color:#ffffff;">${currentLang === 'ar' ? c.arTitle : c.enTitle}</h3>
      <p style="margin:0;font-size:13.5px;color:#cbd5e1;">${currentLang === 'ar' ? c.arFix : c.enFix}</p>
    </div>
  `).join('');
}

// 10. Interactive 12-Item QEMU Verification Matrix
const matrixItems = [
  { id: "A1", ar: "3 مساحات أسماء شبكية نشطة (ns_tor_gateway, ns_orchestrator, ns_hounddog_tools)", en: "3 active network namespaces (ns_tor_gateway, ns_orchestrator, ns_hounddog_tools)", done: true },
  { id: "A2/A3", ar: "عمل Tor TransPort (9040) وSOCKS5 (9050/9052/9054) مع جسور obfs4", en: "Tor TransPort (9040) & SOCKS5 (9050/9052/9054) operational with 4 obfs4 bridges", done: true },
  { id: "A4", ar: "حل أسماء النطاقات عبر Tor DNSPort (10.200.1.1:53) داخل نطاق الأدوات", en: "DNS resolution routed through Tor DNSPort (10.200.1.1:53) inside tools namespace", done: true },
  { id: "A5/A6", ar: "عرض الجسور عبر hd-bridges --list ومصادقة ControlPort في hd-tor-ctl", en: "hd-bridges --list displays 4 bridges; hd-tor-ctl authenticates ControlPort", done: true },
  { id: "A7/A10", ar: "اتصال Proton VPN (tun0 UP) واستخراج DNS الديناميكي (10.98.0.1)", en: "Proton VPN connected (tun0 UP) with dynamic pushed VPN DNS (10.98.0.1)", done: true },
  { id: "A11/A12", ar: "حظر IPv6 بالكامل وعمل Kill Switch عند انقطاع نفق VPN", en: "IPv6 locked kernel-wide; Fail-Closed Kill Switch drops egress on VPN drop", done: true },
  { id: "B5", ar: "فرض علم النواة NoNewPrivs=1 عبر setpriv وحماية FD في hd-ns-enter", en: "Kernel NoNewPrivs=1 enforced via setpriv with FD-based TOCTOU lock in hd-ns-enter", done: true },
  { id: "B7/B8/B9", ar: "قبول bwrap (4755) بالحساب الثماني وحظر الأوامر غير المدرجة وحقن الرموز", en: "Octal check accepts bwrap (4755); unauthorized tools & metacharacters rejected", done: true },
  { id: "C1/C4", ar: "تشغيل Tor Browser في Xephyr + bwrap وحظر Firefox في وضع Tor", en: "Tor Browser runs inside Xephyr + bwrap; Firefox blocked in Tor mode", done: true },
  { id: "C5/C6/C7", ar: "تشغيل Firefox Proton وقتله خلال <3s ومسح بروفايله عند سقوط tun0", en: "Firefox Proton launches via tun0; auto-killed & profile wiped in <3s on VPN drop", done: true },
  { id: "D2/D8/D12", ar: "انعدام Swap/ZRAM (0 active)، تطهير الحافظة، وتفريغ /etc/machine-id", en: "Zero active swap/ZRAM, 45s clipboard auto-wipe, and empty ephemeral /etc/machine-id", done: true },
  { id: "E13/E20", ar: "تشغيل أدوات الـ 46 (nmap)، الدخول التلقائي LightDM، ودعم AirPods", en: "46-tool allowlist (nmap), LightDM autologin, and Bluetooth/AirPods audio verified", done: true }
];

function renderMatrix() {
  const verified = matrixItems.filter(m => m.done).length;
  document.getElementById('matrix-counter').textContent = `${verified} / ${matrixItems.length} VERIFIED`;
  document.getElementById('matrix-grid').innerHTML = matrixItems.map((m, idx) => `
    <button onclick="toggleMatrix(${idx})" class="check-card ${m.done ? 'verified' : ''}">
      <span class="mono" dir="ltr" style="font-weight:800;font-size:12px;color:${m.done ? '#10b981' : '#64748b'};flex-shrink:0;">
        [${m.done ? '✓' : ' '}] ${m.id}
      </span>
      <span style="font-size:13.5px;color:${m.done ? '#e6edf3' : '#94a3b8'};line-height:1.5;">
        ${m[currentLang]}
      </span>
    </button>
  `).join('');
}
function toggleMatrix(idx) {
  matrixItems[idx].done = !matrixItems[idx].done;
  renderMatrix();
}

// 11. Operator CLI Quick Reference Table
const cliRows = [
  { cmd: "hd status", ar: "فحص الوضع النشط (Tor / Proton) وعنوان IP الخارجي", en: "Inspect active mode (Tor / Proton) and external exit IP" },
  { cmd: "hd vpn on / off", ar: "التبديل الفوري بين وضع Proton VPN ووضع Tor Ghost", en: "Atomically switch between Proton VPN and Tor Ghost modes" },
  { cmd: "hd-proton-next", ar: "الانتقال إلى الخادم التالي في مصفوفة Proton VPN", en: "Rotate immediately to the next Proton VPN server in pool" },
  { cmd: "hd-new-ip --notify", ar: "طلب دائرة Tor جديدة وعرض إشعار بالـ IP الجديد", en: "Request a fresh Tor circuit (NEWNYM) and show new exit IP" },
  { cmd: "hd-bridges --add \"obfs4...\"", ar: "إضافة جسر تمويه obfs4 جديد وتحديث إعدادات Tor", en: "Add a new obfs4 bridge line and reload Tor configuration" },
  { cmd: "hd-ghost-terminal", ar: "فتح التيرمينال الشبحي المعزول (Xephyr + bwrap)", en: "Open isolated Ghost Terminal inside Xephyr + Bubblewrap" },
  { cmd: "hd-torbrowser", ar: "فتح متصفح Tor الرسمي المعزول لتصفح الويب و.onion", en: "Launch sandboxed Tor Browser for clearnet & .onion routing" },
  { cmd: "hd-firefox-proton", ar: "فتح متصفح Firefox ESR المحروس (يعمل في وضع Proton فقط)", en: "Launch watchdog-guarded Firefox ESR (Proton mode only)" },
  { cmd: "hd-burp", ar: "تشغيل BurpSuite داخل السجن مع بروكسي Tor SOCKS 9054", en: "Run BurpSuite inside sandbox routed via Tor SOCKS 9054" },
  { cmd: "hd-tool-shell nmap", ar: "تشغيل أداة فحص من قائمة الـ 46 أداة المعتمدة داخل العزل", en: "Launch an approved tool from the 46-tool allowlist in jail" },
  { cmd: "hd-anonmeta-gui", ar: "حذف البيانات الوصفية وEXIF من الصور والملفات", en: "Strip EXIF and metadata from images and documents" },
  { cmd: "hd-windows-mode", ar: "تفعيل وضع التمويه البصري (Windows 10 Decoy)", en: "Activate Windows 10 desktop visual decoy camouflage" },
  { cmd: "sudo -n /usr/local/sbin/hd-panic", ar: "تنفيذ التدمير الفوري للرامات وقفل الشبكة وإطفاء الجهاز", en: "Trigger instant RAM zeroing, network lockdown, and poweroff" }
];

function renderCliTable() {
  const dirAttr = currentLang === 'ar' ? 'rtl' : 'ltr';
  const align = currentLang === 'ar' ? 'right' : 'left';
  document.getElementById('cli-ref-body').innerHTML = cliRows.map(r => `
    <tr>
      <td><code class="inline-code" style="color:#10b981;">${r.cmd}</code></td>
      <td dir="${dirAttr}" style="text-align:${align};">${r[currentLang]}</td>
      <td>
        <button onclick="copyText('${r.cmd.replace(/"/g, '&quot;')}', 'Copied command')" class="tab-btn" style="padding:3px 9px;font-size:11px;">
          Copy
        </button>
      </td>
    </tr>
  `).join('');
}

// 12. Master Bilingual Render Function
function applyLanguage() {
  const d = i18n[currentLang];
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';

  document.getElementById('hero-subtitle').textContent = d.heroSubtitle;
  d.nav.forEach((txt, i) => {
    const el = document.getElementById(`nav-0${i + 1}`);
    if (el) el.textContent = txt;
  });
  d.titles.forEach((txt, i) => {
    const el = document.getElementById(`title-0${i + 1}`);
    if (el) el.textContent = txt;
  });

  document.getElementById('net-diag-title').textContent = d.netDiagTitle;
  document.getElementById('script-search').placeholder = d.searchPlaceholder;
  document.getElementById('panic-desc').innerHTML = d.panicDesc;
  document.getElementById('panic-close-btn').textContent = d.panicClose;

  document.getElementById('sec01-cards').innerHTML = d.sec01Cards.map(c => `
    <div class="card">
      <div class="mono" dir="ltr" style="color:${c.color};font-size:12px;font-weight:700;margin-bottom:6px;">${c.kicker}</div>
      <h3 style="margin:0 0 8px 0;font-size:17px;color:#ffffff;">${c.title}</h3>
      <p style="margin:0;font-size:14px;color:#cbd5e1;">${c.body}</p>
    </div>
  `).join('');
  document.getElementById('sec01-zatoona').innerHTML = d.sec01Zatoona;

  document.getElementById('pivot-section').innerHTML = d.pivotHtml;

  document.getElementById('dualmode-cards').innerHTML = d.dualmodeCards.map(c => `
    <div class="card" style="border-top:3px solid ${c.border};">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <h3 style="margin:0;font-size:18px;color:#ffffff;">${c.title}</h3>
        <span class="hud-badge mono" dir="ltr" style="color:${c.badgeColor};border-color:${c.border};">${c.badge}</span>
      </div>
      <ul style="margin:0;padding-inline-start:20px;font-size:14px;color:#cbd5e1;">
        ${c.items.map(it => `<li style="margin-bottom:6px;">${it}</li>`).join('')}
      </ul>
    </div>
  `).join('');

  document.getElementById('sandbox-cards').innerHTML = d.sandboxCards.map(c => `
    <div class="card">
      <div class="mono" dir="ltr" style="color:${c.color};font-size:12px;font-weight:700;margin-bottom:6px;">${c.kicker}</div>
      <h3 style="margin:0 0 10px 0;font-size:17px;color:#ffffff;">${c.title}</h3>
      <ul style="margin:0;padding-inline-start:20px;font-size:13.5px;color:#cbd5e1;">
        ${c.items.map(it => `<li style="margin-bottom:6px;">${it}</li>`).join('')}
      </ul>
    </div>
  `).join('');

  document.getElementById('audit-metrics').innerHTML = `
    <div class="card" style="text-align:center;">
      <div class="mono" dir="ltr" style="font-size:12px;color:#94a3b8;">verify-build.sh</div>
      <div class="mono" dir="ltr" style="font-size:26px;font-weight:800;color:#10b981;margin:4px 0;">0 ERRORS</div>
      <div style="font-size:13px;color:#cbd5e1;">${d.metricsLabels[0]}</div>
    </div>
    <div class="card" style="text-align:center;">
      <div class="mono" dir="ltr" style="font-size:12px;color:#94a3b8;">deep-audit-hounddog.py</div>
      <div class="mono" dir="ltr" style="font-size:26px;font-weight:800;color:#38bdf8;margin:4px 0;">699 FILES</div>
      <div style="font-size:13px;color:#cbd5e1;">${d.metricsLabels[1]}</div>
    </div>
    <div class="card" style="text-align:center;">
      <div class="mono" dir="ltr" style="font-size:12px;color:#94a3b8;">visudo &amp; bash -n</div>
      <div class="mono" dir="ltr" style="font-size:26px;font-weight:800;color:#a78bfa;margin:4px 0;">PARSED OK</div>
      <div style="font-size:13px;color:#cbd5e1;">${d.metricsLabels[2]}</div>
    </div>
  `;

  document.getElementById('ux-hotkeys-col').innerHTML = d.uxHotkeysHtml;

  renderScripts();
  renderChangelog();
  renderMatrix();
  renderCliTable();
}

function toggleLanguage() {
  currentLang = currentLang === 'ar' ? 'en' : 'ar';
  applyLanguage();
  showToast(currentLang === 'ar' ? 'تم التحويل إلى اللغة العربية (RTL)' : 'Switched to English (LTR)');
}

// 13. Safe Clipboard Helper
function copyText(text, label) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
  showToast(label || 'Copied');
}

let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById('toast');
  document.getElementById('toast-msg').textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
}

// Initialize View
switchCfgTab('torrc');
applyLanguage();
