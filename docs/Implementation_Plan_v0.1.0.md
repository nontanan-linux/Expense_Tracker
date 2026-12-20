# Implementation Plan — Expense_Tracker v0.1.0

| รายการ | รายละเอียด |
| :--- | :--- |
| **เวอร์ชันเป้าหมาย** | `v0.1.0` (Foundation & Core Web App MVP) |
| **อ้างอิงเอกสารหลัก** | [Expense_Tracker_Blueprint.md](./Expense_Tracker_Blueprint.md) (SDS v1.0) |
| **สภาพแวดล้อมเป้าหมาย** | `DEV` (`DB_Expense_Tracker_DEV` + `Expense_Tracker_DEV`) |
| **วันที่จัดทำ** | 2026-12-20 |
| **สถานะ** | รอตรวจทานและยืนยันก่อนเริ่มพัฒนา |

---

## 1. เป้าหมายและขอบเขต v0.1.0 (Goals & Scope)

### 1.1 เป้าหมายหลัก
สร้าง **Vertical Slice ที่ใช้งานและทดสอบได้จริง** บนสภาพแวดล้อม `DEV` เพื่อยืนยันสถาปัตยกรรม Local-first (Git + GitHub + `clasp`), โครงสร้างฐานข้อมูล 5 ชีต, ตรรกะการติดตามเงินสด (Cash Track-back), ชั้นตัวกลาง `AssetService` (`ONLINE` / `DOWNLOAD`) และหน้า Web App 4 แท็บ ก่อนต่อยอด LINE OA และ AI/OCR ในเวอร์ชันถัดไป

### 1.2 In-Scope (รวมใน v0.1.0)
- **Repository & Tooling:** โครงสร้างโฟลเดอร์ตาม Blueprint 2.1, `.gitignore`, `.claspignore` (รวม `docs/`), `config/env.example`, แม่แบบ `.clasp-dev.json` / `.clasp-prod.json`, และ `README.md`
- **Google Drive & Database (`DEV`):** โฟลเดอร์ `Expense_Tracker/`, ชีต 5 แท็บ (`Users`, `Accounts`, `Categories`, `Transactions`, `Dashboard`) พร้อมข้อมูลตัวอย่าง (Seed Data)
- **Backend Core (`src/*.gs`):**
  - `Config.gs` (Script Properties + Enums + `ASSET_ACCESS_MODE`)
  - `SheetRepository.gs` (CRUD บน Google Sheets)
  - `AuthGuard.gs` (ตรวจ `user_id` / `ACTIVE` และรองรับ `WEB_APP_PIN`)
  - `AssetService.gs` (Auto-folder `YYYY/YYYY-MM/`, ตั้งชื่อไฟล์สลิปมาตรฐาน, ข้ามอัปโหลดเมื่อเป็น `CASH`, Interface โหมด `ONLINE` / `DOWNLOAD`)
  - `TransactionService.gs` (`LockService`, `txn_id` format `TXN-YYYYMMDD-NNN`, ตรวจ `slip_ref_id` ซ้ำ, วงจรสถานะ `PENDING` / `CONFIRMED` / `DELETED`, สูตรคำนวณยอดคงเหลือรายบัญชี)
  - `DashboardService.gs` (สรุปรายรับ-รายจ่ายแยกตามสมาชิก/หมวดหมู่ และยอดเงินสดคงเหลือรายคน)
  - `Main.gs` (`doGet()` + Server API สำหรับ `google.script.run` + โครง `doPost()` stub)
- **Frontend MVP (`src/*.html`):** Web App แบบ Responsive เน้นมือถือ ครบ 4 แท็บ (บันทึก Manual & Quick Drop แนบสลิป, รายการ `PENDING`, ประวัติพร้อมตัวกรอง & Soft Delete, Dashboard สรุปผล)
- **Validation & Diagnostics:** ฟังก์ชันตรวจความพร้อมของ Environment/Headers (`healthCheck()` / `initSchema()`) และชุดกรณีทดสอบหลัก (Manual Test Cases)

### 1.3 Out-of-Scope (เลื่อนไปเวอร์ชันถัดไป)
| รายการที่เลื่อน | เวอร์ชันเป้าหมาย | เหตุผล |
| :--- | :--- | :--- |
| LINE OA Webhook จริง, Flex Message, Postback, `LINE_TEXT`, `LINE_BANK_MSG` | `v0.2.0` | ต้องเชื่อม Channel จริง + วางแนวทางตรวจความปลอดภัย Webhook (`doPost` อ่าน header ไม่ได้) |
| เรียก AI/OCR API จริง + Test Runner กับ `02_DEV/Sample_Slips/` | `v0.3.0` | แยกทดสอบความแม่นยำและเลือกผู้ให้บริการ OCR หลังโครงข้อมูลนิ่งแล้ว |
| `BackupJob.gs` (Time-driven Trigger Export `.xlsx`) + แจ้งเตือน `PENDING` ในกลุ่ม LINE | `v0.4.0` | ทำพร้อมขั้นตอนเตรียมขึ้นระบบจริง |
| Cutover ขึ้น `01_PROD/` (`DB_Expense_Tracker_PROD` + `Expense_Tracker_PROD`) | `v0.4.0` | ควรผ่านการใช้งานจริงบน `DEV` อย่างน้อย 1 รอบก่อน |
| GitHub Actions `clasp push` และ `GmailAlertJob.gs` | `v0.5.0+` | เป็นส่วนต่อขยายเสริม (Optional) |

