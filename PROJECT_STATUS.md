# PROJECT_STATUS — LMI Employee Leave Request System

- **Entity:** `ENT-LMI` — บริษัท ล๊อกแมท อินทิเกรชั่น จำกัด (Logmat Integration Co., Ltd.)
- **Architecture Profile:** Profile A (Zero-Build Modular HTML5 + Tailwind CDN + Vanilla ES6 + Google Apps Script)
- **Current Version:** `v1.8.0 (2026-12-31)`
- **Target Google Sheet:** `Logmat Personel` (`<stored in GAS ScriptProperties: MASTER_SHEET_ID>`) — Restricted (Owner Only)
- **Target Google Drive Folder:** `LOGMAT Personel` (`<stored in GAS ScriptProperties: WORKSPACE_FOLDER_ID>`) — Restricted (Owner Only)

---

## 1. Locked Sheet Schema Contract (8 Tabs — Append Columns on Right Only)

1. `Employees`: `emp_id | username | password_hash | full_name | department | position | role | is_admin | approver_emp_id | email | signature_file_id | signature_url | status | is_deleted | created_at | updated_at`
2. `Leave_Requests`: `request_id | emp_id | emp_name | emp_role | department | leave_type_code | leave_type_name | start_date | end_date | duration_mode | start_time | end_time | hours_count | total_days | reason | attachment_file_id | attachment_url | requester_sig_url | approver_sig_url | status | target_approver_role | approver_emp_id | approver_name | approved_at | approver_note | leave_year | is_deleted | deleted_at | deleted_by | created_at | updated_at`
3. `Leave_Types`: `type_code | type_name_th | default_quota_days | require_doc_after_days | count_weekends | is_active | color_hex | sort_order | updated_at`
4. `Leave_Quota_Overrides`: `emp_id | leave_year | type_code | custom_quota_days | carried_over_days | note | updated_at`
5. `Company_Holidays`: `holiday_id | holiday_date | holiday_name | holiday_year | is_active | created_at | updated_at`
6. `App_Settings`: `setting_key | setting_value | description | updated_at`
7. `Audit_Logs`: `timestamp | actor_emp_id | actor_name | action | target_type | target_id | detail | entity_id`
8. `Security_Audit_Log`: `timestamp | event_type | actor_masked | entity_id | action | status | detail`
9. `Announcements`: `ann_id | title | body | priority | target_dept | publish_date | expire_date | created_by | is_active | is_deleted | created_at | updated_at`
10. `Announcement_User_State`: `state_key | ann_id | emp_id | emp_name | acked_at | dismissed_at | updated_at`

---

## 2. Deployment Location Map (`[DEPLOY-LOCATION-MAP]` — Zero Secrets)

| Component | Location / Path | Hosting / Access Policy |
| --- | --- | --- |
| **Local Workspace** | `c:\Users\nipon\OneDrive\LMI\web app\Personal Check` | OneDrive synced developer workspace |
| **Frontend Repository** | `https://github.com/Doit-on/logmatperson.git` (`main`) | GitHub Pages (`https://doit-on.github.io/logmatperson/`) — Zero secrets/IDs in repo |
| **Backend (GAS Editor)** | Container-bound Apps Script inside Sheet `Logmat Personel` (`Extensions → Apps Script`) | Execute as `Me` • Access `Anyone` (HMAC Token + Server RBAC) |
| **Database (Google Sheet)** | Google Drive → `Logmat Personel` (`MASTER_SHEET_ID` in GAS ScriptProperties) | **Restricted (Owner Only + 2FA)** |
| **Attachments & Backups** | Google Drive → `LOGMAT Personel` (`WORKSPACE_FOLDER_ID` in GAS ScriptProperties) | **Restricted (Owner Only + 2FA)** • 4 subfolders (`01`–`99`) |

---

## 3. GAS Deployment & 2-Minute Rollback Playbook (`[ROLLBACK-PLAYBOOK]`)

