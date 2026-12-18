---
name: aut-invoice-receipt-expense-sorter
description: >-
  Use when: Organizing hundreds of downloaded PDF invoices and photographed receipts for monthly bookkeeping or tax prep. Automates extraction of vendor, date, and total amount from PDF/image receipts, standardizes filenames, sorts them into monthly accounting folders, and exports an auditable CSV ledger. Produces: Receipt parser supporting digital PDF text + OCR fallback with `--dry-run` preview. | Kích hoạt khi cần: Tự động trích xuất hóa đơn, đặt tên chuẩn và phân loại thư mục chi phí tháng - Tự động đọc tên nhà cung cấp, ngày tháng và tổng tiền từ hóa đơn PDF/ảnh, chuẩn hóa tên file, phân loại vào thư mục kế toán theo tháng và xuất sổ cái CSV đối soát được..
---

# Automated Receipt Parsing, Naming, and Monthly Expense Folder Sorting (Tự động trích xuất hóa đơn, đặt tên chuẩn và phân loại thư mục chi phí tháng)

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the user's language (English or Vietnamese) or bilingually when requested.
> **Category / Danh mục:** Workflow Automation & Scripting | **Repository:** `vbc-official/aut-invoice-receipt-expense-sorter`
> **VI Summary:** Tự động đọc tên nhà cung cấp, ngày tháng và tổng tiền từ hóa đơn PDF/ảnh, chuẩn hóa tên file, phân loại vào thư mục kế toán theo tháng và xuất sổ cái CSV đối soát được.

## 1. When to Use / Khi nào kích hoạt
- Organizing hundreds of downloaded PDF invoices and photographed receipts for monthly bookkeeping or tax prep.
- Renaming cryptic `scan_0042.pdf` or `invoice.pdf` files into `YYYY-MM-DD_Vendor_Amount_Currency.pdf`.
- Generating a monthly CSV/Excel expense summary alongside the organized receipt folder.
- Routing low-confidence OCR/parsed receipts into a `_needs-review/` folder instead of guessing financial figures.

## 2. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn
- Never guess or fabricate unreadable dates or totals: route ambiguous receipts to `_needs-review/` for human confirmation.
- Keep originals immutable or copy/move deterministically with SHA-256 duplicate detection so the same invoice is never counted twice.
- Standardize filenames to `YYYY-MM-DD_<vendor-slug>_<amount>_<currency>.<ext>` for instant chronological sorting.
- Separate digital PDF text extraction (`pdftotext`/`pypdf`) from scanned-image OCR (`tesseract`) so clean PDFs are parsed with 100% text fidelity.

## 3. Required Inputs / Dữ liệu đầu vào
| Input Field | Requirement & Format |
| :--- | :--- |
| **Inbox & Archive Paths** | Source dropbox/inbox folder of receipts and target accounting root (e.g., `Expenses/YYYY/YYYY-MM/`). |
| **Supported File Types** | Digital PDFs, scanned PDFs, and images (`.jpg`, `.png`, `.heic`). |
| **Locale, Currency & Date Format** | Expected default currency (`USD`, `EUR`, `VND`) and regional date ambiguity rule (`MM/DD/YYYY` vs `DD/MM/YYYY`). |
| **Ledger Output Format** | Monthly CSV/TSV columns (`date`, `vendor`, `amount`, `currency`, `tax`, `source_file`, `sha256`, `confidence`). |

## 4. Step-by-Step Workflow / Quy trình thực hiện
### Step 1: Deduplicate and Extract Text
  - Hash each incoming file with SHA-256; skip or quarantine exact duplicates already recorded in the ledger.
  - Extract embedded text from PDFs first (`pypdf` / `pdftotext`); fall back to OCR (`tesseract`) only when extracted text is empty or below threshold.

### Step 2: Parse Date, Vendor, and Total
  - Apply explicit vendor rules/aliases first (e.g., `AWS`, `Stripe`, `DigitalOcean`), then regex patterns for ISO/local dates and `Total` / `Amount Due` lines.
  - Assign a confidence status (`high` vs `needs-review`) based on whether date, vendor, and total were all unambiguously matched.

### Step 3: Plan Standardized Paths and Collisions
  - Build target path `<archive>/<YYYY>/<YYYY-MM>/<YYYY-MM-DD>_<vendor>_<amount>_<ccy>.<ext>` for high-confidence items.
  - Route low-confidence items to `<archive>/_needs-review/` preserving their original name plus a short hash suffix.

### Step 4: Move Files and Append Ledger
  - Run in `--dry-run` mode first to display proposed renames and parsed totals.
  - On `--apply`, move files atomically and append rows to `expenses-<YYYY-MM>.csv`.

### Step 5: Verify Totals and Review Queue
  - Confirm CSV row count equals moved high-confidence file count and check `_needs-review/` count.
  - Spot-check 5 random receipts against their CSV entries for date and decimal accuracy.

## 5. Rules, Formulas & Guardrails / Quy tắc kiểm soát
- Decimal/locale guard: explicitly handle `1,234.56` vs `1.234,56` based on configured currency/locale before converting to numeric amounts.
- Sub-total trap: prefer lines labeled `Grand Total`, `Amount Due`, or `Total Paid` over `Subtotal` or `Tax`.
- Confidence gate: if any of `(date, vendor, total)` is missing or ambiguous, NEVER invent a value; route to `_needs-review/`.
- Duplicate invoice guard: store `sha256` in the ledger CSV/SQLite so re-dropping the same PDF never double-counts an expense.

## 6. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu
### Common Pitfalls to Avoid
- [!] Confusing `04/05/2026` (April 5 vs May 4) when processing international vendor invoices without a locale rule.
- [!] Matching the first dollar/euro amount on a receipt (often a line item or discount) instead of the final total.
- [!] Counting the same receipt twice when a file is copied into the inbox folder again.

### Verification Checklist
- [ ] Receipt parser supporting digital PDF text + OCR fallback with `--dry-run` preview.
- [ ] SHA-256 duplicate prevention and `_needs-review/` quarantine for low-confidence parses.
- [ ] Monthly `YYYY/YYYY-MM/` folder organizer with collision-safe standardized filenames.
- [ ] Auditable `expenses-YYYY-MM.csv` ledger verified against sample receipts.
