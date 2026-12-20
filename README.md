# Expense_Tracker

ระบบบันทึกรายรับ-รายจ่ายและติดตามเงินสดภายในครอบครัว (**Multi-user / Multi-account**) สร้างบน **Google Apps Script + Google Sheets + Google Drive** พร้อมแนวทางพัฒนาแบบ Local-first ด้วย **VS Code + Git + GitHub (Open Source) + `clasp`**

> **สถานะปัจจุบัน:** **`v0.1.0-alpha`** — โค้ด Backend Core และ Web App MVP อยู่ใน `src/` แล้ว แต่ **ยังไม่ได้ Deploy และทดสอบจริงบน Google Apps Script** (อยู่ระหว่างเตรียมรัน `DEV` และทดสอบตาม TC-01–TC-10)

## สถานะฟีเจอร์ (Feature Status)

| ฟีเจอร์ | โมดูล | สถานะ | หมายเหตุ |
| :--- | :--- | :---: | :--- |
| Config / Schema / Enums | `src/Config.gs` | 🟡 เขียนโค้ดแล้ว | ยังรอทดสอบจริงบน `DEV` |
| Google Sheets CRUD (5 ชีต) | `src/SheetRepository.gs` | 🟡 เขียนโค้ดแล้ว | Dynamic header mapping + JSON-safe output |
| PIN & User Allowlist Guard | `src/AuthGuard.gs` | 🟡 เขียนโค้ดแล้ว | เปิดใช้ `WEB_APP_PIN` แบบตัวเลือก |
| จัดการไฟล์สลิป (`ONLINE` / `DOWNLOAD`, ข้าม `CASH`) | `src/AssetService.gs` | 🟡 เขียนโค้ดแล้ว | Auto-folder `YYYY/YYYY-MM/`, จำกัดแคช 100 KB |
| ตรรกะธุรกรรม, `LockService`, กันซ้ำ, Soft Delete | `src/TransactionService.gs` | 🟡 เขียนโค้ดแล้ว | รองรับ `PENDING` / `CONFIRMED` / `DELETED` |
| สรุป Dashboard & ยอดกระเป๋าเงินสดรายคน | `src/DashboardService.gs` | 🟡 เขียนโค้ดแล้ว | สูตรตรงกับ Blueprint 7.1 |
| Web App 4 แท็บ (Mobile-first) | `src/Index.html`, `Styles.html`, `Scripts.html` | 🟡 เขียนโค้ดแล้ว | Manual & Quick Drop (ยังไม่รองรับ Auto-Fill OCR) |
| สคริปต์ติดตั้ง & ตรวจความพร้อม + Smoke Tests | `src/Setup.gs`, `src/SmokeTests.gs` | 🟡 เขียนโค้ดแล้ว | `initSchema`, `seedDevData`, `healthCheck`, `runDevSmokeTests` |
| หน้าจัดการ `Users` / `Accounts` / `Categories` บนเว็บ | — | ❌ ยังไม่ทำ | ปัจจุบันแก้ไขใน Google Sheets โดยตรง |
| LINE OA Webhook, Flex Message, `LINE_TEXT`, `LINE_BANK_MSG` | `LineHandler.gs` | ❌ แผน `v0.2.0` | ปัจจุบัน `doPost()` ใน `Main.gs` เป็น stub |
| AI/OCR อ่านสลิปอัตโนมัติ + Auto-Fill | `SlipParser.gs` | ❌ แผน `v0.3.0` | รอเลือกผู้ให้บริการ OCR |
| สำรองข้อมูล `.xlsx` อัตโนมัติ (Time-driven Trigger) | `BackupJob.gs` | ❌ แผน `v0.4.0` | เก็บที่ `prod/Backups/YYYY/` |
| Automated CI/CD (`clasp push`) & `GmailAlertJob` | — | ❌ แผน `v0.5.0+` | ส่วนต่อขยาย (Optional) |

## เอกสารออกแบบ (Documentation)
- [Expense_Tracker_Blueprint.md](./docs/Expense_Tracker_Blueprint.md) — Software Design Specification (SDS) ฉบับเต็ม
- [Implementation_Plan_v0.1.0.md](./docs/Implementation_Plan_v0.1.0.md) — แผนการพัฒนาและกรณีทดสอบ TC-01 ถึง TC-10

## โครงสร้างโปรเจกต์ (GitHub & Google Drive 1-to-1 Mirror)
```text
Expense_Tracker/
├── docs/                           # เอกสารสาธารณะ (mirror ทั้ง GitHub และ Drive)
│   └── private/                    # ข้อมูลส่วนตัว/Folder IDs (ignored ใน Git, เก็บใน Drive)
├── config/                         # แม่แบบ *.example.* บน GitHub / สำรองค่าจริงบน Drive
├── src/                            # Source Code ที่ push ขึ้น Google Apps Script
│   ├── appsscript.json             # Manifest (Asia/Bangkok, V8)
│   ├── Config.gs
│   ├── SheetRepository.gs
│   ├── AuthGuard.gs
│   ├── AssetService.gs
│   ├── TransactionService.gs
│   ├── DashboardService.gs
│   ├── Main.gs                     # doGet, API wrappers, doPost stub
│   ├── Setup.gs                    # initSchema, seedDevData, bootstrapDriveFolders, healthCheck
│   ├── SmokeTests.gs               # DEV-only automated checks (TC-01, TC-02, TC-05, TC-06, TC-07)
│   ├── Index.html                  # Web App 4-tab layout
│   ├── Styles.html                 # Responsive mobile-first styling
│   └── Scripts.html                # Client logic, image compression, modals
├── dev/                            # (Drive only) DB_Expense_Tracker_DEV, Slips_Test/, Sample_Slips/
├── prod/                           # (Drive only) DB_Expense_Tracker_PROD, Slips/, Backups/
├── archive/                        # (Drive only) ไฟล์ปีเก่าๆ เมื่อแยกฐานข้อมูลรายปี
├── local_assets_cache/             # แคชไฟล์ทดสอบโหมด DOWNLOAD (local only, ignored)
├── .claspignore
├── .gitignore
├── LICENSE
└── README.md
```