### First-Time GAS Setup (5 Minutes)
1. เปิด Google Sheet **Logmat Personel** → เมนู **Extensions (ส่วนขยาย) → Apps Script**
2. สร้างไฟล์ `.gs` ทั้ง 12 ไฟล์ในโปรเจกต์ Apps Script และคัดลอกโค้ดจากโฟลเดอร์ `gas/`:
   - `Config.gs`, `SecurityService.gs`, `AuthService.gs`, `DbService.gs`, `LeaveCalcService.gs`, `LeaveService.gs`, `AdminService.gs`, `FileProxyService.gs`, `NotifyService.gs`, `HolidayOcrService.gs`, `Triggers.gs`, `Code.gs`
3. ตั้งค่า **Script Properties** (ในเมนู Project Settings → Script Properties หรือรันฟังก์ชัน `configureScriptProperties` ครั้งเดียว):
   - `MASTER_SHEET_ID` = `<Google Sheet ID ของ Logmat Personel>`
   - `WORKSPACE_FOLDER_ID` = `<Google Drive Folder ID ของ LOGMAT Personel>`
   - `ADMIN_EMAIL` = อีเมลผู้ดูแลระบบสำหรับรับแจ้งเตือนความปลอดภัย
   - `ADMIN_PASSCODE` = รหัสผ่านผู้ดูแลระบบ (เมื่อล็อกอินครั้งแรก GAS จะอัปเกรดเป็น `ADMIN_PASSCODE_HASH` แบบ SHA-256 อัตโนมัติ)
4. รันฟังก์ชัน **`setupMasterHubDb()`** 1 ครั้ง (กดยืนยันสิทธิ์) เพื่อสร้างโฟลเดอร์ย่อยทั้ง 4 โฟลเดอร์ใน Google Drive `LOGMAT Personel` (`01_Medical_Attachments`, `02_Signatures`, `03_A4_Leave_Archives`, `99_System_Backups`)
5. รันฟังก์ชัน **`installSecurityAndBackupTriggers()`** 1 ครั้ง เพื่อเปิดระบบสำรองข้อมูลรายวัน (02:00) และ Security Watchdog (03:00)
6. กด **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - คัดลอก Web App URL (`/exec`) ไปวางในช่อง **ตั้งค่าการเชื่อมต่อเซิร์ฟเวอร์** บนหน้าแรกของ `index.html`

### Rollback Log
- **Active Production GAS Web App URL:** `https://script.google.com/macros/s/AKfycbyeFtFQEg39wfJdJ2G1n0bgZlRsVzjKFCZDqhCdfKvP4xoVPUUgi2OtwnfzyazgS3QE4w/exec` (Live `pingHealth` verified HTTP 200 `healthy`, `sheetReady: true` on `2026-12-25`)
- **Stable Production GAS Deployment Version:** `Version 2 (v1.0.1 — 2026-12-25)` → อัปเดตเป็น `Version 3 (v1.1.0 — 2026-12-26)` หลังวางไฟล์ `gas/` ใหม่และ Deploy New Version
- **2-Minute Rollback:** Apps Script → `Deploy > Manage deployments > Edit > Version: <prior stable>` + `git revert` ฝั่ง Frontend
- **Emergency Kill-Switch:** รัน `activateEmergencyLockdown('reason')` ใน Apps Script เพื่อระงับการเขียนและบังคับออกจากระบบทุกเครื่องทันที

---

## 3. Handover Status

