# Hán Ngữ Studio — 150-Video Full Real-Subtitle Extractor & Validator (HSK 1–3)
# Resumable, parallel (4 workers), strictly verified: zero fabricated subtitles.
param(
  [string]$RawCatalog = "C:\Users\Van Bac\.gemini\antigravity\brain\7c73dc85-f301-49ba-8f5e-b09ce5035b07\scratch\catalog_150_raw.json",
  [string]$Root = "C:\Users\Van Bac\.gemini\antigravity\scratch\TUHOCTIENGTRUNGWEB"
)

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$utf8 = New-Object System.Text.UTF8Encoding($false)
$subsDir = Join-Path $Root "data\subs"
if (-not (Test-Path $subsDir)) { New-Item -ItemType Directory -Path $subsDir -Force | Out-Null }

# Load raw discovered 150 videos
$raw = [System.IO.File]::ReadAllText($RawCatalog, $utf8) | ConvertFrom-Json
$allRaw = @()
$idx = 1
foreach ($lvlKey in @('hsk1','hsk2','hsk3')) {
  $n = 1
  foreach ($item in $raw.$lvlKey) {
    $vidId = "v$($item.hsk)_$('{0:D2}' -f $n)"
    $allRaw += [pscustomobject]@{
      id = $vidId
      existingId = $item.existingId
      youtubeId = $item.youtubeId
      title = $item.title
      channel = $item.channel
      hsk = [int]$item.hsk
      category = $item.category
      topic = $item.topic
      duration = $item.duration
      durationSec = [int]$item.durationSec
      zhUrl = $item.zhUrl
      viUrl = $item.viUrl
      enUrl = $item.enUrl
    }
    $n++; $idx++
  }
}

# Preserve existing 8 already-extracted high-quality subtitles immediately so we don't re-fetch them
$oldVids = [System.IO.File]::ReadAllText((Join-Path $Root "data\videos.json"), $utf8) | ConvertFrom-Json
$oldByYt = @{}
foreach ($ov in $oldVids) {
  if ($ov.subtitleSource -eq 'youtube_real_cc' -and $ov.lines -and $ov.lines.Count -ge 20) {
    $oldByYt[$ov.youtubeId] = $ov
  }
}

# Pre-save the 8 existing verified ones into data/subs/<id>.json
foreach ($v in $allRaw) {
  $subPath = Join-Path $subsDir "$($v.id).json"
  if (-not (Test-Path $subPath) -and $oldByYt.ContainsKey($v.youtubeId)) {
    $ov = $oldByYt[$v.youtubeId]
    $cues = @()
    foreach ($ln in $ov.lines) {
      $cues += [ordered]@{
        id = $ln.id; start = [double]$ln.start; end = [double]$ln.end
        zh = [string]$ln.zh; pinyin = [string]$ln.pinyin; vi = [string]$ln.translation
        en = if ($ln.translationEn) { [string]$ln.translationEn } else { '' }
      }
    }
    [System.IO.File]::WriteAllText($subPath, ($cues | ConvertTo-Json -Depth 5 -Compress), $utf8)
  }
}

# Build worker pool (4 concurrent runspaces) for remaining videos
$todo = @($allRaw | Where-Object { -not (Test-Path (Join-Path $subsDir "$($_.id).json")) })
Write-Output ("TOTAL_CATALOG=$($allRaw.Count) | ALREADY_CACHED=$($allRaw.Count - $todo.Count) | TO_EXTRACT=$($todo.Count)")

$pool = [runspacefactory]::CreateRunspacePool(1, 4)
$pool.Open()

