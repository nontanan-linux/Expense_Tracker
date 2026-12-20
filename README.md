# Expense_Tracker

ระบบบันทึกรายรับ-รายจ่ายและติดตามเงินสดภายในครอบครัว (Multi-user / Multi-account) พัฒนาบน **Google Apps Script + Google Sheets + Google Drive** พร้อมแนวทางพัฒนาแบบ Local-first ด้วย **VS Code + Git + GitHub (Open Source) + `clasp`**

> **สถานะปัจจุบัน:** พัฒนาโค้ด **`v0.1.0` (Foundation & Web App MVP)** เสร็จสมบูรณ์ใน `src/` — พร้อม push ขึ้น `Expense_Tracker_DEV` และทดสอบ End-to-End

## เอกสารออกแบบ (Documentation)
- [Expense_Tracker_Blueprint.md](./docs/Expense_Tracker_Blueprint.md) — Software Design Specification (SDS) ฉบับเต็ม
- [Implementation_Plan_v0.1.0.md](./docs/Implementation_Plan_v0.1.0.md) — แผนการพัฒนา `v0.1.0`

## โครงสร้างโปรเจกต์ (GitHub & Google Drive Mirror)
ชื่อโฟลเดอร์หลักบน **GitHub** และ **Google Drive (`Expense_Tracker/`)** ออกแบบให้ตรงกันเพื่อให้เปิดอ่านและค้นหาได้ง่าย:

```text
Expense_Tracker/
├── docs/                           # เอกสารสาธารณะ (mirror ทั้ง GitHub และ Drive)
│   └── private/                    # ข้อมูลส่วนตัว/Folder IDs (ignored ใน Git, เก็บใน Drive)
├── config/                         # แม่แบบ *.example.* บน GitHub / สำรองค่าจริงบน Drive
├── src/                            # Source Code ที่ push ขึ้น Google Apps Script
│   ├── appsscript.json             # Manifest (Asia/Bangkok, V8)
│   ├── Config.gs                   # Script Properties loader, Enums, Schema
│   ├── SheetRepository.gs          # Data-access layer (Google Sheets)
│   ├── AuthGuard.gs                # Web App PIN & Active User guard
│   ├── AssetService.gs             # Drive slips (ONLINE / DOWNLOAD, skip CASH)
│   ├── TransactionService.gs       # LockService, txn_id, dedup, lifecycle
│   ├── DashboardService.gs         # KPIs, cash wallets & breakdowns
│   ├── Main.gs                     # doGet, API wrappers, doPost stub (v0.2.0)
│   ├── Setup.gs                    # initSchema, seedDevData, bootstrapDriveFolders, healthCheck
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
Repository นี้เป็นแบบ **Public / Open Source** โปรดตรวจสอบให้แน่ใจว่า **ไม่มีการ commit** ข้อมูลต่อไปนี้:
- API Key, Token, `WEB_APP_PIN`, `.env`, `.clasprc.json`
- `scriptId` จริง (`.clasp.json`, `config/.clasp-dev.json`, `config/.clasp-prod.json`)
- Google Sheets / Drive Folder IDs และ Web App / Webhook URLs จริง
- ชื่อจริงสมาชิก, เบอร์โทร, เลขบัญชีธนาคาร, `line_user_id` หรือรูปสลิปจริง
- โน้ตส่วนตัวใน `docs/private/`

## การตั้งค่าเครื่องครั้งแรก (Local-first + `clasp`)
1. ติดตั้ง `clasp` และเข้าสู่ระบบด้วยบัญชี Google ของคุณ:
   ```bash
   npm install -g @google/clasp
   clasp login
   ```
2. คัดลอกไฟล์แม่แบบเพื่อใส่ `scriptId` จริงของโปรเจกต์คุณเอง (ไฟล์เหล่านี้ถูก ignore โดย `.gitignore`):
   ```bash
   cp config/.clasp-dev.example.json config/.clasp-dev.json
   cp config/.clasp-dev.json .clasp.json
   ```
3. Push โค้ดขึ้น `Expense_Tracker_DEV`:
   ```bash
   clasp push
   ```
4. เปิด Google Apps Script Editor ของ `Expense_Tracker_DEV` แล้วรันฟังก์ชันใน `Setup.gs` ตามลำดับ:
   - `bootstrapDriveFolders()` — สร้างโครงสร้างโฟลเดอร์ทั้งหมดไว้ภายใน `Expense_Tracker/` เท่านั้น และแสดง Folder IDs
   - นำ IDs ไปกรอกใน **Project Settings → Script Properties** ตาม [`config/env.example`](./config/env.example) (`ENV=DEV`, `SPREADSHEET_ID`, `SLIPS_ROOT_FOLDER_ID`, `REVIEW_FOLDER_ID`, `ASSET_ACCESS_MODE`, `ASSET_DOWNLOAD_ALLOWED`)
   - `initSchema()` — สร้างชีตทั้ง 5 แท็บพร้อมสูตรหน้า `Dashboard`
   - `seedDevData()` — ใส่ข้อมูลสมมติสำหรับทดสอบ `DEV` *(ชื่อจริงให้แก้บน Google Sheet ส่วนตัวเท่านั้น)*
   - `healthCheck()` — ตรวจความพร้อมทั้งหมด
5. กด **Deploy → New deployment → Web app** เพื่อเปิดใช้งานหน้าเว็บ 4 แท็บ

## สัญญาอนุญาต (License)
เผยแพร่ภายใต้ [MIT License](./LICENSE)