### [DONE]
- **`v1.8.0 (2026-12-31)`**:
  - **RD v2.2.11 UX & Analytics Upgrade Bundle (Frontend-Only — ไม่ต้อง Deploy GAS ใหม่):**
    - **1. RD v2.2.11 Accessible Toast Alerts (`assets/js/toast.js`, `assets/css/theme.css`, `assets/js/announcements.js`):** รองรับ `fill-up` countdown bar, `soft-danger` sticky error (`duration: 0`), `swipe-away` บนมือถือ, ปุ่มปิด `×` (`>= 44px`), กด `Esc` ปิดได้, จำกัดสูงสุด 4 กล่อง, XSS-safe 100% (`.textContent`), และ **`undo-bar` (5 วินาที)** สำหรับการลบประกาศในกล่องกระดิ่ง (แทนที่ `confirm()` ของเบราว์เซอร์)
    - **2. Data-Backed SWOT + Improvement Action Plan (`assets/js/executive-swot.js`, `assets/js/executive-report.js`, `assets/js/reports-view.js`):** วิเคราะห์ S-W-O-T จากข้อมูลจริง 100% (SLA อนุมัติ 48 ชม., ใบลาค้าง Aging, Pareto แผนก, เปรียบเทียบงวดก่อนหน้า MoM/QoQ/YoY แบบ Zero-NaN) พร้อมตารางแผนปรับปรุง, คลิกการ์ด KPI กรองตารางรายบุคคลทันที, พิมพ์ลงเอกสาร A4 และส่งออกชีต Excel `5_SWOT_แผนปรับปรุง`
    - **3. Frictionless Approver UX & Skeleton Shimmer (`index.html`, `assets/js/hr-approval-view.js`, `assets/js/app.js`, `assets/css/theme.css`):** เพิ่ม Badge ตัวเลข `#navHrBadge` แสดงจำนวนใบลารอฉันอนุมัติบนเมนูซ้าย, ปุ่มกรองด่วนแบบ Pill (`รอฉันอนุมัติ / รออนุมัติทั้งหมด / อนุมัติแล้ว / ไม่อนุมัติ / ทั้งหมด`) และ Skeleton Shimmer Loading State ระหว่างโหลดข้อมูล
- **`v1.7.0 (2026-12-31)`**:
  - เพิ่มระบบ **ประกาศแจ้งข่าว Popup + ปุ่มกระดิ่ง 🔔 (`gas/AnnouncementService.gs`, `assets/js/announcements.js`, `assets/js/admin-announcements.js`)**:
    - Admin/MD สร้าง แก้ไข เปิด–ปิด หรือ Soft-Delete ประกาศต้นฉบับ (ระดับ `ทั่วไป / สำคัญ / ด่วนมาก`, ทั้งบริษัทหรือเฉพาะแผนก, วันหมดอายุ) พร้อมดูยอดและรายชื่อพนักงานที่กดรับทราบแล้ว (Read Receipt)
    - พนักงานเห็น Popup อัตโนมัติหลังเข้าสู่ระบบสำหรับประกาศที่ยังไม่ได้กดรับทราบ กด **[รับทราบแล้ว]** เพื่อปิด และกดปุ่ม **🔔 กระดิ่ง** ด้านบนเพื่ออ่านซ้ำย้อนหลังได้ทุกเมื่อ
    - พนักงานกด **[ลบออกจากกล่องของฉัน]** (หรือล้างที่อ่านแล้วทั้งหมด) ได้เฉพาะกล่องของตนเองผ่าน `Announcement_User_State` โดยบังคับตรวจสิทธิ์ `actor.empId` ฝั่ง Server — **ไม่มีผลต่อต้นฉบับของ Admin หรือกล่องของเพื่อนร่วมงาน** *(GAS สร้าง 2 แท็บใหม่ให้อัตโนมัติ)*
- **`v1.6.2 (2026-12-31)`**:
  - **RD v2.2.10 Security Hardening (`[SEC-API-SHIELD]`, `[GAS-CONFIG-ADMIN-ONLY]`, `[DEPLOY-LOCATION-MAP]`):**
    - เพิ่ม **Idle Auto-Logout 30 นาที** (`assets/js/idle-guard.js`) พร้อมเตือนนับถอยหลัง 60 วินาทีและล้าง Session อัตโนมัติสำหรับเครื่องส่วนกลาง
    - เพิ่ม **Export Formula Injection Shield** (`LMI.sanitizeExportCell` ใน `config.js`, `hr-approval-view.js`, `reports-view.js`) ป้องกันสูตรอันตราย (`=+-@`) บนไฟล์ Excel/CSV ที่ส่งออก
    - เพิ่ม **Drive Folder Ownership Check (`isFileInsideWorkspaceTree`)** ใน `gas/FileProxyService.gs` และ **Zero Stack Trace** ใน `gas/Code.gs`
    - ย้ายการตั้งค่า **GAS Endpoint URL** เข้าไปในหน้า **Admin Settings** ที่ผ่านการล็อกอินแล้ว (`assets/js/admin-view.js`, เหลือ `?setup=admin` เฉพาะ bootstrap) และเพิ่มตาราง **Deployment Location Map** ใน `PROJECT_STATUS.md` *(ต้องอัปเดต 3 ไฟล์ `.gs`: `Config.gs`, `FileProxyService.gs`, `Code.gs` และกด Deploy New Version ใน Apps Script)*