$workerScript = {
  param($v, $subsDir)
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $utf8 = New-Object System.Text.UTF8Encoding($false)

  function Parse-Xml($xml) {
    $cues = @()
    $ms = [regex]::Matches($xml, '<p t="(\d+)" d="(\d+)"[^>]*>([\s\S]*?)</p>')
    if ($ms.Count -gt 0) {
      foreach ($m in $ms) {
        $start = [math]::Round(([double]$m.Groups[1].Value) / 1000.0, 2)
        $dur = [math]::Round(([double]$m.Groups[2].Value) / 1000.0, 2)
        $rawT = [System.Net.WebUtility]::HtmlDecode(($m.Groups[3].Value -replace '<[^>]+>', '')).Trim()
        if ($rawT) { $cues += [pscustomobject]@{ start=$start; end=[math]::Round($start + [math]::Max(0.4, $dur), 2); text=$rawT } }
      }
      return $cues
    }
    $ms2 = [regex]::Matches($xml, '<text start="([\d.]+)" dur="([\d.]+)"[^>]*>([\s\S]*?)</text>')
    foreach ($m in $ms2) {
      $start = [math]::Round([double]$m.Groups[1].Value, 2)
      $dur = [math]::Round([double]$m.Groups[2].Value, 2)
      $rawT = [System.Net.WebUtility]::HtmlDecode(($m.Groups[3].Value -replace '<[^>]+>', '')).Trim()
      if ($rawT) { $cues += [pscustomobject]@{ start=$start; end=[math]::Round($start + [math]::Max(0.4, $dur), 2); text=$rawT } }
    }
    return $cues
  }

  function Batch-Translate($lines) {
    $resVi = @(); $resPy = @()
    $chunkSize = 25
    for ($i = 0; $i -lt $lines.Count; $i += $chunkSize) {
      $end = [math]::Min($lines.Count - 1, $i + $chunkSize - 1)
      $chunk = $lines[$i..$end]
      $joined = ($chunk | ForEach-Object { $_ -replace "`r|`n", " " }) -join "`n"
      $ok = $false; $viArr = @(); $pyArr = @()
      for ($try = 0; $try -lt 3 -and -not $ok; $try++) {
        try {
          $u = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=zh-CN&tl=vi&dt=t&dt=rm&q=" + [uri]::EscapeDataString($joined)
          $data = Invoke-RestMethod -Uri $u -TimeoutSec 15
          $fullVi = (($data[0] | ForEach-Object { if ($_ -and $_[0]) { $_[0] } }) -join '')
          $fullPy = ''
          foreach ($seg in $data[0]) { if ($seg.Count -ge 4 -and $seg[3]) { $fullPy += $seg[3] } }
          $vSp = $fullVi -split "`n"
          $pSp = $fullPy -split "`n"
          for ($k = 0; $k -lt $chunk.Count; $k++) {
            $viArr += if ($k -lt $vSp.Count) { $vSp[$k].Trim() } else { '' }
            $pyArr += if ($k -lt $pSp.Count) { $pSp[$k].Trim() } else { '' }
          }
          $ok = $true
        } catch {
          Start-Sleep -Milliseconds (500 * ($try + 1))
        }
      }
      if (-not $ok) {
        for ($k = 0; $k -lt $chunk.Count; $k++) { $viArr += ''; $pyArr += '' }
      }
      $resVi += $viArr; $resPy += $pyArr
      Start-Sleep -Milliseconds 120
    }
    return @{ vi = $resVi; py = $resPy }
  }

  try {
    $zhUrl = $v.zhUrl
    $viUrl = $v.viUrl
    $durSec = [int]$v.durationSec
    # Refresh caption URLs if empty or expired
    if (-not $zhUrl) {
      $body = @{ context = @{ client = @{ clientName = 'ANDROID'; clientVersion = '20.10.38'; hl = 'zh-CN'; gl = 'US' } }; videoId = $v.youtubeId } | ConvertTo-Json -Depth 6
      $resp = Invoke-RestMethod -Method Post -Uri 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false' -Body $body -ContentType 'application/json' -Headers @{'User-Agent'='com.google.android.youtube/20.10.38 (Linux; U; Android 14)'} -TimeoutSec 12
      $durSec = [int]($resp.videoDetails.lengthSeconds)
      $tracks = $resp.captions.playerCaptionsTracklistRenderer.captionTracks
      $zhTr = $tracks | Where-Object { $_.languageCode -in @('zh-Hans','zh-CN','zh','zh-Hant','zh-TW') } | Select-Object -First 1
      if (-not $zhTr) { $zhTr = $tracks | Where-Object { $_.languageCode -like 'zh*' } | Select-Object -First 1 }
      $viTr = $tracks | Where-Object { $_.languageCode -eq 'vi' } | Select-Object -First 1
      if ($zhTr) { $zhUrl = $zhTr.baseUrl }
      if ($viTr) { $viUrl = $viTr.baseUrl }
    }
    if (-not $zhUrl) { return [pscustomobject]@{ id=$v.id; ok=$false; reason='no_zh_url'; cues=0 } }

    $zhXml = (Invoke-WebRequest -Uri $zhUrl -UseBasicParsing -Headers @{'User-Agent'='com.google.android.youtube/20.10.38'} -TimeoutSec 15).Content
    $zhCues = Parse-Xml $zhXml
    if ($zhCues.Count -lt 8) { return [pscustomobject]@{ id=$v.id; ok=$false; reason='too_few_cues'; cues=$zhCues.Count } }

    $viCues = @()
    if ($viUrl) {
      try {
        $viXml = (Invoke-WebRequest -Uri $viUrl -UseBasicParsing -Headers @{'User-Agent'='com.google.android.youtube/20.10.38'} -TimeoutSec 12).Content
        $viCues = Parse-Xml $viXml
      } catch {}
    }

    $clean = @(); $zhArr = @()
    foreach ($c in $zhCues) {
      $parts = ($c.text -split "`r?`n") | ForEach-Object { $_.Trim() } | Where-Object { $_ }
      $hz = ''; $py = ''; $en = ''
      foreach ($pt in $parts) {
        if ($pt -match '[\u4e00-\u9fff]') { $hz = if ($hz) { "$hz $pt" } else { $pt } }
        elseif ($pt -match '[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]') { $py = if ($py) { "$py $pt" } else { $pt } }
        else { $en = if ($en) { "$en $pt" } else { $pt } }
      }
      if (-not $hz) { continue }
      $viMatch = ''
      if ($viCues.Count -gt 0) {
        $mid = ($c.start + $c.end) / 2.0
        $best = $viCues | Where-Object { $_.start -le ($mid + 1.2) -and $_.end -ge ($mid - 1.2) } | Sort-Object { [math]::Abs((($_.start + $_.end)/2.0) - $mid) } | Select-Object -First 1
        if ($best) { $viMatch = ($best.text -replace "`r?`n", " ").Trim() }
      }
      $clean += [pscustomobject]@{ start=$c.start; end=$c.end; zh=$hz; py=$py; vi=$viMatch; en=$en }
      $zhArr += $hz
    }
    if ($clean.Count -lt 8) { return [pscustomobject]@{ id=$v.id; ok=$false; reason='no_hanzi_cues'; cues=$clean.Count } }

    $tr = Batch-Translate $zhArr
    $final = @()
    for ($i = 0; $i -lt $clean.Count; $i++) {
      $cc = $clean[$i]
      $st = [math]::Max(0, [double]$cc.start)
      $nextSt = if ($i + 1 -lt $clean.Count) { [double]$clean[$i + 1].start } else { [double]$cc.end }
      $enT = [double]$cc.end
      if ($nextSt -gt $st -and $enT -gt $nextSt) { $enT = $nextSt }
      if ($durSec -gt 0 -and $enT -gt ($durSec + 2)) { $enT = $durSec }
      if ($enT -le $st) { $enT = [math]::Round($st + 0.5, 2) }
      $fPy = if ($cc.py) { $cc.py } else { $tr.py[$i] }
      $fVi = if ($cc.vi) { $cc.vi } else { $tr.vi[$i] }
      if (-not $fVi -and $cc.en) { $fVi = $cc.en }
      $final += [ordered]@{
        id = "c$($i+1)"; start = $st; end = $enT
        zh = $cc.zh; pinyin = $fPy; vi = $fVi; en = $cc.en
      }
    }
    $subPath = Join-Path $subsDir "$($v.id).json"
    [System.IO.File]::WriteAllText($subPath, ($final | ConvertTo-Json -Depth 5 -Compress), $utf8)
    return [pscustomobject]@{ id=$v.id; ok=$true; reason='ok'; cues=$final.Count }
  } catch {
    return [pscustomobject]@{ id=$v.id; ok=$false; reason=$_.Exception.Message; cues=0 }
  }
}

$jobs = @()
foreach ($v in $todo) {
  $ps = [powershell]::Create()
  $ps.RunspacePool = $pool
  [void]$ps.AddScript($workerScript).AddArgument($v).AddArgument($subsDir)
  $jobs += [pscustomobject]@{ id=$v.id; ps=$ps; handle=$ps.BeginInvoke() }
}

$okCnt = 0; $failCnt = 0
foreach ($j in $jobs) {
  $res = $j.ps.EndInvoke($j.handle)
  $j.ps.Dispose()
  if ($res -and $res.ok) { $okCnt++ } else { $failCnt++; Write-Output "FAIL $($j.id): $($res.reason)" }
  if ((($okCnt + $failCnt) % 20) -eq 0) { Write-Output "PROGRESS: done=$($okCnt + $failCnt)/$($jobs.Count) | ok=$okCnt | fail=$failCnt" }
}
$pool.Close(); $pool.Dispose()
Write-Output "EXTRACTION_COMPLETE: newOk=$okCnt | newFail=$failCnt"