---

## 2. Roadmap ภาพรวม

```mermaid
flowchart LR
    V01["v0.1.0\nFoundation, DB, Core GAS,\nAssetService, Web App MVP"]
    V02["v0.2.0\nLINE OA Webhook,\nLINE_TEXT & LINE_BANK_MSG"]
    V03["v0.3.0\nAI/OCR SlipParser\n& Sample_Slips Testing"]
    V04["v0.4.0\nBackupJob Trigger\n& PROD Cutover"]
    V05["v0.5.0+\nGitHub Actions &\nGmailAlertJob"]

    V01 --> V02 --> V03 --> V04 --> V05
```

---

## 3. แผนการดำเนินงานแบ่งตามเฟส (Phases)

### Phase 0: ตั้งค่า Git / GitHub / Local Skeleton
**เป้าหมาย:** พร้อมพัฒนาแบบ Local-first และป้องกันความลับ/Asset หลุดขึ้น Git หรือไฟล์เอกสารหลุดขึ้น GAS

- **งานที่ต้องทำ:**
  1. `git init` ใน `d:\WinsdowWorspace\Expense_Tracker` และสร้าง branch `main` + `develop`
  2. สร้างไฟล์พื้นฐาน:
     - `.gitignore` (กัน `.env`, `.env.*`, `.clasprc.json`, `.clasp.json`, `config/.clasp-dev.json`, `config/.clasp-prod.json`, `docs/private/`, `local_assets_cache/`, `*.jpg`, `*.png`, `*.pdf`, `*.xlsx`)
     - `.claspignore` (กัน `.git/`, `.github/`, `docs/`, `config/`, `local_assets_cache/`, `README.md`, `LICENSE`, `*.test.*`)
     - `config/env.example` (รายชื่อตัวแปรทั้ง 15 Key จาก Blueprint 9.1 แบบไม่มีค่าจริง)
     - `config/.clasp-dev.example.json` และ `config/.clasp-prod.example.json` (แม่แบบใส่ `<YOUR_DEV_SCRIPT_ID>` / `<YOUR_PROD_SCRIPT_ID>`)
     - `LICENSE` (สัญญาอนุญาต Open Source เช่น MIT — ยืนยันก่อนเผยแพร่)
     - `src/appsscript.json` (Timezone `Asia/Bangkok`, Runtime `V8`, Web App access config — ไม่มี ID/อีเมลส่วนตัว)
     - `README.md` (วิธีติดตั้ง `clasp`, สลับ `DEV`/`PROD`, และขั้นตอนรันครั้งแรกโดยไม่ใส่ URL/ID จริง)
  3. สร้างโฟลเดอร์ `src/`, `config/`, `local_assets_cache/`, `docs/private/`
  4. Commit แรก (`chore: initialize repository structure and v0.1.0 docs`)
- **Definition of Done (DoD):**
  - `git status` ไม่แสดงไฟล์ความลับ, `config/.clasp-*.json` จริง, `docs/private/` หรือ `local_assets_cache/`
  - รัน `clasp` dry-check (หรือเทียบ `.claspignore`) แล้วมั่นใจว่าจะ push เฉพาะไฟล์ใน `src/`

---

### Phase 1: เตรียม Google Drive, Google Sheets (`DEV`) และ `clasp` Binding
**เป้าหมาย:** มีสภาพแวดล้อม `DEV` ครบทั้งโฟลเดอร์ ฐานข้อมูล 5 ชีต และ Script Properties