- **`v1.6.1 (2026-12-28)`**:
  - อัปเกรด **ปฏิทินการลาแบบโต้ตอบได้ (`assets/js/calendar-widget.js`)** รองรับทั้ง 3 สไตล์ UI (`Pastel / Bento Grid / Neumorphism Soft UI` + Dark Mode): คลิกวันที่ดูรายละเอียดรายวันเต็มๆ, ปุ่มลัด **`+ เลือกวันลาวันนี้`** เติมลงฟอร์มอัตโนมัติ (พร้อมแจ้งเตือนวันหยุดบริษัทชัดเจน), ปุ่ม `วันนี้`, Legend สี, จุดสีสะอาดตาบนมือถือ, และมุมมอง **`ทั้งบริษัท`** สำหรับ MD/Admin *(เฉพาะ Frontend — ไม่ต้อง Deploy GAS ใหม่)*
- **`v1.6.0 (2026-12-28)`**:
  - บันทึก Project UI Skills ทั้ง 2 ตัวลงใน `.agents/skills/bento-grid-ui/SKILL.md` และ `.agents/skills/neumorphism-soft-ui/SKILL.md`
  - เพิ่ม **Multi-Style UI Switcher (`assets/css/ui-styles.css`, `index.html`, `assets/js/auth.js`, `assets/js/app.js`, `assets/js/dashboard-view.js`, `assets/js/employee-view.js`)** ให้ผู้ใช้สลับหน้าตาเว็บแอปได้ทันที 3 สไตล์ (`🎨 Pastel` / `⬛ Bento Grid` / `🫧 Soft UI`) ทั้งบน Landing Page และแถบด้านบน พร้อมรองรับ Dark Mode, จำค่าใน `localStorage`, ปรับสีกราฟ Chart.js อัตโนมัติ, และคงใบพิมพ์ A4 ขาวสะอาด TH Sarabun 100% *(เฉพาะ Frontend — ไม่ต้อง Deploy GAS ใหม่)*
- **`v1.5.4 (2026-12-26)`**:
  - **ซ่อนกล่องตั้งค่าเซิร์ฟเวอร์ GAS บน Landing Page** (`index.html`, `assets/js/app.js`, `assets/js/auth.js`, `assets/js/api.js`) ป้องกัน Endpoint Spoofing/การเผลอแก้ลิงก์ + บังคับรับเฉพาะโดเมน `https://script.google.com/macros/s/.../exec` และเปิดได้เฉพาะ IT/Admin ผ่าน `?setup=1` หรือกดเลขเวอร์ชัน 5 ครั้งติดกัน
  - **เร่งความเร็วเปิดใช้งาน (< 50ms Instant Paint):** เพิ่ม Session Cache (`Stale-While-Revalidate`) ใน `assets/js/app.js` แสดงหน้าจอทันทีขณะซิงค์ข้อมูลสดจาก GAS เบื้องหลัง และล้างทิ้งอัตโนมัติทันทีเมื่อ Logout ตามมาตรฐาน PDPA *(เฉพาะ Frontend — ไม่ต้อง Deploy GAS ใหม่)*
