import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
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
};

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

export function buildDetailedAuditReport(payload: Record<string, unknown>): string {
  const summary = validateSkillInput(payload);
  const lines: string[] = [
    `# Audit Report: [${SKILL_SPEC.id}] ${SKILL_SPEC.title}`,
    `- Ready: ${summary.ready}`,
    `- Readiness: ${summary.readinessPercent}%`,
    `- Missing: ${summary.missingFields.join(", ") || "None"}`,
    "",
    "## Workflow Steps",
  ];
  SKILL_SPEC.workflowSteps.forEach((step, idx) => {
    lines.push(`${idx + 1}. **${step.stepTitle}**`);
    step.actions.forEach((a) => lines.push(`   - ${a}`));
  });
  lines.push("", "## Guardrails");
  SKILL_SPEC.rules.forEach((r) => lines.push(`- ${r}`));
  return lines.join("\n");
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