- **งานที่ต้องทำ:**
  1. สร้างโครงสร้างโฟลเดอร์บน Google Drive ตาม Blueprint 2.2:
     - `Expense_Tracker/00_Docs_and_Designs/` (อัปโหลด `Expense_Tracker_Blueprint.md`)
     - `Expense_Tracker/01_PROD/` (สร้างโครงรอไว้ ยังไม่ใช้งานจริง)
     - `Expense_Tracker/02_DEV/` (`DB_Expense_Tracker_DEV`, `Slips_Test/`, `Sample_Slips/`)
     - `Expense_Tracker/99_Archive/`
  2. เปิด Apps Script แบบ **Container-bound** จาก `DB_Expense_Tracker_DEV`, ตั้งชื่อ `Expense_Tracker_DEV`, คัดลอก `scriptId` ใส่ `config/.clasp-dev.json`
  3. เติม **Script Properties** ชุดขั้นต่ำสำหรับ `DEV` (ดูหัวข้อ 5)
  4. สร้าง/ตรวจ Schema 5 ชีตใน `DB_Expense_Tracker_DEV`:
     - `Users`, `Accounts`, `Categories`, `Transactions` (หัวตารางตรงตาม Blueprint 6.1–6.4)
     - `Dashboard` (สูตร `SUMIFS` / `QUERY` กรอง `status = CONFIRMED`)
  5. ใส่ Seed Data สำหรับทดสอบใน `DEV` (**สำคัญ:** ในโค้ด `seedDevData()` บน Open Source Repo ใช้เฉพาะ **ข้อมูลสมมติกลาง** เช่น `User A`, `User B`, `Demo Bank` และ `line_user_id` ว่าง/สมมติ ห้ามใส่ชื่อจริง, เลขบัญชี หรือ LINE User ID จริงลงโค้ด):
     - Users: `U01` (Demo User 1, `ADMIN`), `U02` (Demo User 2, `MEMBER`)
     - Accounts: `ACC-BANK-01` (Demo Bank U01, `BANK`), `ACC-CASH-U01` (Cash Wallet U01, `CASH`), `ACC-CASH-U02` (Cash Wallet U02, `CASH`)
     - Categories: `CAT-INC-01` เงินเดือน, `CAT-EXP-01` ค่าอาหาร, `CAT-EXP-02` ค่าน้ำมัน, `CAT-TRF-01` กดเงินสด
     - *(ข้อมูลชื่อจริงของครอบครัวให้แก้ไขโดยตรงบน Google Sheet ส่วนตัวเท่านั้น)*
- **DoD:**
  - `clasp push` ขึ้น `Expense_Tracker_DEV` สำเร็จโดยไม่ส่ง `docs/` หรือ `config/`
  - รัน `healthCheck()` ใน GAS Editor แล้วรายงาน `OK` ครบทุกชีตและโฟลเดอร์ ID

---

### Phase 2: พัฒนา Backend Core (`Config`, `SheetRepository`, `AuthGuard`)
**เป้าหมาย:** ชั้นฐานข้อมูลและการตั้งค่าพร้อมให้ Service อื่นเรียกใช้แบบไม่ hardcode ID หรือชื่อคอลัมน์

- **งานที่ต้องทำ:**
  1. `src/Config.gs`:
     - ฟังก์ชัน `getConfig()` อ่าน Script Properties พร้อมตรวจ key บังคับ
     - Enums: `TXN_TYPE`, `TXN_STATUS`, `PAYMENT_METHOD`, `TXN_SOURCE`, `ACCOUNT_TYPE`, `ASSET_MODE`, `ASSET_PURPOSE`
     - `SHEET_NAMES` และ `HEADERS` mapping ตรงตาม Blueprint
  2. `src/SheetRepository.gs`:
     - Generic helper อ่าน/แปลงแถวเป็น Object ตาม header row (ลดปัญหาคอลัมน์เลื่อน)
     - CRUD สำหรับ `Users`, `Accounts`, `Categories`, `Transactions`
     - `appendRow()` และ `updateRowById()` โดยอ้างอิง PK (`txn_id`)
  3. `src/AuthGuard.gs`:
     - ตรวจสอบ `user_id` / `line_user_id` ว่าอยู่ใน `Users` และมี `status === 'ACTIVE'`
     - `verifyWebPin(pin)` เมื่อตั้งค่า `WEB_APP_PIN` ไว้ (ถ้าเว้นว่างถือว่าปิดการใช้ PIN ชั่วคราวใน `DEV`)
- **DoD:**
  - ดึง Master Data (`Users`, `Accounts`, `Categories`) กลับมาเป็น JSON ที่สะอาดได้
  - หากเรียกด้วย `user_id` ที่ `INACTIVE` หรือไม่มีในระบบ จะถูกปฏิเสธด้วย Error Message ที่ชัดเจน

---

### Phase 3: พัฒนา `AssetService.gs` (โหมด `ONLINE` / `DOWNLOAD` + กฎไฟล์สลิป)
**เป้าหมาย:** ตัวกลางจัดการไฟล์สลิปใน Google Drive ที่แยกจากโค้ดธุรกิจและพร้อมสลับโหมดได้

