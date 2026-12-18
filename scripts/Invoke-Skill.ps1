<#
.SYNOPSIS
PowerShell runner for standalone skill repository aut-invoice-receipt-expense-sorter.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/aut-invoice-receipt-expense-sorter'
)

$ErrorActionPreference = 'Stop'
$SkillId = '247'
$SkillSlug = 'aut-invoice-receipt-expense-sorter'
$RepoUrl = 'https://github.com/vbc-official/aut-invoice-receipt-expense-sorter.git'

$RequiredInputs = @(
    @{ Field = 'Inbox & Archive Paths'; Detail = 'Source dropbox/inbox folder of receipts and target accounting root (e.g., `Expenses/YYYY/YYYY-MM/`).' },
    @{ Field = 'Supported File Types'; Detail = 'Digital PDFs, scanned PDFs, and images (`.jpg`, `.png`, `.heic`).' },
    @{ Field = 'Locale, Currency & Date Format'; Detail = 'Expected default currency (`USD`, `EUR`, `VND`) and regional date ambiguity rule (`MM/DD/YYYY` vs `DD/MM/YYYY`).' },
    @{ Field = 'Ledger Output Format'; Detail = 'Monthly CSV/TSV columns (`date`, `vendor`, `amount`, `currency`, `tax`, `source_file`, `sha256`, `confidence`).' }
)
$Checklist = @(
    'Receipt parser supporting digital PDF text + OCR fallback with `--dry-run` preview.',
    'SHA-256 duplicate prevention and `_needs-review/` quarantine for low-confidence parses.',
    'Monthly `YYYY/YYYY-MM/` folder organizer with collision-safe standardized filenames.',
    'Auditable `expenses-YYYY-MM.csv` ledger verified against sample receipts.'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Automated Receipt Parsing, Naming, and Monthly Expense Folder Sorting'
            Category = 'Workflow Automation & Scripting'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