## นโยบาย Open Source & ข้อมูลส่วนตัว
Repository นี้เป็นแบบ **Public / Open Source** โปรด **ห้าม commit** ข้อมูลต่อไปนี้:
- API Key, Token, `WEB_APP_PIN`, `.env`, `.clasprc.json`
- `scriptId` จริง (`.clasp.json`, `config/.clasp-dev.json`, `config/.clasp-prod.json`)
- Google Sheets / Drive Folder IDs และ Web App / Webhook URLs จริง
- ชื่อจริงสมาชิก, เบอร์โทร, เลขบัญชีธนาคาร, `line_user_id` หรือรูปสลิปจริง
- โน้ตส่วนตัวใน `docs/private/`

## วิธีเริ่มต้นรันบน `DEV` (Quick Start)

### 1. เตรียม Google Sheet & Apps Script
1. สร้างโฟลเดอร์ `Expense_Tracker/` บน Google Drive (หรือให้ `bootstrapDriveFolders()` สร้างให้ในขั้นที่ 3)
2. สร้าง Google Sheet ชื่อ **`DB_Expense_Tracker_DEV`** ไว้ใน `Expense_Tracker/dev/` แล้วจด **Spreadsheet ID** จาก URL
3. เปิด **Extensions → Apps Script** ตั้งชื่อโปรเจกต์ว่า **`Expense_Tracker_DEV`**

### 2. นำโค้ด `src/` ขึ้น Google Apps Script (เลือก 1 วิธี)
- **วิธี A — วางโค้ดโดยตรง (ไม่ต้องติดตั้ง Node.js):**
  เปิด **Project Settings → Show "appsscript.json" manifest file in editor** แล้วคัดลอกไฟล์ทั้งหมดใน `src/` (`appsscript.json`, ไฟล์ `.gs` 9 ไฟล์, ไฟล์ `.html` 3 ไฟล์) ไปสร้างให้ชื่อตรงกันใน Apps Script Editor
- **วิธี B — ใช้ `clasp push` (Local-first):**
  ```bash
  npm install -g @google/clasp
  clasp login
  cp config/.clasp-dev.example.json config/.clasp-dev.json   # ใส่ DEV Script ID จริง
  cp config/.clasp-dev.json .clasp.json
  clasp push
  ```

### 3. ตั้งค่า Script Properties (`DEV`)
เพิ่มค่าใน **Project Settings → Script Properties** ตาม [`config/env.example`](./config/env.example):
- `ENV` = `DEV`
- `SPREADSHEET_ID` = `<YOUR_DEV_SPREADSHEET_ID>`
- `SLIPS_ROOT_FOLDER_ID` = `<DEV_SLIPS_TEST_FOLDER_ID>` *(รัน `bootstrapDriveFolders()` เพื่อสร้าง/ดู ID ได้)*
- `REVIEW_FOLDER_ID` = `<DEV_REVIEW_NEEDED_FOLDER_ID>`
- `ASSET_ACCESS_MODE` = `ONLINE` (หรือ `DOWNLOAD`)
- `ASSET_CACHE_TTL_SEC` = `600`
- `ASSET_DOWNLOAD_ALLOWED` = `FALSE` (เปลี่ยนเป็น `TRUE` เมื่อต้องการเปิดปุ่มดาวน์โหลดสลิป)
- `WEB_APP_PIN` = *(ไม่บังคับ — ตั้งเมื่อ Deploy แบบ `Anyone`)*

### 4. เตรียมฐานข้อมูล & ทดสอบ
เปิด `Setup.gs` แล้วกด **Run** ตามลำดับ:
1. `initSchema()` — สร้าง 5 ชีตและสูตรหน้า `Dashboard`
2. `seedDevData()` — ใส่ข้อมูลสมมติสำหรับ `DEV` *(ชื่อจริงให้แก้ใน Google Sheet ส่วนตัวเท่านั้น)*
3. `healthCheck()` — ยืนยันว่าทุก check ขึ้น `"ok": true`
4. *(แนะนำ)* เปิด `SmokeTests.gs` แล้วรัน `runDevSmokeTests()` เพื่อยืนยันตรรกะหลัก (TC-01, TC-02, TC-05, TC-06, TC-07)

### 5. Deploy Web App
กด **Deploy → New deployment → Web app** (`Execute as: Me`, `Who has access: Only myself` หรือ `Anyone` เมื่อตั้ง `WEB_APP_PIN` แล้ว) จากนั้นเปิด URL เพื่อใช้งานทั้ง 4 แท็บ

## Roadmap
- **`v0.1.0`** — Foundation, 5-Sheet DB, `AssetService`, Web App 4 แท็บ (Manual & Quick Drop)
- **`v0.2.0`** — LINE OA Webhook, Flex Message / Postback, `LINE_TEXT` & `LINE_BANK_MSG`
- **`v0.3.0`** — AI/OCR `SlipParser.gs` + ทดสอบกับ `dev/Sample_Slips/`
- **`v0.4.0`** — `BackupJob.gs` Time-driven Trigger + Cutover ขึ้น `prod/`
- **`v0.5.0+`** — GitHub Actions (`clasp push`) & `GmailAlertJob.gs`

## สัญญาอนุญาต (License)
เผยแพร่ภายใต้ [MIT License](./LICENSE)