- **งานที่ต้องทำ:**
  1. ฟังก์ชันจัดการโฟลเดอร์อัตโนมัติ:
     - `getOrCreateSlipFolder(txnDate)`: หา/สร้าง `YYYY/YYYY-MM/` ภายใต้ `SLIPS_ROOT_FOLDER_ID`
     - กรณีไม่มี `txnDate` หรืออ่านวันที่ไม่ได้ → ใช้ `REVIEW_FOLDER_ID` (`_Review_Needed/`)
  2. ฟังก์ชันอัปโหลดสลิป:
     - `uploadSlip({ base64Data, mimeType, txnDate, userId, amount, txnId, paymentMethod })`
     - **กฎสำคัญ:** ถ้า `paymentMethod === 'CASH'` หรือไม่มีข้อมูลไฟล์ → คืนค่า `{ skipped: true, fileId: '', url: '' }` โดยไม่สร้างไฟล์ใน Drive
     - ตั้งชื่อไฟล์: `YYYY-MM-DD_UserID_Amount_TxnID.jpg` (หรือนามสกุลตาม `mimeType`) เช่น `2026-12-20_U01_350.00_TXN-20261220-003.jpg`
     - Validate ขนาดไฟล์และชนิดไฟล์ภาพก่อนอัปโหลด
  3. ฟังก์ชันดึง Asset แบบ Abstraction Layer:
     - `getAsset(fileId, purpose, overrideMode)` รองรับ `purpose`: `PREVIEW`, `OCR_PROCESS`, `USER_DOWNLOAD`
     - โหมด `ONLINE`: คืน preview/viewer URL (หรือ data stream ชั่วคราวถ้าไม่แชร์ Drive)
     - โหมด `DOWNLOAD`: ดึง Blob/Base64 มาใช้ในหน่วยความจำ (ตรวจสอบขนาดก่อนเก็บลง `CacheService` เพื่อไม่ให้ชนลิมิต 100 KB/key) และตรวจสอบ `ASSET_DOWNLOAD_ALLOWED` เมื่อ `purpose === 'USER_DOWNLOAD'`
- **DoD:**
  - อัปโหลดสลิปทดสอบแล้วไฟล์ไปอยู่ใน `Slips_Test/2026/2026-12/` ด้วยชื่อถูกต้อง
  - บันทึกรายการ `CASH` แล้วไม่มีไฟล์ถูกสร้างใน `Slips_Test/`
  - สลับ `ASSET_ACCESS_MODE` ระหว่าง `ONLINE` และ `DOWNLOAD` แล้วคืนผลต่างกันตามสเปก Blueprint 5

---

### Phase 4: พัฒนา `TransactionService.gs`, `DashboardService.gs` และ `Main.gs`
**เป้าหมาย:** ตรรกะบัญชี เงินสด กันซ้ำ Concurrency และ API พร้อมเชื่อมต่อหน้า Web App

- **งานที่ต้องทำ:**
  1. `src/TransactionService.gs`:
     - ใช้ `LockService.getScriptLock()` (`waitLock(10000)`) ครอบทุกการทำงานที่สร้าง `txn_id` / เขียน / อัปเดตสถานะ
     - ตัวสร้าง `txn_id`: `TXN-YYYYMMDD-NNN` โดยนับเลขลำดับต่อเนื่องในวันนั้น (ใช้ `txn_date` หรือวันที่บันทึก — ยึดตามสเปกและทดสอบการไม่ซ้ำ)
     - Validation: `amount > 0`, ตรวจความมีอยู่จริงของ `user_id`, `from_account_id` / `to_account_id` ตาม `type`:
       - `INCOME`: ต้องมี `to_account_id`, เว้นว่าง `from_account_id`
       - `EXPENSE`: ต้องมี `from_account_id`, เว้นว่าง `to_account_id`
       - `TRANSFER`: ต้องมีทั้ง `from_account_id` และ `to_account_id` (และต้องไม่เป็นบัญชีเดียวกัน)
     - Duplicate Check: หากมี `slip_ref_id` ให้ตรวจซ้ำในแถวที่ `status !== 'DELETED'` ก่อนบันทึก
     - Operations หลัก:
       - `createTransaction(payload)` (รองรับทั้ง `CONFIRMED` และ Quick Drop `PENDING` + อัปโหลดสลิปผ่าน `AssetService`)
       - `confirmPendingTransaction(txnId, updates)` (`PENDING` → `CONFIRMED`)
       - `updateTransaction(txnId, updates)`
       - `softDeleteTransaction(txnId)` (เปลี่ยนเป็น `DELETED`, อัปเดต `updated_at`)
       - `listTransactions(filters)` (กรองตาม `status`, `user_id`, `account_id`, `dateFrom`, `dateTo`)
  2. `src/DashboardService.gs`:
     - คำนวณยอดคงเหลือทุกบัญชีตามสูตร Blueprint 7.1 (เฉพาะ `status === 'CONFIRMED'`)
     - สรุปรายรับ-รายจ่ายรวม รายเดือน แยกตามสมาชิก และแยกตามหมวดหมู่
     - คืนข้อมูลจำนวนรายการ `PENDING` คงค้าง (ไว้แสดง badge บนแท็บ)
  3. `src/Main.gs`:
     - `doGet(e)`: คืน `HtmlService.createTemplateFromFile('Index')` พร้อมตั้งค่า Meta viewport สำหรับมือถือ
     - ฟังก์ชัน `api*` (wrapper ที่เรียก `AuthGuard` ก่อนส่งต่อ Service) เช่น `apiBootstrap()`, `apiCreateTransaction()`, `apiConfirmPending()`, `apiUpdateTransaction()`, `apiSoftDelete()`, `apiGetTransactions()`, `apiGetDashboard()`, `apiGetSlipAsset()`
     - `doPost(e)`: สร้าง Stub ส่งกลับ HTTP 200 JSON ชั่วคราว พร้อมบันทึก log (รอ Implement จริงใน `v0.2.0`)
  4. สร้าง `src/Setup.gs` (ไฟล์ช่วยติดตั้งเฉพาะผู้ดูแล): `initSchema()`, `seedDevData()`, `healthCheck()`
