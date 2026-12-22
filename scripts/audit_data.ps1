# Reusable Automated Quality Audit for Hán Ngữ Studio
$root = Split-Path -Parent $PSScriptRoot
$utf8 = [System.Text.Encoding]::UTF8

Write-Output "=== Hán Ngữ Studio Automated Data Audit ==="
$vocab = [System.IO.File]::ReadAllText("$root\data\vocab.json", $utf8) | ConvertFrom-Json
$curated = ($vocab | Where-Object { $_.exampleQuality -eq 'curated' }).Count
$tpl = ($vocab | Where-Object { $_.exampleQuality -eq 'template' }).Count
$dupV = ($vocab | Group-Object hanzi | Where-Object { $_.Count -gt 1 }).Count
Write-Output ("VOCAB: total={0} | curated={1} | template={2} | dupHanzi={3}" -f $vocab.Count, $curated, $tpl, $dupV)

$listening = [System.IO.File]::ReadAllText("$root\data\listening.json", $utf8) | ConvertFrom-Json
$dupL = ($listening | Group-Object hanzi | Where-Object { $_.Count -gt 1 }).Count
$mp3L = ($listening | Where-Object { $_.audioPath -and (Test-Path "$root\$($_.audioPath)") }).Count
Write-Output ("LISTENING: total={0} | dupHanzi={1} | localAudio={2}" -f $listening.Count, $dupL, $mp3L)

$topics = [System.IO.File]::ReadAllText("$root\data\topics.json", $utf8) | ConvertFrom-Json
$allP = $topics | ForEach-Object { $_.phrases }
$badP = ($allP | Where-Object { $_.zh -match '帮我帮我|刚才忘了(帮我|借我|告诉我|给我发一下|提醒我)' }).Count
Write-Output ("TOPICS: count={0} | phrases={1} | brokenPatterns={2}" -f $topics.Count, $allP.Count, $badP)

$exams = [System.IO.File]::ReadAllText("$root\data\exams.json", $utf8) | ConvertFrom-Json
$badAns = 0
foreach ($lvl in $exams) {
    foreach ($q in $lvl.questions) {
        $ans = if ($null -ne $q.ans) { $q.ans } else { $q.answerIdx }
        if ($null -eq $ans -or $ans -lt 0 -or $ans -ge $q.options.Count) { $badAns++ }
    }
}
Write-Output ("EXAMS: levels={0} | invalidAnswers={1}" -f $exams.Count, $badAns)

$ec = [System.IO.File]::ReadAllText("$root\data\error_correction.json", $utf8) | ConvertFrom-Json
$gr = [System.IO.File]::ReadAllText("$root\data\grammar.json", $utf8) | ConvertFrom-Json
$syl = [System.IO.File]::ReadAllText("$root\data\syllabus.json", $utf8) | ConvertFrom-Json
Write-Output ("CURRICULUM: errorDrills={0} | grammarCards={1} | syllabusUnits={2}" -f $ec.Count, $gr.Count, $syl.units.Count)

$htmlSize = (Get-Item "$root\index.html").Length
Write-Output ("SHELL: index.html = {0:N0} bytes" -f $htmlSize)