- **`v1.5.3 (2026-12-26)`**:
  - เพิ่มปุ่ม **แสดง / ซ่อนรหัสผ่าน (👁️ Eye Toggle)** ขนาด 44×44px ที่ช่องรหัสผ่านทุกจุดอัตโนมัติ (หน้าเข้าสู่ระบบพนักงาน/Admin, หน้าเปลี่ยนรหัสผ่าน 3 ช่อง, และช่องรีเซ็ตรหัสผ่านใน Admin) พร้อมรีเซ็ตกลับเป็นซ่อนรหัสอัตโนมัติหลังล็อกอินหรือสลับแท็บ (`assets/js/config.js`, `assets/js/app.js`, `assets/js/auth.js`, `assets/css/theme.css`) *(เฉพาะ Frontend — ไม่ต้อง Deploy GAS ใหม่)*
- **`v1.5.2 (2026-12-26)`**:
  - แยกโมดูลหน้า **ปฏิทินวันหยุดบริษัท** (`assets/js/admin-holidays.js` + `assets/js/admin-view.js`) ให้แยกเป็นแท็บ **ปี พ.ศ. ชัดเจน** (`พ.ศ. 2569`, `พ.ศ. 2570`, ..., `ทุกปี`) พร้อมตัวนับวันหยุดรายปี, สรุปจำนวนวันหยุดนักขัตฤกษ์ vs เสาร์หยุดพิเศษ, ช่องค้นหา, ปุ่มโหลดวันหยุดราชการของปีที่เลือกได้ใน 1 คลิก *(เฉพาะ Frontend — ไม่ต้อง Deploy GAS ใหม่)*
- **`v1.5.1 (2026-12-26)`**:
  - เพิ่ม **Dropdown เลือกผู้อนุมัติโดยตรง (`approver_emp_id`)** ในหน้าต่างเพิ่ม/แก้ไขพนักงาน + คอลัมน์ **ผู้อนุมัติประจำตัว** ในตารางพนักงาน (`assets/js/admin-view.js`) และแก้บั๊กการกดแก้ไขพนักงานไม่ให้ล้างค่า `approver_emp_id` เดิม
  - แสดงชื่อ **ผู้อนุมัติใบลาของคุณ** บนหน้ายื่นใบลาพนักงาน (`assets/js/config.js` + `assets/js/employee-view.js`) เพื่อความชัดเจนกรณี ผจก.ดูแลหลายสายงาน
  - **Cybersecurity Hardening:** ล้างชื่อจริง/รหัสพนักงานจริงออกจาก `index.html`, `USER_MANUAL.md`, `assets/js/user-manual.js`, ล้าง Sheet/Drive ID ออกจากเอกสารสาธารณะใน Repo (`PROJECT_STATUS.md`, `verify_standards.js`), และเพิ่มนโยบายรหัสผ่านใหม่ขั้นต่ำ **6 ตัวอักษร** ทั้ง Frontend (`assets/js/auth.js`) และ Backend (`gas/AuthService.gs`)
- **`v1.5.0 (2026-12-26)`**:
  - เพิ่ม **Department-Scoped Approval, Email Routing, File Proxy & Reports**:
    - `gas/LeaveCalcService.gs`, `gas/LeaveService.gs`, `gas/FileProxyService.gs`: จำกัดสิทธิ์ `MANAGER` ให้เห็น อนุมัติ ลบ เปิดดูใบรับรองแพทย์ และดูรายงาน/Dashboard เฉพาะ **พนักงานในแผนกเดียวกันและสายงานตาม `approver_emp_id` ของตนเองเท่านั้น** (ป้องกันข้ามแผนกตาม PDPA) ส่วน `MD/Admin` รวมรายงานครบ **ทุกแผนกทั้งบริษัท** (รายเดือน / ไตรมาส / รายปี) และ `MD` อนุมัติใบลาผู้จัดการ + แทนได้ทุกแผนก
    - `gas/NotifyService.gs`: อีเมลแจ้งเตือนใบลาใหม่ส่งตรงถึง `approver_emp_id` → ผู้จัดการแผนกเดียวกันเท่านั้น → fallback `MD` (ไม่ส่งกวน ผจก.แผนกอื่น)
    - `assets/js/hr-approval-view.js`, `assets/js/reports-view.js`: อัปเดตสิทธิ์ปุ่มอนุมัติและป้ายบอกขอบเขตมุมมองแผนก/ทั้งบริษัทชัดเจน *(ต้องอัปเดต 5 ไฟล์ `.gs` และกด Deploy New Version ใน Apps Script)*