- **DoD:**
  - ทุกกรณีทดสอบด้านตรรกะเงินสด, กันสลิปซ้ำ, Validation, Soft Delete ผ่าน 100% บน GAS Editor

---

### Phase 5: พัฒนา Web App MVP (`Index.html`, `Styles.html`, `Scripts.html`)
**เป้าหมาย:** หน้าจอใช้งานง่าย เร็ว บนมือถือ ครบ 4 แท็บตาม Blueprint 8.2

- **งานที่ต้องทำ:**
  1. `src/Styles.html`:
     - Mobile-first Responsive Layout, ปุ่มกดใหญ่เหมาะกับนิ้วมือ, แถบ Bottom Nav 4 แท็บ, สีแยกประเภทชัด (`INCOME` / `EXPENSE` / `TRANSFER`) และ Badge สถานะ (`PENDING` / `CONFIRMED`)
  2. `src/Index.html`:
     - หน้าปลดล็อก PIN (แสดงเฉพาะเมื่อเปิดใช้ `WEB_APP_PIN`)
     - **แท็บ 1 — บันทึก (Hybrid Form):**
       - Smart Defaults: วันที่ = วันนี้, ประเภทเริ่มต้น = `EXPENSE`, `inputmode="decimal"` สำหรับยอดเงิน
       - โหมด **Manual** (กรอกเงินสด/กดเงินสด ข้ามการอัปโหลดไฟล์)
       - โหมด **Quick Drop** (แนบรูปสลิป + กด "ฝากไว้ก่อน" → บันทึก `PENDING`)
       - *(ช่องปุ่ม Auto-Fill OCR จะแสดงสถานะ "พร้อมใช้งานใน v0.3.0" หรือซ่อนไว้ก่อนจนกว่าจะต่อ OCR)*
     - **แท็บ 2 — รายการรอตรวจสอบ (`PENDING`):**
       - แสดงรายการค้าง พร้อมฟอร์มสั้นสำหรับระบุหมวดหมู่/บัญชี/ยอดเงิน และปุ่ม "ยืนยัน" หรือ "ยกเลิก"
     - **แท็บ 3 — ประวัติรายการล่าสุด:**
       - ตัวกรอง: สมาชิก, บัญชี (เช่น `ACC-CASH-U01`), ช่วงวันที่, สถานะ
       - การดู/ดาวน์โหลดสลิปผ่าน `AssetService` (แสดงปุ่มดาวน์โหลดเฉพาะเมื่อ `ASSET_DOWNLOAD_ALLOWED === true`)
       - แก้ไขรายการ และ Soft Delete พร้อมกล่องยืนยัน
     - **แท็บ 4 — สรุปผล (Dashboard):**
       - การ์ดรายรับ / รายจ่าย / คงเหลือประจำเดือน
       - การ์ดยอดเงินคงเหลือแยกตามบัญชีธนาคารและ **กระเป๋าเงินสดรายคน (`ACC-CASH-Uxx`)**
       - ตารางสรุปแยกตามสมาชิก และแยกตามหมวดหมู่
  3. `src/Scripts.html`:
     - Wrapper เรียก `google.script.run` แบบ Promise พร้อม Loading state / Toast notification
     - แปลงไฟล์รูปภาพเป็น Base64 ฝั่ง client (พร้อมย่อขนาดรูปภาพด้วย `<canvas>` หากใหญ่เกินกำหนด เพื่อให้อัปโหลดเร็วบนมือถือ)
     - Sync ค่าฟอร์มอัตโนมัติตามประเภท (`INCOME` ซ่อนต้นทาง, `EXPENSE` ซ่อนปลายทาง, `TRANSFER` แสดงทั้งคู่)
     - ป้องกันการกดปุ่มบันทึกซ้ำ (disable ระหว่างส่งคำขอ)
