# Expense_Tracker

ระบบบันทึกรายรับ-รายจ่ายและติดตามเงินสดภายในครอบครัว (Multi-user / Multi-account) พัฒนาบน **Google Apps Script + Google Sheets + Google Drive** พร้อมแนวทางพัฒนาแบบ Local-first ด้วย **VS Code + Git + GitHub (Open Source) + `clasp`**

> **สถานะปัจจุบัน:** เตรียมโครงสร้างโปรเจกต์และเอกสารสำหรับ `v0.1.0`

## เอกสารออกแบบ (Documentation)
- [Expense_Tracker_Blueprint.md](./docs/Expense_Tracker_Blueprint.md) — Software Design Specification (SDS) ฉบับเต็ม
- [Implementation_Plan_v0.1.0.md](./docs/Implementation_Plan_v0.1.0.md) — แผนการพัฒนา `v0.1.0`

## โครงสร้างโปรเจกต์
```text
expense-tracker/
├── docs/                           # เอกสารสาธารณะ (docs/private/ ถูก ignore)
├── src/                            # Source Code ที่ push ขึ้น Google Apps Script
│   └── appsscript.json
├── config/
│   ├── .clasp-dev.example.json     # แม่แบบ Script ID ของ DEV
│   ├── .clasp-prod.example.json    # แม่แบบ Script ID ของ PROD
│   └── env.example                 # แม่แบบตัวแปร Script Properties / .env
├── local_assets_cache/             # แคชไฟล์ทดสอบโหมด DOWNLOAD (ignored)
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
3. สร้าง **Script Properties** ใน Google Apps Script ตามรายชื่อใน [`config/env.example`](./config/env.example)
4. Push โค้ดขึ้น `Expense_Tracker_DEV`:
   ```bash
   clasp push
   ```

## สัญญาอนุญาต (License)
เผยแพร่ภายใต้ [MIT License](./LICENSE)