- **`v1.4.2 (2026-12-26)`**:
  - ปรับ UX หน้าอนุมัติ (`assets/js/hr-approval-view.js`): คงหลักการ RBAC เดิม (ใบลาผู้จัดการเฉพาะ MD อนุมัติ) พร้อมแสดงป้าย **`🔒 เฉพาะ MD อนุมัติ`** / **`🔒 อนุมัติตนเองไม่ได้`** เมื่อรายการรออนุมัติแต่อยู่นอกสิทธิ์ และแก้ป้ายใบลา MD จาก `ผู้อนุมัติ: ผู้จัดการ` เป็น `รูปแบบ: แจ้งเพื่อทราบ (MD)` *(เฉพาะ Frontend — ไม่ต้อง Deploy GAS ใหม่)*
- **`v1.4.1 (2026-12-26)`**:
  - อัปเกรดระบบลายเซ็นดิจิทัลแยกเป็นโมดูลใหม่ `assets/js/signature-pad.js` (ครอบคลุมพื้นที่เต็มกรอบ 100% ด้วย `ResizeObserver` + exact inner-box mapping ไม่เยื้องแม้หด/ขยาย Sidebar หรือหมุนจอมือถือ, ลายเส้น Quadratic Bézier + velocity/pressure width + แตะจุดติดทันที, เส้นไกด์ไลน์ประจางๆ, ปุ่ม **↩️ ย้อนกลับทีละเส้น**, ปุ่ม **⛶ ขยายเซ็นเต็มจอ**, และ **Auto-Trim & Center PNG Export** รักษาสัดส่วนไม่ยืดไม่บีบ ≤ 50 KB)
  - ปรับ `assets/js/auth.js` ให้เปิดกรอบเซ็นลายเซ็นประจำตัวได้ทันทีไม่ต้องรอโหลดรูปลายเซ็นเก่า + ปรับ `assets/css/theme.css` ป้องกันการเลื่อนจอ/เลือกข้อความขณะเซ็นบน iOS/Android *(เฉพาะ Frontend — ไม่ต้อง Deploy GAS ใหม่)*
- **`v1.4.0 (2026-12-26)`**:
  - เพิ่ม **MD Auto-Approved Executive Notice** (`gas/LeaveService.gs` + `notifyOnMdLeaveNotice` ใน `gas/NotifyService.gs`): เมื่อ MD ยื่นแจ้งวันหยุด ระบบอนุมัติอัตโนมัติพร้อมส่งอีเมลแจ้งผู้จัดการ/ฝ่ายบุคคลเพื่อทราบ
  - เพิ่ม **ปุ่มหด–ขยายเมนูด้านข้าง (Collapsible Sidebar)** (`index.html`, `assets/css/theme.css`, `assets/js/app.js`) ใช้งานได้ทั้ง Desktop, Tablet และ Mobile + จำสถานะใน `localStorage`
  - ปรับ **Mobile & Tablet Responsive Polish** (ป้องกันหน้าจอล้นแนวนอน, แถบด้านบน 1 แถวกระชับ, ปฏิทินและตารางเลื่อนลื่นนิ้ว)
- **`v1.3.3 (2026-12-26)`**:
  - เพิ่มระบบแสดงสถานะกำลังทำงานครบทุกปุ่ม (`LMI.withButtonLoading` + `#globalBusyBar` แถบโหลดด้านบนสุดของหน้าจอ) ป้องกันการกดปุ่มซ้ำระหว่าง GAS ประมวลผล *(เฉพาะ Frontend ไม่ต้อง Deploy GAS ใหม่)*
