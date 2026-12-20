# Expense_Tracker_Blueprint — Software Design Specification (SDS)

| รายการ | รายละเอียด |
| :--- | :--- |
| **ชื่อเอกสาร** | Software Design Specification (SDS) — Expense_Tracker |
| **รหัส/ชื่อไฟล์มาตรฐาน** | `Expense_Tracker_Blueprint` (เก็บที่ Google Drive: `Expense_Tracker/00_Docs_and_Designs/`) |
| **เวอร์ชัน** | 1.0 (Baseline ก่อนเริ่มพัฒนา) |
| **วันที่จัดทำ** | 2026-12-20 |
| **สถานะ** | Blueprint — พร้อมใช้เป็นเกณฑ์ตั้งต้นในการพัฒนา |
| **ขอบเขตที่รวมไว้** | ขอบเขตครอบครัว, การติดตามเงินสด, LINE OA + Web App, โครงสร้าง Google Drive, Git + GitHub (Public/Open Source) + `clasp`, และการควบคุมโหมดเข้าถึง Asset แบบ `ONLINE` / `DOWNLOAD` |

## สารบัญ

1. [ภาพรวมและขอบเขตระบบ (System Overview & Scope)](#1-ภาพรวมและขอบเขตระบบ-system-overview--scope)
2. [โครงสร้างโปรเจกต์ (Local/GitHub & Google Drive)](#2-โครงสร้างโปรเจกต์-localgithub--google-drive)
3. [สถาปัตยกรรมโมดูล (Module Architecture)](#3-สถาปัตยกรรมโมดูล-module-architecture)
4. [แผนภาพสถาปัตยกรรมและกระแสข้อมูล (System Architecture & Data Flow)](#4-แผนภาพสถาปัตยกรรมและกระแสข้อมูล-system-architecture--data-flow)
5. [การออกแบบโหมดเข้าถึง Asset (ONLINE vs. DOWNLOAD)](#5-การออกแบบโหมดเข้าถึง-asset-online-vs-download)
6. [การออกแบบฐานข้อมูล (DB_Expense_Tracker_PROD / _DEV)](#6-การออกแบบฐานข้อมูล-db_expense_tracker_prod--_dev)
7. [ตรรกะหลักและวงจรสถานะ (Core Logic & State Machine)](#7-ตรรกะหลักและวงจรสถานะ-core-logic--state-machine)
8. [ช่องทางใช้งานและ User Flows (Interfaces)](#8-ช่องทางใช้งานและ-user-flows-interfaces)
9. [ค่าตั้งค่า ความปลอดภัย และข้อกำหนดไม่ใช่เชิงฟังก์ชัน (Config & NFR)](#9-ค่าตั้งค่า-ความปลอดภัย-และข้อกำหนดไม่ใช่เชิงฟังก์ชัน-config--nfr)
- [ภาคผนวก: ข้อควรระวังทางเทคนิคก่อนเริ่มพัฒนา (Implementation Notes)](#ภาคผนวก-ข้อควรระวังทางเทคนิคก่อนเริ่มพัฒนา-implementation-notes)

---

## 1. ภาพรวมและขอบเขตระบบ (System Overview & Scope)

### 1.1 ชื่อโปรเจกต์: `Expense_Tracker`
1. **Apps Script:** `Expense_Tracker_PROD` / `Expense_Tracker_DEV`
2. **GitHub Repository (Public / Open Source):** `expense-tracker` *(เปิดเผยเฉพาะ Source Code และโครงสร้างทั่วไป ห้ามเก็บข้อมูลส่วนตัว, ID จริง, ความลับ หรือสลิป)*

### 1.2 เป้าหมาย
ระบบบันทึกรายรับ-รายจ่ายและติดตามเงินสดภายในครอบครัว แบบใช้งานหลายคน (**Multi-user**) และหลายกระเป๋าเงิน (**Multi-account**)

### 1.3 เทคโนโลยีหลัก (Stack)
1. **Backend & Web App:** Google Apps Script (GAS)
2. **Database:** Google Sheets (`DB_Expense_Tracker_PROD` / `_DEV`)
3. **Asset Storage & Backup:** Google Drive
4. **Messaging Interface:** LINE Messaging API (LINE OA ของครอบครัว)
5. **Slip Extraction:** AI / OCR API
6. **Development & Version Control:** VS Code + Git + GitHub (Public Repo / Open Source) + `clasp` (แนวทาง Local-first)

### 1.4 ความสามารถหลัก
1. ระบุได้ว่า **ใคร** มีรายรับจากอะไร และมีรายจ่ายค่าอะไร
2. รองรับการรับข้อมูลหลายช่องทาง: ส่งรูปสลิป, Forward ข้อความแจ้งเตือนธนาคาร, พิมพ์ข้อความสั้นๆ และกรอกผ่านหน้าเว็บ (**Hybrid Form**)
3. จัดเก็บรูปสลิปไว้ใน Google Drive โดย **ยกเว้นรายการเงินสด (`CASH`)** เพื่อประหยัดพื้นที่
4. ติดตามย้อนกลับ (**Track back**) การกดเงินสด และรายการจ่ายด้วยเงินสดของสมาชิกแต่ละคนได้

### 1.5 นโยบายแยกเก็บและสำรอง Code vs. Asset (Open Source Safe)
1. **Source Code:** เก็บไว้ 2 ที่ ได้แก่ **Git / GitHub (Public / Open Source)** สำหรับประวัติทุกเวอร์ชัน/Branch/Tag (เฉพาะโค้ด, แม่แบบ Config และเอกสารสาธารณะที่ไม่มีข้อมูลส่วนตัว) และ **Apps Script บน Drive** สำหรับเก็บเวอร์ชันล่าสุดที่พร้อมรัน (ซิงค์ผ่าน `clasp`)
2. **ข้อมูลส่วนตัว & ความลับ (Private Only):** เก็บเฉพาะใน **GAS Script Properties**, ไฟล์ `.env` / `config/.clasp-*.json` ฝั่งเครื่อง และ **Google Sheets/Drive ส่วนตัว** ห้าม commit ขึ้น GitHub เด็ดขาด (รวมถึง `scriptId`, `SPREADSHEET_ID`, Folder IDs, Webhook/Web App URLs, ชื่อสมาชิกจริง, เลขบัญชี, LINE User ID และข้อมูล Seed จริง)
3. **Assets:** เก็บไว้ที่ **Google Drive เท่านั้น** (ไม่นำรูปสลิปจริง `Sample_Slips` คู่มือส่วนตัว หรือไฟล์ `.xlsx` ขึ้น Git/GitHub) หากต้องการสำรอง Asset 2 ที่เพิ่มเติมในอนาคต ควรใช้วิธี Export/Sync ไปยังฮาร์ดดิสก์ภายนอกหรือคลาวด์ส่วนตัวแทน GitHub

### 1.6 ข้อจำกัดสำคัญ
> [!WARNING]
> โดยทั่วไปบอทไม่สามารถอ่านข้อความในห้องแชท LINE ของธนาคาร (เช่น KBank Live, SCB Connect) โดยตรงได้ จึงต้องใช้ **LINE OA ของครอบครัว** เป็นจุดรับข้อมูลกลาง (ส่งสลิปหรือ Forward ข้อความแจ้งเตือนเข้ามา)

---

## 2. โครงสร้างโปรเจกต์ (Local/GitHub & Google Drive)

### 2.1 โครงสร้างฝั่งเครื่อง & GitHub (`expense-tracker/`)

```text
expense-tracker/
├── .git/                           # ประวัติเวอร์ชันในเครื่อง
├── .github/workflows/              # (ตัวเลือก) CI/CD สำหรับ clasp push ในอนาคต
├── docs/                           # เอกสารสาธารณะ (ห้ามใส่ข้อมูลส่วนตัว/ID จริง)
│   └── private/                    # โน้ตส่วนตัวในเครื่อง (ถูกบล็อกใน .gitignore)
├── src/                            # Source Code หลักที่ push ขึ้น GAS
│   ├── appsscript.json
│   ├── *.gs
│   └── *.html
├── config/
│   ├── .clasp-dev.example.json     # แม่แบบ Script ID ของ DEV (commit ขึ้น GitHub ได้)
│   ├── .clasp-prod.example.json    # แม่แบบ Script ID ของ PROD (commit ขึ้น GitHub ได้)
│   ├── .clasp-dev.json             # ค่า Script ID จริงของ DEV (ถูกบล็อกใน .gitignore)
│   ├── .clasp-prod.json            # ค่า Script ID จริงของ PROD (ถูกบล็อกใน .gitignore)
│   └── env.example                 # แม่แบบชื่อตัวแปร (ไม่มีรหัสผ่านหรือค่าจริง)
├── local_assets_cache/             # พักไฟล์ทดสอบจากโหมด DOWNLOAD (ถูกบล็อกใน .gitignore)
├── .claspignore                    # กันไม่ให้ไฟล์ที่ไม่ใช่โค้ดถูก push ขึ้น GAS
├── .gitignore                      # กันความลับ, ID จริง, โน้ตส่วนตัว และไฟล์ Asset
├── LICENSE                         # สัญญาอนุญาต Open Source (เช่น MIT)
└── README.md                       # คู่มือตั้งค่าเครื่องและ Workflow (ไม่ใส่ URL/ID จริง)
```

- **`.gitignore` (ห้ามขึ้น Git/GitHub Public):**
  - ไฟล์ความลับและ Token: `.env`, `.env.*` (ยกเว้น `env.example`), `.clasprc.json`, API Key, LINE Tokens
  - ไฟล์ผูกโปรเจกต์/ID จริง: `.clasp.json`, `config/.clasp-dev.json`, `config/.clasp-prod.json`
  - ข้อมูลส่วนตัว/โน้ตภายใน: `docs/private/`, `local_assets_cache/`, ไฟล์สลิป/เอกสาร/สำรองข้อมูล (`.jpg`, `.png`, `.pdf`, `.xlsx`, `.csv` ที่มีข้อมูลจริง)
- **`.claspignore` (ห้ามขึ้น Apps Script):** `.git/`, `.github/`, `docs/`, `README.md`, `LICENSE`, `local_assets_cache/`, `config/` และสคริปต์เทสต์ฝั่งเครื่อง

### 2.2 โครงสร้างฝั่ง Google Drive (`Expense_Tracker/` — ปรับชื่อให้ตรงกับ GitHub)

```text
Expense_Tracker/
├── docs/                           # เอกสารสาธารณะที่ mirror จาก GitHub + คู่มือครอบครัว
│   ├── Expense_Tracker_Blueprint.md
│   ├── Implementation_Plan_v0.1.0.md
│   ├── Expense_Tracker_User_Guide  # คู่มือสั้นๆ สำหรับสมาชิกในครอบครัว
│   └── private/                    # ข้อมูลส่วนตัว (เช่น drive_folder_ids.md, บันทึกภายใน) — ห้ามแชร์ & ไม่ขึ้น GitHub
│
├── config/                         # สำรองค่าตั้งค่าจริง (.env, .clasp-*.json, Script Properties) — ห้ามขึ้น GitHub
│
├── prod/
│   ├── DB_Expense_Tracker_PROD     # Google Sheet ฐานข้อมูลจริง (+ GAS PROD)
│   ├── Slips/                      # เฉพาะรูปสลิป (ไม่สร้างไฟล์สำหรับเงินสด)
│   │   ├── 2026/
│   │   │   └── 2026-12/            # ระบบสร้างโฟลเดอร์ย่อย ปี/YYYY-MM อัตโนมัติ
│   │   └── _Review_Needed/         # (ตัวเลือก) พักสลิปที่อ่านวันที่/ยอดไม่ได้เลย
│   └── Backups/
│       └── 2026/                   # DB_Expense_Tracker_PROD_Backup_YYYY-MM.xlsx
│
├── dev/
│   ├── DB_Expense_Tracker_DEV      # Google Sheet ทดสอบ (+ GAS DEV)
│   ├── Slips_Test/                 # ปลายทางรูปสลิปฝั่งทดสอบ
│   │   └── _Review_Needed/         # พักสลิปทดสอบที่อ่านวันที่ไม่ได้
│   └── Sample_Slips/               # สลิปตัวอย่าง (ปิดบังข้อมูลจริง) ไว้เทสต์ AI/OCR
│
└── archive/                        # เก็บไฟล์ปีเก่าๆ เมื่อแยกฐานข้อมูลรายปี
```

#### ตารางเทียบโครงสร้าง GitHub vs. Google Drive (1-to-1 Mirror)

| โฟลเดอร์ | GitHub (`Public / Open Source`) | Google Drive (`Private` ภายใน `Expense_Tracker/`) |
| :--- | :--- | :--- |
| **`docs/`** | Blueprint, Implementation Plans | สำเนาเอกสารเดียวกัน + `Expense_Tracker_User_Guide` |
| **`docs/private/`** | *(ถูกบล็อกใน `.gitignore`)* | `drive_folder_ids.md`, โน้ต/ข้อมูลส่วนตัว |
| **`config/`** | แม่แบบ `*.example.*` (ไม่มีค่าจริง) | สำรองไฟล์ตั้งค่าจริง (`.env`, `.clasp-*.json`, Script Properties) |
| **`src/`** | โค้ดหลัก (`*.gs`, `*.html`, `appsscript.json`) | *(โค้ดรันอยู่ใน Google Apps Script ที่ผูกกับ `DB_Expense_Tracker_*`)* |
| **`dev/`** | *(ไม่เก็บใน Git)* | `DB_Expense_Tracker_DEV`, `Slips_Test/`, `Sample_Slips/` |
| **`prod/`** | *(ไม่เก็บใน Git)* | `DB_Expense_Tracker_PROD`, `Slips/`, `Backups/` |
| **`archive/`** | *(ไม่เก็บใน Git)* | ไฟล์ปีเก่าๆ เมื่อแยกฐานข้อมูลรายปี |
| **`local_assets_cache/`** | *(ถูกบล็อกใน `.gitignore` — มีเฉพาะในเครื่อง)* | *(ไม่เก็บ)* |

- **กฎการจัดเก็บไฟล์ (Project Folder Isolation):** ไฟล์ทั้งหมดของโปรเจกต์ต้องเก็บอยู่ **ภายในโฟลเดอร์ `Expense_Tracker/` เท่านั้น** (ห้ามวางไฟล์กระจัดกระจายนอกโฟลเดอร์โปรเจกต์ ทั้งบน Google Drive และในโฟลเดอร์โปรเจกต์บนเครื่อง)
- **ข้อสังเกตตำแหน่งโค้ดบน Drive:** โค้ด `.gs` / `.html` จะถูกเก็บอยู่ภายในโปรเจกต์ Google Apps Script (`scriptId`) ไม่ได้วางเป็นไฟล์ `.gs` เปล่าๆ ในโฟลเดอร์ Drive แนะนำให้เริ่มแบบ **Container-bound** ผูกติดกับ `DB_Expense_Tracker_DEV` และ `_PROD` โดยอ้างอิง ID ทั้งหมดผ่าน **Script Properties** เพื่อให้แยกเป็น Standalone ได้ง่ายในภายหลัง
- **การตั้งชื่อและวางไฟล์สลิป:** จัดเข้าโฟลเดอร์ `YYYY/YYYY-MM/` ตามวันที่เกิดรายการจริง (`txn_date`) รวมถึงรายการ `PENDING` (ใช้ `_Review_Needed/` เฉพาะเคสอ่านวันที่ไม่ได้) และตั้งชื่อไฟล์เป็น `YYYY-MM-DD_UserID_Amount_TxnID.jpg` เช่น:
  - `2026-12-20_U01_350.00_TXN-20261220-003.jpg`

### 2.3 สิทธิ์การเข้าถึง (Sharing & Permissions)

| กลุ่มผู้ใช้งาน | `01_PROD/` และฐานข้อมูล DB | `Slips/` | `02_DEV/` และ `00_Docs/` |
| :--- | :--- | :--- | :--- |
| **ผู้ดูแลระบบ** | Owner / Editor | Owner / Editor | Owner / Editor |
| **สมาชิกครอบครัว** | ไม่แชร์สิทธิ์แก้ไข (ใช้งานผ่าน LINE OA / Web App) | Viewer (กรณีให้กดลิงก์ดูรูปตรงจากตาราง) | ไม่แชร์ (แชร์เฉพาะ `Expense_Tracker_User_Guide` แบบ Viewer) |

> [!TIP]
> หากต้องการไม่แชร์โฟลเดอร์ `Slips/` ให้ใครเลยใน Drive สามารถให้ Web App ดึงไฟล์มาแสดงผ่านระบบตัวเองโดยคงสิทธิ์ไฟล์เป็นส่วนตัวได้

---

## 3. สถาปัตยกรรมโมดูล (Module Architecture)

แยกไฟล์ตามหน้าที่ (**Separation of Concerns**) เพื่อให้ดูแลและทดสอบได้สะดวก

### 3.1 Backend (`src/*.gs`)

| ไฟล์ / โมดูล | หน้าที่รับผิดชอบหลัก |
| :--- | :--- |
| `Config.gs` | อ่านค่าจาก Script Properties, ค่าคงที่/Enum (`type`, `status`, `payment_method`), และพารามิเตอร์โหมด Asset |
| `Main.gs` | จุดเข้าหลักของระบบ: `doGet()` เปิดหน้า Web App และ `doPost()` รับ Webhook จาก LINE OA |
| `AuthGuard.gs` | ตรวจสอบสิทธิ์ผู้ใช้ (`line_user_id` อยู่ในชีต `Users` และตรวจสอบ PIN บน Web App ถ้าเปิดใช้งาน) |
| `LineHandler.gs` | แยกประเภทข้อความ LINE (รูปสลิป, Forward แจ้งเตือนธนาคาร, ข้อความเงินสด, ปุ่ม Postback) และตอบกลับข้อความ/Flex Message |
| `SlipParser.gs` | สกัดข้อมูลจากรูปสลิป (AI/OCR) และแกะข้อความจาก LINE ธนาคาร รวมถึงเสนอประเภท/บัญชีเริ่มต้น |
| `TransactionService.gs` | ตรรกะธุรกิจหลัก: สร้าง `txn_id`, ตรวจสลิปซ้ำ (`slip_ref_id`), คุมคิวด้วย `LockService`, บันทึก/ยืนยัน `PENDING`/แก้ไข/Soft Delete |
| `SheetRepository.gs` | ชั้นติดต่อ Google Sheets (อ่าน/เขียน/อัปเดตแถวใน `Users`, `Accounts`, `Categories`, `Transactions`) |
| `AssetService.gs` | (พัฒนามาจาก `DriveService.gs`) ตัวกลางจัดการ Asset ใน Google Drive: สร้างโฟลเดอร์ `YYYY/YYYY-MM/`, ตั้งชื่อและอัปโหลดสลิป (ข้ามเมื่อเป็น `CASH`), และสลับโหมดเข้าถึง `ONLINE` / `DOWNLOAD` |
| `DashboardService.gs` | สรุปรายรับ-รายจ่ายแยกตามสมาชิก/หมวดหมู่ และคำนวณยอดเงินคงเหลือของบัญชีธนาคารและกระเป๋าเงินสด |
| `BackupJob.gs` | งานตั้งเวลา (Time-driven Trigger) สำหรับ Export สำเนาข้อมูล `.xlsx` ไปเก็บที่ `01_PROD/Backups/YYYY/` และแจ้งเตือนสรุปรายการ `PENDING` |

### 3.2 Frontend (`src/*.html`)

- **`Index.html`:** โครงสร้างหน้าเว็บหลักและเมนูนำทาง (4 แท็บ)
- **`Styles.html`:** จัดรูปแบบหน้าจอแบบ Responsive (เน้นใช้งานบนมือถือ)
- **`Scripts.html`:** ตรรกะฝั่งหน้าเว็บ (Smart Defaults, เรียก Backend ผ่าน `google.script.run`, อัปโหลดสลิปแบบ Base64, แสดงกราฟ/สรุปผล)

---

## 4. แผนภาพสถาปัตยกรรมและกระแสข้อมูล (System Architecture & Data Flow)

> [!NOTE]
> ส่วนนี้เพิ่มเข้ามาเพื่อเติมหมายเลขหัวข้อที่ 4 ซึ่งเว้นว่างในต้นฉบับ โดยวาดจากองค์ประกอบที่กำหนดไว้ในหัวข้อ 1–3 และ 5–9 เท่านั้น (ไม่มีการเพิ่มข้อกำหนดใหม่)

### 4.1 ภาพรวมสถาปัตยกรรมระบบ

```mermaid
flowchart LR
    subgraph Users["ผู้ใช้งาน (สมาชิกครอบครัว)"]
        LINE["LINE OA ของครอบครัว"]
        WEB["Web App (มือถือ/เบราว์เซอร์)"]
    end

    subgraph Dev["สภาพแวดล้อมพัฒนา (Local-first)"]
        GIT["VS Code + Git / GitHub (Public/Open Source)"]
        CLASP["clasp push"]
        CACHE["local_assets_cache/ (โหมด DOWNLOAD)"]
    end

    subgraph GAS["Google Apps Script (Expense_Tracker_PROD / _DEV)"]
        MAIN["Main.gs (doPost / doGet)"]
        AUTH["AuthGuard.gs"]
        LH["LineHandler.gs"]
        PARSER["SlipParser.gs"]
        TXN["TransactionService.gs (LockService)"]
        REPO["SheetRepository.gs"]
        ASSET["AssetService.gs (ONLINE / DOWNLOAD)"]
        DASH["DashboardService.gs"]
        BACKUP["BackupJob.gs (Trigger)"]
    end

    subgraph Storage["บริการและพื้นที่จัดเก็บ"]
        SHEET["Google Sheets (5 ชีต)"]
        DRIVE["Google Drive (Slips/ & Backups/)"]
        OCR["AI / OCR API"]
    end

    LINE -->|Webhook / Postback| MAIN
    WEB -->|google.script.run| MAIN
    GIT --> CLASP --> GAS
    MAIN --> AUTH --> LH
    AUTH --> TXN
    AUTH --> DASH
    LH --> PARSER
    LH --> TXN
    TXN --> REPO --> SHEET
    TXN --> ASSET --> DRIVE
    PARSER --> OCR
    ASSET -.->|Dev/Test DOWNLOAD| CACHE
    DASH --> REPO
    BACKUP --> SHEET
    BACKUP --> DRIVE
```

---

## 5. การออกแบบโหมดเข้าถึง Asset (ONLINE vs. DOWNLOAD)

โมดูล `AssetService.gs` ทำหน้าที่เป็นชั้นตัวกลาง (**Abstraction Layer**) โดยโมดูลอื่นส่งแค่ `file_id` และวัตถุประสงค์ (`PREVIEW`, `OCR_PROCESS`, `USER_DOWNLOAD`) แทนการผูก URL ของ Drive โดยตรง และสลับพฤติกรรมได้ตามค่า `ASSET_ACCESS_MODE` (พร้อมรองรับการ Override รายครั้ง)

| บริบทการรัน | โหมด `ONLINE` | โหมด `DOWNLOAD` |
| :--- | :--- | :--- |
| **GAS / Web App (คลาวด์)** *(ไม่มีฮาร์ดดิสก์ถาวร)* | คืนค่า URL/Preview หรือสตรีมเปิดดูในเบราว์เซอร์โดยไม่เก็บไฟล์ลงเครื่องผู้ใช้ | ดึงเนื้อไฟล์เต็ม (Blob/Base64) มาประมวลผลชั่วคราวในหน่วยความจำ (เช่น ส่งต่อ AI/OCR หรือแคชสั้นๆ ภายใต้ขีดจำกัดขนาดของ `CacheService`) และ/หรือเปิดปุ่มให้ผู้ใช้ดาวน์โหลดลงเครื่อง (เมื่อ `ASSET_DOWNLOAD_ALLOWED = TRUE`) |
| **Dev / Test ในเครื่อง** *(เช่น เทสต์ OCR กับ `Sample_Slips/`)* | เรียก Drive API อ่านรูปออนไลน์ตรงๆ ตาม `file_id` ทุกครั้ง (ไม่ใช้พื้นที่เครื่อง) | ดาวน์โหลดไฟล์มาพักไว้ที่ `local_assets_cache/` (ไม่เข้า Git) เพื่อให้รันเทสต์ซ้ำได้เร็วและลดการเรียก API ซ้ำ |

---

## 6. การออกแบบฐานข้อมูล (`DB_Expense_Tracker_PROD` / `_DEV`)

แยกข้อมูลตั้งค่า (Master Data), ข้อมูลรายการ (Transactions) และหน้าสรุปผล (Dashboard) ออกจากกันเป็น **5 ชีต**

### 6.1 ชีตที่ 1: `Users` (สมาชิกครอบครัว)

| คอลัมน์ | ชนิดข้อมูล | คำอธิบาย / ตัวอย่าง |
| :--- | :--- | :--- |
| `user_id` | String (PK) | รหัสสมาชิก เช่น `U01`, `U02` |
| `line_user_id` | String | ID จาก LINE ใช้ระบุตัวตนและตรวจสอบสิทธิ์ |
| `display_name` | String | ชื่อที่แสดงในระบบ เช่น พ่อ, แม่, ลูก |
| `role` | Enum | `ADMIN` / `MEMBER` |
| `status` | Enum | `ACTIVE` / `INACTIVE` |

### 6.2 ชีตที่ 2: `Accounts` (บัญชีธนาคารและกระเป๋าเงินสด)

| คอลัมน์ | ชนิดข้อมูล | คำอธิบาย / ตัวอย่าง |
| :--- | :--- | :--- |
| `account_id` | String (PK) | เช่น `ACC-BANK-01`, `ACC-CASH-U01` |
| `account_name` | String | เช่น KBank (พ่อ), กระเป๋าเงินสด (พ่อ) |
| `account_type` | Enum | `BANK` / `CASH` |
| `owner_user_id` | String (FK) | อ้างอิง `Users.user_id` |
| `initial_balance` | Number | ยอดเงินตั้งต้น ณ วันเริ่มใช้งาน |
| `status` | Enum | `ACTIVE` / `INACTIVE` |

### 6.3 ชีตที่ 3: `Categories` (หมวดหมู่)

| คอลัมน์ | ชนิดข้อมูล | คำอธิบาย / ตัวอย่าง |
| :--- | :--- | :--- |
| `category_id` | String (PK) | เช่น `CAT-INC-01`, `CAT-EXP-01`, `CAT-TRF-01` |
| `type` | Enum | `INCOME` / `EXPENSE` / `TRANSFER` |
| `category_name` | String | เช่น เงินเดือน, ค่าอาหาร, ค่าน้ำมัน, กดเงินสด |
| `budget_limit` | Number | งบประมาณต่อเดือน (เว้นว่างได้ เผื่อทำแจ้งเตือนในอนาคต) |
| `status` | Enum | `ACTIVE` / `INACTIVE` (ปิดใช้แทนการลบเพื่อรักษาข้อมูลเก่า) |

### 6.4 ชีตที่ 4: `Transactions` (ตารางหลักเก็บทุกความเคลื่อนไหว)

| คอลัมน์ | ชนิดข้อมูล | คำอธิบาย / ตัวอย่าง |
| :--- | :--- | :--- |
| `txn_id` | String (PK) | `TXN-YYYYMMDD-NNN` เช่น `TXN-20261220-001` |
| `timestamp` | DateTime | วันเวลาที่บันทึกลงระบบ |
| `txn_date` | Date | วันที่เกิดรายการจริง (`YYYY-MM-DD`) |
| `user_id` | String (FK) | เจ้าของรายการ (`Users.user_id`) |
| `type` | Enum | `INCOME` / `EXPENSE` / `TRANSFER` |
| `amount` | Number | จำนวนเงิน (เก็บค่าบวกเสมอ แล้วใช้ `type` กำหนดทิศทาง) |
| `from_account_id` | String (FK) | บัญชีต้นทาง (ใช้กับ `EXPENSE` และ `TRANSFER`; เว้นว่างเมื่อเป็น `INCOME`) |
| `to_account_id` | String (FK) | บัญชีปลายทาง (ใช้กับ `INCOME` และ `TRANSFER`; เว้นว่างเมื่อเป็น `EXPENSE`) |
| `category_id` | String (FK) | หมวดหมู่ (เว้นว่างชั่วคราวได้ตอน `PENDING`) |
| `payment_method` | Enum | `TRANSFER_QR`, `ATM_WITHDRAW`, `CASH`, `BANK_INCOME`, `OTHER` |
| `note` | String | รายละเอียดเพิ่มเติม / ชื่อร้าน / รายการซื้อ |
| `slip_ref_id` | String | รหัสอ้างอิงสลิปธนาคาร ใช้ตรวจสลิปซ้ำ |
| `slip_file_id` | String | File ID ใน Google Drive (เว้นว่างเมื่อเป็นเงินสดหรือไม่มีสลิป) |
| `slip_url` | URL | ลิงก์ดูรูปสลิปใน Google Drive |
| `source` | Enum | `LINE_SLIP`, `LINE_BANK_MSG`, `LINE_TEXT`, `WEB_SLIP`, `WEB_MANUAL` |
| `status` | Enum | `PENDING` / `CONFIRMED` / `DELETED` |
| `updated_at` | DateTime | วันเวลาที่แก้ไขสถานะหรือข้อมูลล่าสุด |
| `recorded_by_user_id` | String (FK) | *(เพิ่มตั้งแต่ `v0.1.0`)* ผู้ที่ทำการบันทึกแทน/บันทึกจริง (ค่าเริ่มต้นเท่ากับ `user_id`) |

### 6.5 ชีตที่ 5: `Dashboard`
ใช้สูตร (`SUMIFS`, `QUERY`) กรองเฉพาะ `status = CONFIRMED` เพื่อสรุปรายรับ, รายจ่าย, คงเหลือ แยกตามเดือน/สมาชิก/หมวดหมู่ และยอดเงินสดคงเหลือรายคน โดยไม่เก็บข้อมูลดิบ

---

## 7. ตรรกะหลักและวงจรสถานะ (Core Logic & State Machine)

### 7.1 สูตรคำนวณยอดเงินและการ Track Back เงินสด
ระบบมอง **กระเป๋าเงินสดของแต่ละคน (`ACC-CASH-Uxx`)** เป็นบัญชีใบหนึ่ง และใช้ `TRANSFER` เมื่อกดเงินสดออกจากธนาคาร

**สูตรยอดเงินคงเหลือรายบัญชี** (เฉพาะ `status = CONFIRMED`):

```text
ยอดคงเหลือ = initial_balance
           + รวม(INCOME   ที่เข้า to_account_id)
           + รวม(TRANSFER ที่เข้า to_account_id)
           - รวม(EXPENSE  ที่ออกจาก from_account_id)
           - รวม(TRANSFER ที่ออกจาก from_account_id)
```

**ตัวอย่างการตามรอย:**
- พ่อกดเงินสด **2,000 บาท** → `TRANSFER` (`from`: `ACC-BANK-01` → `to`: `ACC-CASH-U01`, `ATM_WITHDRAW`) — **ไม่นับเป็นรายจ่ายของบ้าน**
- พ่อจ่ายค่าข้าวมันไก่ **65 บาท** → `EXPENSE` (`from`: `ACC-CASH-U01`, `CASH`) — **ไม่อัปโหลดไฟล์เข้า Drive**
- ยอดใน **กระเป๋าเงินสด (พ่อ)** คงเหลือ **1,935 บาท** หากนับเงินสดจริงได้ **1,500 บาท** จะเห็นส่วนต่างที่ยังไม่ได้บันทึก **435 บาท** และกรองดูประวัติเข้า-ออกเฉพาะ `ACC-CASH-U01` ย้อนหลังได้

### 7.2 วงจรสถานะ (Transaction Status Lifecycle)

```mermaid
stateDiagram-v2
    [*] --> PENDING: รับสลิป / ข้อความที่ข้อมูลยังไม่ครบ (Quick Drop / LINE)
    [*] --> CONFIRMED: กรอกครบและยืนยันทันที (Auto-Fill / Manual)
    PENDING --> CONFIRMED: ระบุหมวดหมู่และยืนยัน
    PENDING --> DELETED: ยกเลิก (Soft Delete)
    CONFIRMED --> DELETED: ยกเลิก (Soft Delete)
```

- **`PENDING`:** รับข้อมูลและเก็บสลิปแล้ว แต่ยังขาดรายละเอียด (เช่น หมวดหมู่ หรือ AI อ่านไม่ครบ) — **ยังไม่นำไปรวมในยอดสรุปสุทธิ**
- **`CONFIRMED`:** ข้อมูลครบและยืนยันแล้ว — **นำไปคำนวณยอดคงเหลือและรายงาน Dashboard**
- **`DELETED`:** ยกเลิกแบบ **Soft Delete** (เปลี่ยนสถานะแทนการลบแถว) เพื่อรักษาประวัติและตรวจสอบย้อนหลังได้

### 7.3 การจัดการไฟล์และการกันข้อมูลซ้ำ
- หาก `payment_method = CASH` หรือไม่มีไฟล์แนบ → **ข้ามการอัปโหลดเข้า Google Drive**
- ก่อนเพิ่มแถวใหม่ที่มี `slip_ref_id` → ตรวจซ้ำใน `Transactions` (เฉพาะรายการที่ยังไม่ `DELETED`) หากซ้ำให้แจ้งเตือนผู้ใช้แทนการบันทึกซ้ำ
- ฝั่ง LINE Webhook → เก็บ `webhookEventId` หรือ `message_id` ล่าสุดไว้ลดโอกาสบันทึกซ้ำกรณี LINE ส่งเหตุการณ์ซ้ำ (retry)

---

## 8. ช่องทางใช้งานและ User Flows (Interfaces)

### 8.1 LINE OA ของครอบครัว
1. **ส่งรูปสลิป (`LINE_SLIP`):** ตรวจสิทธิ์ → อัปโหลดเข้า Drive (`YYYY/YYYY-MM/`) → เรียก AI/OCR ผ่าน `AssetService` (`OCR_PROCESS`) → เช็กซ้ำ → สร้างแถว `PENDING` → ตอบกลับข้อความสรุปพร้อมปุ่มเลือกหมวดหมู่/บัญชี เมื่อกดยืนยันจึงเปลี่ยนเป็น `CONFIRMED`
2. **Forward ข้อความแจ้งเตือนธนาคาร (`LINE_BANK_MSG`):** แกะประเภท (เงินเข้า / กด ATM / โอนออก), ยอดเงิน, วันเวลา → จับคู่ `INCOME` / `TRANSFER` / `EXPENSE` → สร้าง `PENDING` และถามหมวดหมู่กลับในแชท
3. **พิมพ์ข้อความสั้นๆ (`LINE_TEXT`):** เช่น `"สด ข้าวเที่ยง 65"` หรือ `"กดเงิน 2000"` → แยกคำและยอดเงิน → กำหนด `CASH` หรือ `ATM_WITHDRAW` → บันทึกและแจ้งสรุป (**ไม่สร้างไฟล์ใน Drive**)

### 8.2 Web App (4 แท็บหลัก)
เน้นใช้งานเร็วบนมือถือ พร้อม **Smart Defaults** (วันที่ = วันนี้, ประเภทเริ่มต้น = `EXPENSE`, แป้นพิมพ์ตัวเลขสำหรับจำนวนเงิน):

#### 8.2.1 แท็บบันทึก (Hybrid Form)
- **Auto-Fill:** อัปโหลด/ถ่ายรูปสลิป → ดึงข้อมูลเติมลงฟอร์ม → ตรวจแก้และเลือกหมวดหมู่ → บันทึก (`CONFIRMED`)
- **Quick Drop:** แนบสลิปแล้วกด "ฝากไว้ก่อน" → เก็บเข้า Drive และติดสถานะ `PENDING` ทันที
- **Manual:** กรอกรายการเงินสด/กดเงินสด โดยข้ามการอัปโหลดสลิป

#### 8.2.2 แท็บรายการรอตรวจสอบ (`PENDING`)
รวมรายการจากทั้ง LINE และ Web App ที่รอระบุหมวดหมู่หรือแก้ไขข้อมูลจาก OCR

#### 8.2.3 แท็บประวัติรายการล่าสุด
กรองตามสมาชิก บัญชี (`ACC-CASH-Uxx`) หรือช่วงวันที่ ดู/ดาวน์โหลดสลิป (ตามค่า `ASSET_DOWNLOAD_ALLOWED`) แก้ไข และ Soft Delete

#### 8.2.4 แท็บสรุปผล (Dashboard)
แสดงรายรับ-รายจ่ายแยกตามสมาชิก/หมวดหมู่ และยอดเงินสดคงเหลือรายคน

---

## 9. ค่าตั้งค่า ความปลอดภัย และข้อกำหนดไม่ใช่เชิงฟังก์ชัน (Config & NFR)

### 9.1 ค่า Configuration (ห้ามฝังความลับในโค้ด)

| Property Key | ตำแหน่งที่เก็บ | คำอธิบาย |
| :--- | :--- | :--- |
| `ENV` | Script Properties | `PROD` หรือ `DEV` (ป้องกันเขียนผิดฐานข้อมูล) |
| `SPREADSHEET_ID` | Script Properties | ID ของ `DB_Expense_Tracker_PROD` / `_DEV` |
| `SLIPS_ROOT_FOLDER_ID` | Script Properties | ID โฟลเดอร์ `Slips/` (หรือ `Slips_Test/`) |
| `REVIEW_FOLDER_ID` | Script Properties | ID โฟลเดอร์ `_Review_Needed/` |
| `BACKUP_FOLDER_ID` | Script Properties | ID โฟลเดอร์ `Backups/` |
| `SAMPLE_SLIPS_FOLDER_ID` | Script Properties / `.env` | ID โฟลเดอร์ `02_DEV/Sample_Slips/` สำหรับทดสอบ OCR |
| `LINE_CHANNEL_ACCESS_TOKEN` | Script Properties | โทเคนสำหรับส่งข้อความและดึงรูปจาก LINE OA |
| `LINE_CHANNEL_SECRET` | Script Properties | คีย์ตรวจสอบ Signature ของ LINE Webhook |
| `OCR_API_KEY` | Script Properties / `.env` | API Key ของบริการ AI/OCR อ่านสลิป |
| `LINE_FAMILY_GROUP_ID` | Script Properties | (ตัวเลือก) ID กลุ่มครอบครัวสำหรับแจ้งสรุป/เตือน `PENDING` |
| `WEB_APP_PIN` | Script Properties | (ตัวเลือก) รหัส PIN ป้องกันบุคคลภายนอกหาก Deploy แบบ Anyone |
| `ASSET_ACCESS_MODE` | Script Properties / `.env` | `ONLINE` หรือ `DOWNLOAD` |
| `ASSET_CACHE_TTL_SEC` | Script Properties / `.env` | ระยะเวลาแคชชั่วคราวเป็นวินาที (เช่น `600`) |
| `ASSET_DOWNLOAD_ALLOWED` | Script Properties | `TRUE` / `FALSE` ควบคุมสิทธิ์ดาวน์โหลดสลิปผ่าน Web App |
| `ASSET_LOCAL_DIR` | `.env` (Local เท่านั้น) | เช่น `./local_assets_cache` (ถูกบล็อกใน `.gitignore`) |

### 9.2 ความเสถียร ความปลอดภัย และการดูแลระยะยาว
- **Concurrency:** ใช้ `LockService` ครอบการสร้าง `txn_id`, เพิ่มแถวใหม่ และอัปเดตสถานะ เพื่อลดโอกาสข้อมูลเขียนทับกันเมื่อหลายคนบันทึกพร้อมกัน
- **Deployment & Versioning:** เมื่อแก้โค้ดที่ผูกกับ URL ของ LINE Webhook หรือ Web App ต้องอัปเดตเวอร์ชันใน Deployment เพื่อใช้โค้ดชุดล่าสุด
- **Backup Strategy:**
  - **Code:** สำรอง 2 ที่ผ่าน GitHub (Public / Open Source — เฉพาะโค้ดและไฟล์แม่แบบที่ไม่มีข้อมูลส่วนตัว) และ Apps Script (Drive)
  - **Database:** ตั้ง Trigger Export เฉพาะข้อมูลฐานข้อมูลเป็นไฟล์ `.xlsx` สัปดาห์ละ 1 ครั้ง หรือเดือนละ 1 ครั้ง เก็บใน `01_PROD/Backups/YYYY/` เพื่อไม่ให้สคริปต์ที่ผูกติดไฟล์และ Trigger ถูกคัดลอกตามไปด้วย
  - **Assets:** ปัจจุบันเก็บใน Google Drive เท่านั้น (หากต้องการสำรอง 2 ที่จริง ควรตั้งรอบ Sync/ดาวน์โหลดโฟลเดอร์ `Slips/` ไปเก็บในฮาร์ดดิสก์ภายนอกหรือคลาวด์ส่วนตัว)
- **Open Source Privacy Hygiene:** ห้าม commit ชื่อจริงสมาชิก, เบอร์โทร, เลขบัญชีธนาคาร, `line_user_id`, `scriptId`, Google Drive/Sheet IDs, Deployment/Webhook URLs หรือข้อมูลสลิปจริงขึ้น GitHub; ใช้เฉพาะข้อมูลสมมติ (Demo Data) ในโค้ด seed และเอกสารสาธารณะ และเปิด GitHub Secret Scanning / Push Protection บน Repo เสมอ
- **Validation & Error Logging:** ตรวจยอดเงินมากกว่า 0 และตรวจสอบความมีอยู่จริงของบัญชีทุกครั้ง พร้อมเก็บ log เวลา AI/OCR อ่านไม่สำเร็จเพื่อไล่ตรวจสอบย้อนหลัง
- **ส่วนต่อขยายอนาคต (Optional):** เพิ่มโมดูล `GmailAlertJob.gs` เพื่อดึงอีเมลแจ้งเตือนรายการกดเงินสดหรือเงินเข้าจากธนาคาร และเชื่อม GitHub Actions เพื่อรัน `clasp push` อัตโนมัติ

---

## ภาคผนวก: ข้อควรระวังทางเทคนิคก่อนเริ่มพัฒนา (Implementation Notes)

> [!IMPORTANT]
> ประเด็นเหล่านี้เป็นข้อจำกัดจริงของ Google Apps Script ที่ควรพิจารณาก่อนเริ่มเขียน `Main.gs` และ `AuthGuard.gs` (ไม่เปลี่ยนแปลงข้อกำหนดหลักด้านบน):
> 1. **การตรวจ `X-Line-Signature` บน GAS:** `doPost(e)` ของ Google Apps Script **ไม่อ่านค่า HTTP Request Headers** ทำให้ไม่สามารถตรวจ HMAC-SHA256 signature ด้วย `LINE_CHANNEL_SECRET` โดยตรงได้หากยิงจาก LINE เข้า GAS ตรงๆ — ทางเลือกตอนพัฒนา ได้แก่ เพิ่ม secret token ใน query string ของ Webhook URL ควบคู่กับการตรวจ `line_user_id` ใน `Users` (หรือวาง reverse proxy / Cloudflare Worker หากต้องการตรวจ `X-Line-Signature` เต็มรูปแบบ)
> 2. **การสลับสภาพแวดล้อม `clasp`:** เมื่อเก็บไฟล์ชี้ Script ID แยกที่ `config/.clasp-dev.json` และ `config/.clasp-prod.json` ให้คัดลอกไปเป็น `.clasp.json` ก่อน `clasp push` หรือระบุพารามิเตอร์ `-P` ตามเวอร์ชัน `clasp` ที่ใช้งาน และยืนยันไม่ commit `.clasp.json` ขึ้น Git หากมีค่าผูกเครื่อง
> 3. **ขนาดแคชใน `CacheService`:** บน GAS ค่า `CacheService` จำกัดขนาดต่อ key (100 KB) ดังนั้นในโหมด `DOWNLOAD` ควรใช้ประมวลผล Base64 ชั่วคราวในหน่วยความจำหรือย่อขนาดภาพก่อนแคช
> 4. **ที่เก็บไฟล์ Blueprint:** เอกสารนี้ถูกบันทึกไว้ใน workspace เพื่อตรวจสอบและพร้อมนำไปวาง/อัปโหลดที่ Google Drive โฟลเดอร์ `Expense_Tracker/00_Docs_and_Designs/Expense_Tracker_Blueprint`
