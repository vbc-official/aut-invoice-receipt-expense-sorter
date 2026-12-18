#!/usr/bin/env python3
"""Python runner and input validator for aut-invoice-receipt-expense-sorter."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
  "id": "247",
  "slug": "aut-invoice-receipt-expense-sorter",
  "title": "Automated Receipt Parsing, Naming, and Monthly Expense Folder Sorting",
  "description": "Automates extraction of vendor, date, and total amount from PDF/image receipts, standardizes filenames, sorts them into monthly accounting folders, and exports an auditable CSV ledger.",
  "category": "Workflow Automation & Scripting",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Inbox & Archive Paths",
      "detail": "Source dropbox/inbox folder of receipts and target accounting root (e.g., `Expenses/YYYY/YYYY-MM/`)."
    },
    {
      "field": "Supported File Types",
      "detail": "Digital PDFs, scanned PDFs, and images (`.jpg`, `.png`, `.heic`)."
    },
    {
      "field": "Locale, Currency & Date Format",
      "detail": "Expected default currency (`USD`, `EUR`, `VND`) and regional date ambiguity rule (`MM/DD/YYYY` vs `DD/MM/YYYY`)."
    },
    {
      "field": "Ledger Output Format",
      "detail": "Monthly CSV/TSV columns (`date`, `vendor`, `amount`, `currency`, `tax`, `source_file`, `sha256`, `confidence`)."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Deduplicate and Extract Text",
      "actions": [
        "Hash each incoming file with SHA-256; skip or quarantine exact duplicates already recorded in the ledger.",
        "Extract embedded text from PDFs first (`pypdf` / `pdftotext`); fall back to OCR (`tesseract`) only when extracted text is empty or below threshold."
      ]
    },
    {
      "stepTitle": "Parse Date, Vendor, and Total",
      "actions": [
        "Apply explicit vendor rules/aliases first (e.g., `AWS`, `Stripe`, `DigitalOcean`), then regex patterns for ISO/local dates and `Total` / `Amount Due` lines.",
        "Assign a confidence status (`high` vs `needs-review`) based on whether date, vendor, and total were all unambiguously matched."
      ]
    },
    {
      "stepTitle": "Plan Standardized Paths and Collisions",
      "actions": [
        "Build target path `<archive>/<YYYY>/<YYYY-MM>/<YYYY-MM-DD>_<vendor>_<amount>_<ccy>.<ext>` for high-confidence items.",
        "Route low-confidence items to `<archive>/_needs-review/` preserving their original name plus a short hash suffix."
      ]
    },
    {
      "stepTitle": "Move Files and Append Ledger",
      "actions": [
        "Run in `--dry-run` mode first to display proposed renames and parsed totals.",
        "On `--apply`, move files atomically and append rows to `expenses-<YYYY-MM>.csv`."
      ]
    },
    {
      "stepTitle": "Verify Totals and Review Queue",
      "actions": [
        "Confirm CSV row count equals moved high-confidence file count and check `_needs-review/` count.",
        "Spot-check 5 random receipts against their CSV entries for date and decimal accuracy."
      ]
    }
  ],
  "rules": [
    "Decimal/locale guard: explicitly handle `1,234.56` vs `1.234,56` based on configured currency/locale before converting to numeric amounts.",
    "Sub-total trap: prefer lines labeled `Grand Total`, `Amount Due`, or `Total Paid` over `Subtotal` or `Tax`.",
    "Confidence gate: if any of `(date, vendor, total)` is missing or ambiguous, NEVER invent a value; route to `_needs-review/`.",
    "Duplicate invoice guard: store `sha256` in the ledger CSV/SQLite so re-dropping the same PDF never double-counts an expense."
  ],
  "pitfalls": [
    "Confusing `04/05/2026` (April 5 vs May 4) when processing international vendor invoices without a locale rule.",
    "Matching the first dollar/euro amount on a receipt (often a line item or discount) instead of the final total.",
    "Counting the same receipt twice when a file is copied into the inbox folder again."
  ],
  "checklist": [
    "Receipt parser supporting digital PDF text + OCR fallback with `--dry-run` preview.",
    "SHA-256 duplicate prevention and `_needs-review/` quarantine for low-confidence parses.",
    "Monthly `YYYY/YYYY-MM/` folder organizer with collision-safe standardized filenames.",
    "Auditable `expenses-YYYY-MM.csv` ledger verified against sample receipts."
  ]
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