- **DoD:**
  - เปิด Web App บนมือถือและเดสก์ท็อปได้ลื่นไหล ไม่มี Console Error
  - ทำวงจรเต็มผ่านหน้าเว็บได้: กดเงินสด → จ่ายเงินสด → Quick Drop สลิป → ยืนยัน `PENDING` → ดูประวัติ → แก้ไข → Soft Delete → ตรวจ Dashboard

---

### Phase 6: Deploy `DEV`, ทดสอบ End-to-End และปิด Release `v0.1.0`
**เป้าหมาย:** ยืนยันคุณภาพเทียบ Acceptance Criteria และติด Tag `v0.1.0` บน Git

- **งานที่ต้องทำ:**
  1. Deploy Web App บน `Expense_Tracker_DEV` (จด Deployment URL แยกชัดเจน)
  2. รันชุดทดสอบทั้งหมดในหัวข้อ 6 (Test Matrix)
  3. แก้บั๊กและปรับ UX จากการลองใช้งานจริงบนมือถือ
  4. อัปเดต `README.md` และ `docs/` ให้ตรงกับของจริง (ไม่ใส่ URL/ID/ชื่อจริง)
  5. **Open Source Privacy Audit (ก่อน push ขึ้น GitHub Public):**
     - ตรวจ `git status` และ `git diff` หา API Key, Token, `scriptId`, Sheet/Folder ID, Deployment URL, ชื่อจริง, เลขบัญชี, LINE User ID และไฟล์รูปสลิป
     - เปิด GitHub **Secret Scanning & Push Protection** บน Repo สาธารณะ
  6. Commit & Merge เข้า `main` และสร้าง Git Tag `v0.1.0`
- **DoD:**
  - ผ่าน Test Cases ครบทุกข้อ (P0 ผ่าน 100%)
  - ผ่าน Privacy Audit ไม่มีข้อมูลส่วนตัวหลุดในประวัติ Git
  - Push Git Tag `v0.1.0` ขึ้น GitHub Public Repo (หากตั้ง remote แล้ว)

---

## 4. โครงสร้างไฟล์ที่จะเกิดขึ้นใน v0.1.0

```text
Expense_Tracker/
├── .claspignore                      # กัน docs/, config/, README.md, LICENSE, local_assets_cache/
├── .gitignore                        # กัน .env, .clasp*.json จริง, docs/private/, local_assets_cache/, assets
├── LICENSE                           # สัญญาอนุญาต Open Source (เช่น MIT)
├── README.md                         # คู่มือ Setup & Workflow (ไม่มี ID/URL จริง)
├── docs/
│   ├── Expense_Tracker_Blueprint.md  # SDS v1.0 (สาธารณะ)
│   ├── Implementation_Plan_v0.1.0.md # เอกสารนี้ (สาธารณะ)
│   └── private/                      # โน้ตส่วนตัวในเครื่อง (ignored ใน Git)
├── config/
│   ├── .clasp-dev.example.json       # แม่แบบ Script ID DEV (commit ได้)
│   ├── .clasp-prod.example.json      # แม่แบบ Script ID PROD (commit ได้)
│   └── env.example                   # แม่แบบตัวแปรทั้ง 15 Keys
├── local_assets_cache/               # สร้างรอไว้ (ignored ใน Git)
└── src/
    ├── appsscript.json
    ├── Config.gs
    ├── Setup.gs                      # initSchema, seedDevData, healthCheck
    ├── SheetRepository.gs
    ├── AuthGuard.gs
    ├── AssetService.gs
    ├── TransactionService.gs
    ├── DashboardService.gs
    ├── Main.gs
    ├── Index.html
    ├── Styles.html
    └── Scripts.html
```

---

## 5. Script Properties ที่ต้องตั้งค่าใน `DEV` สำหรับ v0.1.0