- **`v1.3.2 (2026-12-26)`**:
  - RCA & Fix: แก้บั๊กเวลาเข้า-ออกงานเด้งกลับค่าเริ่มต้นใน `gas/DbService.gs` (`TEXT_FORCE_FIELDS.setting_value = true` + `getAppSettingsMap()` ใช้ `getDisplayValues()`) ป้องกัน Google Sheets แปลงเวลาเป็น `Date(1899-12-30)` และอัปเดตหน้าพนักงาน (`employee-view.js`) ให้ดึงเวลาเข้า-ออกงานจริงจาก `App_Settings`
- **`v1.3.1 (2026-12-26)`**:
  - อัปเดต `gas/HolidayOcrService.gs` ตามการยืนยัน Free Tier ของผู้ใช้ ให้รองรับ Google AI Studio Authorization Key (`AQ.`, มาตรฐานใหม่ พ.ค. 2026+) ร่วมกับ `AIza...` และเปลี่ยนมาส่งผ่าน Header `x-goog-api-key` แทน URL query parameter
- **`v1.3.0 (2026-12-26)`**:
  - เพิ่ม **รายงานผู้บริหาร & วิเคราะห์พฤติกรรมการลา** (`assets/js/executive-report.js`) + ตัวเลือกช่วงเวลา **รายเดือน (1 เดือน) / รายไตรมาส (Q1–Q4) / รายปี** ใน `reports-view.js` พร้อม 5 เกณฑ์คัดกรอง HR (Quota Burn, Bradford Factor, Adjacent-Holiday, Short-Notice, Health Alert), กราฟแนวโน้ม 12 เดือน, พิมพ์ A4 และ Excel 4 ชีต
  - เพิ่ม **โหลดวันหยุดราชการไทยประจำปี + นำเข้าวันหยุดแบบชุด** (`assets/js/holiday-importer.js`, `gas/HolidayOcrService.gs`, `saveHolidaysBulk` ใน `gas/AdminService.gs`) รองรับ Excel (`.xlsx`/`.csv`), Word (`.docx`), ภาพถ่ายประกาศวันหยุด (Zero-Billing Guard รับเฉพาะ `AIza...` ฟรี + โหมดวางข้อความ/เทียบภาพ 100% ฟรี)
- **`v1.2.0 (2026-12-26)`**:
  - เพิ่มเมนู **`📊 รายงาน & ส่งออก`** (`assets/js/reports-view.js`) แยกเฉพาะที่ Sidebar รองรับ 3 รายงานทางการ (*สรุปรายบุคคล Matrix*, *สรุปตามแผนก*, *รายละเอียดใบลา*), กรองปี พ.ศ./เดือน/แผนก/สถานะ, พิมพ์/PDF A4 (Landscape & Portrait + 4 ช่องลงนาม), ส่งออก Excel `.xlsx` 3 ชีต, และ CSV UTF-8 BOM *(ไม่ต้องแก้ GAS Backend)*
- **`v1.1.0 (2026-12-26)`**:
  - เพิ่ม **Zero-Trust Authorized File Proxy** (`gas/FileProxyService.gs` + `assets/js/file-viewer.js`) เปิดดูใบรับรองแพทย์และดึงรูปลายเซ็นบนใบลา A4 ได้ทุกเครื่อง/Incognito โดย Drive ยังคง Restricted 100%
  - เพิ่ม **Automated Email & Optional Webhook Notification** (`gas/NotifyService.gs`) แจ้งเตือนยื่นใบลา/อนุมัติ/ไม่อนุมัติ/ขอยกเลิก ฟรีผ่าน GAS `MailApp` (ทำงานนอก `LockService`)
  - เพิ่ม **Individual Quota Overrides & Carry-Over UI** (`gas/AdminService.gs` + `assets/js/admin-overrides.js`) สำหรับปรับโควตาตามอายุงานและยกยอดวันลาข้ามปี
  - เพิ่ม **Multi-Org White-Label & Hosting Package** (`manifest.json`, `.nojekyll`, `DEPLOYMENT_GUIDE.md`, Dynamic Company Settings ใน Admin + A4 + PDPA)
