# HoundDog OS — Tactical Amnesic Architecture

Engineering documentation, architectural specs, and interactive reference for **HoundDog OS** — a custom **RAM-only (`toram noswap`)** cybersecurity and penetration testing Linux distribution built from scratch on **Debian Trixie (`live-build`)**.

> **Note:** The ISO build pipeline remains private; this repository hosts the complete architectural documentation, live audit changelog, and interactive web reference.

---

### Core Architecture Highlights

* **Amnesic RAM-Only & 6-Layer Hardening:** Boots entirely into `tmpfs` with zero swap/ZRAM (`zramswap.service` masked), kernel memory poisoning (`init_on_alloc=1`, `init_on_free=1`, `page_poison=1`), `hidepid=2`, randomized MAC spoofing (`hd-macspoof`), hidden internal drives (`UDISKS_IGNORE=1`), and an instant `PANIC WIPE` trigger (`hd-panic` + USB pull watchdog).
* **4-Layer Network Namespace Isolation (`NetNS` + `nftables`):** Chained network namespaces (`Host/WAN` → `ns_tor_gateway` → `ns_orchestrator` → `ns_hounddog_tools`) connected via `veth` pairs under strict **fail-closed** `nftables` policies, completely isolating tools from physical NICs and blocking IPv6/DNS leaks.
* **Atomic Dual-Mode Routing (`Tor Ghost` ↔ `Proton VPN`):** Instant switching via `hd-mode-switch` between Tor (`obfs4` bridges + isolated `SOCKS5` ports `9050/9052/9054`) and a 15-server Proton VPN pool (`tun0`) with a `<3s` kill-switch watchdog.
* **Application & X11 Sandboxing (`hd-jail` & `hd-ns-enter`):** GUI tools run inside isolated `Xephyr` displays wrapped in `Bubblewrap` (`--cap-drop ALL`), enforced by FD-locked `TOCTOU` guards, `NoNewPrivs=1`, and a strict 46-tool allowlist.
* **Verified Engineering Scale:** 48 custom shell/Python utilities, 14 `live-build` chroot hooks, 15 `systemd` units, **26 verified live/QEMU patches**, and **12/12 QEMU verification tests passed**.

---

### Repository Contents

* **`HoundDog OS — الدليل الهندسي والتقني الشامل.pdf`** — Complete 13-page technical & architectural manual (cover, network topology, `torrc`/`nftables` configs, 48-script inventory, and QEMU verification matrix).
* **`web/`** — Bilingual (EN/AR) interactive architecture documentation portal (`index.html`, `style.css`, `app.js`).

---

### Disclaimer / تنويه وإخلاء مسؤولية

This repository and its documentation are provided strictly for engineering documentation, educational, and authorized security research purposes covering RAM-only amnesic OS concepts, Linux network namespaces, and application sandboxing. They are not intended for unauthorized or unlawful use.

هذا المشروع وهذه الملفات التوثيقية مُعدّة حصرياً لأغراض التوثيق الهندسي والبحث العلمي وشرح معمارية العزل في الذاكرة العشوائية (RAM-Only) ومساحات الأسماء الشبكية وحاويات العزل، ولا يُقصد بها أي استخدام غير قانوني.