| Property Key | จำเป็นใน v0.1.0? | ตัวอย่างค่าใน `DEV` |
| :--- | :---: | :--- |
| `ENV` | ✅ จำเป็น | `DEV` |
| `SPREADSHEET_ID` | ✅ จำเป็น | ID ของ `DB_Expense_Tracker_DEV` |
| `SLIPS_ROOT_FOLDER_ID` | ✅ จำเป็น | ID โฟลเดอร์ `02_DEV/Slips_Test/` |
| `REVIEW_FOLDER_ID` | ✅ จำเป็น | ID โฟลเดอร์ `_Review_Needed/` (สร้างย่อยใน `Slips_Test/`) |
| `ASSET_ACCESS_MODE` | ✅ จำเป็น | `ONLINE` (สลับทดสอบ `DOWNLOAD` ได้) |
| `ASSET_CACHE_TTL_SEC` | แนะนำ | `600` |
| `ASSET_DOWNLOAD_ALLOWED` | ✅ จำเป็น | `TRUE` หรือ `FALSE` |
| `WEB_APP_PIN` | ตัวเลือก | ตั้ง PIN 4–6 หลักหาก Deploy แบบ Anyone |
| `BACKUP_FOLDER_ID` | เลื่อน `v0.4.0` | เว้นว่างได้ |
| `SAMPLE_SLIPS_FOLDER_ID` | เลื่อน `v0.3.0` | เว้นว่างได้ |
| `LINE_CHANNEL_ACCESS_TOKEN` | เลื่อน `v0.2.0` | เว้นว่างได้ |
| `LINE_CHANNEL_SECRET` | เลื่อน `v0.2.0` | เว้นว่างได้ |
| `LINE_FAMILY_GROUP_ID` | เลื่อน `v0.2.0` | เว้นว่างได้ |
| `OCR_API_KEY` | เลื่อน `v0.3.0` | เว้นว่างได้ |

---

## 6. แผนการทดสอบและ Acceptance Criteria (Test Matrix)

| ID | กรณีทดสอบ | ผลลัพธ์ที่คาดหวัง | ระดับ |
| :--- | :--- | :--- | :---: |
| TC-01 | **Cash Track-back (จาก Blueprint 7.1):** ตั้งต้น `ACC-CASH-U01 = 0`, พ่อกดเงินสด `2,000` (`TRANSFER`: `ACC-BANK-01` → `ACC-CASH-U01`, `ATM_WITHDRAW`) แล้วจ่ายข้าวมันไก่ `65` (`EXPENSE`, `ACC-CASH-U01`, `CASH`) | รายจ่ายของบ้านเพิ่มแค่ `65` (ไม่นับ `2,000`), ยอดคงเหลือ `ACC-CASH-U01 = 1,935`, เทียบเงินจริง `1,500` เห็นส่วนต่าง `435` | P0 |
| TC-02 | **ข้ามการเก็บไฟล์เงินสด:** บันทึก `EXPENSE` โดย `payment_method = CASH` แม้แนบไฟล์หรือไม่แนบ | ไม่สร้างไฟล์ใน `Slips_Test/`, `slip_file_id` และ `slip_url` ว่าง | P0 |
| TC-03 | **Quick Drop สลิป:** แนบสลิป (`TRANSFER_QR`) กด "ฝากไว้ก่อน" | ไฟล์ถูกเก็บที่ `Slips_Test/YYYY/YYYY-MM/YYYY-MM-DD_Uxx_Amount_TXN-...jpg`, แถวเป็น `PENDING`, Dashboard **ยังไม่รวมยอด** | P0 |
| TC-04 | **ยืนยัน `PENDING`:** เปิดแท็บรอตรวจสอบ เลือกหมวดหมู่ กดยืนยัน | สถานะเปลี่ยนเป็น `CONFIRMED`, `updated_at` อัปเดต, Dashboard **รวมยอดทันที** | P0 |
| TC-05 | **กันสลิปซ้ำ (`slip_ref_id`):** บันทึกรายการใหม่ด้วย `slip_ref_id` เดิมที่ยังเป็น `CONFIRMED`/`PENDING` | ระบบปฏิเสธและแจ้งเตือนซ้ำ; แต่หากรายการเดิมเป็น `DELETED` ต้องบันทึกใหม่ได้ | P0 |
| TC-06 | **Soft Delete:** ลบรายการ `CONFIRMED` | แถวไม่หาย แต่ `status = DELETED` และยอดคงเหลือใน Dashboard คำนวณคืนถูกต้อง | P0 |
| TC-07 | **Validation:** กรอก `amount <= 0`, `TRANSFER` ที่ต้นทาง=ปลายทาง, หรือ `user_id` ที่ `INACTIVE` | ระบบปฏิเสธด้วยข้อความชัดเจน ไม่เขียนลงชีต | P0 |
| TC-08 | **สลับโหมด `AssetService`:** ทดสอบ `ASSET_ACCESS_MODE = ONLINE` และ `DOWNLOAD`, ทดสอบ `ASSET_DOWNLOAD_ALLOWED = FALSE` | คืนข้อมูลตามตาราง Blueprint 5 และปิดปุ่มดาวน์โหลดเมื่อ `FALSE` | P1 |
| TC-09 | **ความถูกต้องของ `Dashboard` Sheet vs `DashboardService`:** เทียบตัวเลขในชีต `Dashboard` กับหน้าเว็บ | ตัวเลขตรงกันทุกบัญชีและทุกหมวดหมู่ | P1 |
| TC-10 | **Concurrency (พื้นฐาน):** ส่งบันทึกพร้อมกัน 2 แท็บใกล้กัน | `LockService` ทำงาน `txn_id` ไม่ชนกัน และไม่มีแถวเขียนทับ | P1 |

