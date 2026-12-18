#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="247"
SKILL_SLUG="aut-invoice-receipt-expense-sorter"
REPO_URL="https://github.com/vbc-official/aut-invoice-receipt-expense-sorter.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

show_help() {
  cat <<EOF
Usage: bash scripts/quickstart.sh [--info | --inputs | --checklist | --template FILE | --validate FILE | --install DIR]
Skill: [${SKILL_ID}] ${SKILL_SLUG}
EOF
}

show_info() {
  printf 'Skill ID: %s\n' "${SKILL_ID}"
  printf 'Slug:     %s\n' "${SKILL_SLUG}"
  printf 'Repo:     %s\n' "${REPO_URL}"
}

show_inputs() {
  printf 'Required inputs for %s:\n' "${SKILL_SLUG}"
  printf '  - %s: %s\n' "Inbox & Archive Paths" "Source dropbox/inbox folder of receipts and target accounting root (e.g., `Expenses/YYYY/YYYY-MM/`)."
  printf '  - %s: %s\n' "Supported File Types" "Digital PDFs, scanned PDFs, and images (`.jpg`, `.png`, `.heic`)."
  printf '  - %s: %s\n' "Locale, Currency & Date Format" "Expected default currency (`USD`, `EUR`, `VND`) and regional date ambiguity rule (`MM/DD/YYYY` vs `DD/MM/YYYY`)."
  printf '  - %s: %s\n' "Ledger Output Format" "Monthly CSV/TSV columns (`date`, `vendor`, `amount`, `currency`, `tax`, `source_file`, `sha256`, `confidence`)."
}

show_checklist() {
  printf 'Verification checklist for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. [ ] Receipt parser supporting digital PDF text + OCR fallback with `--dry-run` preview."
  printf '%s\n' "2. [ ] SHA-256 duplicate prevention and `_needs-review/` quarantine for low-confidence parses."
  printf '%s\n' "3. [ ] Monthly `YYYY/YYYY-MM/` folder organizer with collision-safe standardized filenames."
  printf '%s\n' "4. [ ] Auditable `expenses-YYYY-MM.csv` ledger verified against sample receipts."
}

MODE="${1:---info}"
case "${MODE}" in
  --help|-h) show_help ;;
  --info) show_info ;;
  --inputs) show_inputs ;;
  --checklist) show_checklist ;;
  --template)
    OUT_FILE="${2:-input-template.json}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --template "${OUT_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --template "${OUT_FILE}"; fi
    ;;
  --validate)
    IN_FILE="${2:?Missing input JSON file path}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --validate "${IN_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --validate "${IN_FILE}"; fi
    ;;
  --install)
    TARGET_DIR="${2:-.agents/skills/${SKILL_SLUG}}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    ;;
  *)
    show_help
    exit 1
    ;;
esac