- **`v1.0.1 (2026-12-25)`**:
  - แก้บั๊ก CSS ที่ `lg:grid` ทับ `hidden` บนหน้าจอเดสก์ท็อปด้วยคลาส `.screen-hidden { display: none !important; }` ทำให้ก่อนล็อกอินแสดงเฉพาะ Landing Page 100% และเปลี่ยนหน้าสู่ App Shell หลังยืนยันตัวตนเท่านั้น
  - เพิ่มแท็บล็อกอิน **🛡️ ผู้ดูแลระบบ (Admin)** ตรวจสอบรหัสผ่านฝั่งเซิร์ฟเวอร์ผ่าน `ScriptProperties` (`ADMIN_PASSCODE` → Auto-upgrade `ADMIN_PASSCODE_HASH`) พร้อม Brute-Force Lockout
  - อัปเดตโลโก้หลัก LMI PNG (`assets/img/lmi-logo.png`) และผูก `DEFAULT_API_URL` ที่ผ่าน Live `pingHealth` แล้ว
- **`v1.0.0 (2026-12-25)`**:
  - สร้างและ Seed แท็บทั้ง 8 แท็บใน Google Sheet `Logmat Personel` (พนักงาน 12 คนพร้อมรหัสผ่านแบบ `SHA256:` และรักษาเลข `0` นำหน้า, 7 ประเภทการลา, วันหยุดปี 2026, ตั้งค่าเริ่มต้น `saturday_is_working = TRUE`)
  - พัฒนา Modular GAS Backend 9 ไฟล์ (`gas/*.gs`) ครบตาม 3-Step Cyber Shield (`[SEC-API-SHIELD]`, `[SEC-ALERT-RECOVER]`), 1-Step Hierarchical RBAC (`EMPLOYEE -> MANAGER -> MD`), Hourly Leave, Digital Signature Drive Pipeline, Soft-Delete, Fast LockService, Batch I/O
  - พัฒนา Modular Zero-Build Frontend (`index.html`, `assets/css/*`, `assets/js/*`) ธีม Nipon DevHub Pastel Minimal + LMI Brand SVG, Dark Mode, Full-Screen Landing Gate, PDPA Modal, Sync Reminder Popup + Offline Queue, A4 Print 4 ช่องลงนาม, Excel (`.xlsx`) & CSV (`UTF-8 BOM`)
  - จัดทำคู่มือการใช้งานภาษาไทยครบ 7 ส่วนทั้งในแอป (`assets/js/user-manual.js`) และ `USER_MANUAL.md` พร้อม `verify_standards.js`

### [KNOWN ISSUES]
- โฟลเดอร์ย่อย 4 โฟลเดอร์ใน Google Drive `LOGMAT Personel` จะถูกสร้างอัตโนมัติทันทีเมื่อรัน `setupMasterHubDb()` ใน Apps Script ครั้งแรก (เนื่องจาก Drive CLI plugin quota ชั่วคราวระหว่างสร้างแท็บ)
- แผนก บทบาท และผู้อนุมัติประจำตัวของพนักงานถูกตั้งค่าในแท็บ `Employees` ผู้ดูแลระบบสามารถปรับแผนก บทบาท และเลือกผู้อนุมัติโดยตรงได้ทันทีในหน้า **จัดการหลังบ้าน → รายชื่อพนักงาน & สิทธิ์**

### [NEXT STEP]
- นำไฟล์ `gas/*.gs` วางใน Apps Script ของ Sheet `Logmat Personel`, รัน `configureScriptProperties` + `setupMasterHubDb()` + `installSecurityAndBackupTriggers()`, Deploy Web App (`Execute as: Me`, `Anyone`), แล้วนำ `/exec` URL มาวางทดสอบ `pingHealth` และการเข้าสู่ระบบจริง
- ตรวจสอบและปรับรายชื่อ 6 แผนก + บทบาทจริงของพนักงานทั้ง 12 คนในหน้า Admin Management