---

## 7. ความเสี่ยงและแนวทางลดความเสี่ยง (Risks & Mitigations)

| ความเสี่ยง | ผลกระทบ | แนวทางป้องกัน |
| :--- | :---: | :--- |
| อัปโหลดรูปจากมือถือขนาดใหญ่เกินทำให้ GAS ช้า/ล้มเหลว | สูง | ย่อขนาดภาพฝั่ง client ด้วย `<canvas>` (เช่น max width `1280px`, JPEG quality `0.8`) ก่อนแปลง Base64 |
| `CacheService` จำกัด 100 KB/key ในโหมด `DOWNLOAD` | กลาง | ไม่แคชรูปต้นฉบับเต็มลง `CacheService`; ประมวลผล Blob/Base64 ในหน่วยความจำหรือแคชเฉพาะ metadata/thumbnail เล็ก |
| `clasp push` เผลอขึ้น `PROD` | สูง | ใน v0.1.0 ตั้งค่าจริงเฉพาะ `.clasp-dev.json` และให้ `Config.gs` เช็ก `ENV` แสดง banner `DEV` บนหน้า Web App |
| Google Apps Script `doPost()` อ่าน header `X-Line-Signature` ไม่ได้ | กลาง (กระทบ `v0.2.0`) | วางแผนล่วงหน้าใน `v0.2.0` ว่าจะใช้ query secret token + allowlist `line_user_id` หรือ reverse proxy |
| เผลอ commit ข้อมูลส่วนตัว, `scriptId`, ID หรือ URL ขึ้น GitHub Public | สูงมาก | แยกไฟล์ `*.example.json`, บล็อก `config/.clasp-*.json` และ `docs/private/` ใน `.gitignore`, ใช้เฉพาะ Demo Data ใน `seedDevData()`, และตรวจ Privacy Audit ก่อน push ทุกครั้ง (ถ้าหลุดต้อง rotate key + ล้างประวัติ Git) |
| แก้ไขโค้ดแล้ว URL Web App ยังรันเวอร์ชันเก่า | กลาง | ระบุขั้นตอนสร้าง/อัปเดต Deployment Version ใน `README.md` และใช้ `/dev` URL เฉพาะตอนทดสอบ |

---

## 8. การตัดสินใจที่รอผู้ใช้ยืนยันก่อนเริ่มเขียนโค้ด (Open Decisions)

1. **เพิ่มคอลัมน์ `recorded_by_user_id` ใน `Transactions` ตั้งแต่ v0.1.0 เลยหรือไม่?**
   - *แนะนำ:* เพิ่มเลยตอนนี้ (เว้นว่างหรือใส่ค่าเท่ากับ `user_id` เป็นค่าเริ่มต้น) เพื่อไม่ต้อง migrate หัวตารางทีหลังหากครอบครัวมีการบันทึกแทนกัน
2. **การเข้าถึง Web App ใน `v0.1.0` (`DEV`):**
   - ตัวเลือก A: Deploy แบบ `Only myself` (ทดสอบคนเดียว เร็วและปลอดภัยสุด)
   - ตัวเลือก B: Deploy แบบ `Anyone` + เปิด `WEB_APP_PIN` (ให้สมาชิกในครอบครัวช่วยลองใช้งานได้ทันที)
   - *แนะนำ:* เริ่มด้วย B ในช่วง Phase 6 หรือ A ในช่วงพัฒนา Phase 2–5
3. **การสร้าง `Dashboard` ใน Google Sheets vs Web App:**
   - ใน `v0.1.0` จะใส่สูตรจริงลงชีต `Dashboard` **และ** คำนวณฝั่ง `DashboardService.gs` เพื่อใช้ทดสอบไขว้กัน (TC-09) — ยืนยันแนวทางนี้หรือไม่?
4. **ผู้ให้บริการ AI/OCR สำหรับ `v0.3.0`:**
   - ยังไม่ต้องเลือกตอนนี้ แต่ถ้ามีตัวเลือกในใจ (เช่น Gemini API, Google Cloud Vision, EasySlip/SlipOK) แจ้งไว้ได้เพื่อออกแบบ signature ของ `SlipParser.gs` ให้รองรับตั้งแต่เนิ่นๆ
5. **การผูก GitHub Remote & `clasp login`:**
   - พร้อมให้เริ่ม **Phase 0 (สร้างไฟล์โครงสร้าง repo + `.gitignore` + `.claspignore` + `config/` + `src/` skeleton)** ในเครื่องเลยหรือไม่ครับ?
