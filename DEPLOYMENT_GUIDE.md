# คู่มือการขึ้นโฮสต์ออนไลน์ & นำไปปรับใช้สำหรับองค์กรอื่น (White-Label Deployment Guide)

**เวอร์ชัน:** `v1.1.0 (2026-12-26)` | **สถาปัตยกรรม:** Profile A (Zero-Build HTML5 + Google Apps Script + Sheets + Drive)

เอกสารนี้สรุปวิธีนำ **ระบบแจ้งลาหยุดพนักงาน** ขึ้นโฮสต์ฟรี (GitHub Pages / Netlify) เพื่อให้พนักงานเปิดใช้งานได้จากมือถือทุกเครื่อง และวิธีนำไปปรับชื่อ/โลโก้เพื่อเปิดใช้งานให้กับ **องค์กรใหม่** ภายใน 10 นาที

---

## 1. วิธีขึ้นโฮสต์ฟรีบน GitHub Pages (เพื่อให้มือถือพนักงานเข้าได้ทันที)

1. สร้าง Repository ใหม่บน GitHub (เช่น `lmi-leave-app`) — สามารถตั้งเป็น Public หรือ Private (ถ้ามี GitHub Pro/Team)
2. อัปโหลดไฟล์ทั้งหมดในโฟลเดอร์โปรเจกต์ **ยกเว้นไม่ต้องเปิดเผยความลับ** *(ไฟล์ทั้งหมดใน Frontend ไม่มี Secret หรือ Sheet ID อยู่แล้ว)*:
   - `index.html`, `manifest.json`, `.nojekyll`, `version.json`, `USER_MANUAL.md`, และโฟลเดอร์ `assets/`
   - *(โฟลเดอร์ `gas/` เก็บเป็นซอร์สโค้ดสำรองได้เพราะไม่มีรหัสผ่านหรือ Sheet ID ฝังอยู่เช่นกัน)*
3. ไปที่ **Settings → Pages → Build and deployment**:
   - Source: **Deploy from a branch**
   - Branch: **`main`** / Folder: **`/ (root)`** → กด **Save**
4. รอ ~1–2 นาที จะได้ลิงก์เช่น `https://<username>.github.io/lmi-leave-app/`
5. นำลิงก์นั้นไปวางในหน้า **จัดการหลังบ้าน → ตั้งค่าองค์กร → ลิงก์เว็บไซต์สาธารณะ** เพื่อให้อีเมลแจ้งเตือนมีปุ่มกดเปิดเว็บได้ทันที
6. **ปักหมุดเป็นแอปบนมือถือพนักงาน:**
   - **iPhone (Safari):** เปิดลิงก์ → กดปุ่มแชร์ → **Add to Home Screen (เพิ่มไปยังหน้าจอโฮม)**
   - **Android (Chrome):** เปิดลิงก์ → กดจุด 3 จุด → **Add to Home screen / Install app**

*(ทางเลือกเสริม: ลากทั้งโฟลเดอร์ไปวางบน **Netlify Drop** ที่ `app.netlify.com/drop` ก็ออนไลน์ได้ใน 30 วินาทีโดยไม่ต้องใช้ Git)*

---

## 2. วิธีนำไปพัฒนา / ติดตั้งให้องค์กรใหม่ (Multi-Org White-Label Playbook)

ระบบนี้ออกแบบให้แยกฐานข้อมูลตามองค์กร (`Entity_ID`) แบบ 100% (1 องค์กร = 1 Google Sheet + 1 Drive Folder + 1 GAS Project) ทำตาม 5 ขั้นตอนนี้ได้เลย:

1. **เตรียม Google Drive & Google Sheet ขององค์กรใหม่ (ตั้งสิทธิ์ Restricted เท่านั้น):**
   - สร้างโฟลเดอร์ใน Google Drive (เช่น `ACME_Leave_Workspace`) และสร้าง Google Sheet ใหม่ด้านใน
2. **ติดตั้ง GAS Backend (11 ไฟล์จากโฟลเดอร์ `gas/`):**
   - เปิด Sheet → **Extensions → Apps Script** → คัดลอกไฟล์ `.gs` ทั้ง 11 ไฟล์:
     `Config.gs`, `SecurityService.gs`, `AuthService.gs`, `DbService.gs`, `LeaveCalcService.gs`, `LeaveService.gs`, `AdminService.gs`, `FileProxyService.gs`, `NotifyService.gs`, `Triggers.gs`, `Code.gs`
   - แก้ `ENTITY_ID` ใน `gas/Config.gs` เป็นรหัสองค์กรใหม่ (เช่น `ENT-ACME`)
   - ตั้งค่า **Script Properties**: `MASTER_SHEET_ID`, `WORKSPACE_FOLDER_ID`, `ADMIN_EMAIL`, `ADMIN_PASSCODE` *(และ `NOTIFY_WEBHOOK_URL` หากต้องการเชื่อม LINE OA / Slack / Teams)*
   - รัน **`setupMasterHubDb()`** 1 ครั้ง (สร้างครบ 8 แท็บ + 4 โฟลเดอร์ Drive อัตโนมัติ) และ **`installSecurityAndBackupTriggers()`** 1 ครั้ง
   - Deploy Web App: **`Execute as: Me`** + **`Who has access: Anyone`** → คัดลอก `/exec` URL
3. **เปลี่ยนโลโก้และชื่อองค์กรฝั่ง Frontend (แก้แค่ 2 จุด):**
   - แทนที่ไฟล์รูปโลโก้ที่ `assets/img/lmi-logo.png` ด้วยโลโก้องค์กรใหม่
   - แก้ค่าเริ่มต้นใน `assets/js/config.js` (`COMPANY_NAME_TH`, `COMPANY_NAME_EN`, `ENTITY_ID`, `DEFAULT_API_URL`) และชื่อแอปใน `manifest.json` / `index.html`
4. **เพิ่มรายชื่อพนักงานและตั้งค่าเฉพาะองค์กรในหน้า Admin:**
   - ล็อกอินผ่านแท็บ **🛡️ ผู้ดูแลระบบ (Admin)** ด้วย `ADMIN_PASSCODE` ที่ตั้งไว้
   - ปรับนโยบายวันเสาร์ (`จันทร์–เสาร์` หรือ `จันทร์–ศุกร์`), แผนก, อีเมลแจ้งเตือน, ประเภทการลา, โควตาเฉพาะบุคคล, และเพิ่มรายชื่อพนักงาน
5. **ตรวจสอบก่อนส่งมอบลูกค้า:**
   - รัน `node verify_standards.js` ให้ผ่าน **`0 FAIL`** และทดสอบ `?action=pingHealth` บน URL `/exec` ให้ได้ HTTP `200` (`status: "healthy"`)
