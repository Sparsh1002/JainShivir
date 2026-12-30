# One-time setup for TinyASR (en + hi), TinyLID, and Mithi v1 Edge under VOICE_DIR.
#   $env:VOICE_DIR = "C:\Users\SparshLodha\JainShivirVoice"
#   powershell -ExecutionPolicy Bypass -File voice\setup.ps1
param(
  [string]$VoiceDir = $env:VOICE_DIR
)

$ErrorActionPreference = "Stop"
if (-not $VoiceDir) { throw "Set VOICE_DIR first, for example C:\Users\SparshLodha\JainShivirVoice" }

$env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"
$tiny = Join-Path $VoiceDir "tinyasr"
$mithi = Join-Path $VoiceDir "mithi"
$src = Join-Path $VoiceDir "tinyasr-src"
New-Item -ItemType Directory -Force -Path $tiny, $mithi | Out-Null

$py = @(
  "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe",
  "C:\Program Files\Python312\python.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $py) { throw "Python 3.12 is required for Mithi (misaki). Install with: winget install Python.Python.3.12" }
$venv = Join-Path $VoiceDir "env"
if (-not (Test-Path (Join-Path $venv "Scripts\python.exe"))) {
  & $py -m venv $venv
}
$python = Join-Path $venv "Scripts\python.exe"
& $python -m pip install -U pip huggingface_hub | Out-Null

Write-Host "Downloading TinyASR models (en-ru-uk, hi-mr-ur, tinylid, silero)..."
& $python -c @"
from huggingface_hub import hf_hub_download
from pathlib import Path
import gzip, shutil
folder = Path(r'$tiny')
files = [
  'models/en-ru-uk.tzf.gz',
  'models/hi-mr-ur.tzf.gz',
  'models/tinylid.bin.gz',
  'models/silero_vad.onnx.gz',
]
for name in files:
    path = hf_hub_download('TelegramMessenger/TinyASR', name)
    out = folder / Path(name).name.replace('.gz', '')
    if name.endswith('.gz'):
        with gzip.open(path, 'rb') as src, open(out, 'wb') as dst:
            shutil.copyfileobj(src, dst)
    else:
        shutil.copy2(path, out)
    print(out.name, out.stat().st_size)
"@

$dll = Join-Path $tiny "tinyasr.dll"
$so = Join-Path $tiny "libtinyasr.so"
$dylib = Join-Path $tiny "libtinyasr.dylib"
if (-not ((Test-Path $dll) -or (Test-Path $so) -or (Test-Path $dylib))) {
  Write-Host "Fetching a Windows TinyASR DLL from the RySRT portable release (no MSVC needed)..."
  $zip = Join-Path $VoiceDir "RySRT-windows.zip"
  $extract = Join-Path $VoiceDir "rysrt-extract"
  Invoke-WebRequest -Uri "https://github.com/Ryan-PG/Ry-SRT/releases/download/v1.0.6/RySRT-1.0.6-windows-x64-portable.zip" -OutFile $zip
  if (Test-Path $extract) { Remove-Item $extract -Recurse -Force }
  Expand-Archive $zip -DestinationPath $extract
  $found = Get-ChildItem $extract -Recurse -Filter "tinyasr.dll" | Select-Object -First 1
  if (-not $found) { throw "tinyasr.dll was not inside the RySRT package." }
  Copy-Item $found.FullName $tiny -Force
  Remove-Item $zip, $extract -Recurse -Force -ErrorAction SilentlyContinue
}
if (-not ((Test-Path $dll) -or (Test-Path $so) -or (Test-Path $dylib))) {
  Write-Host "Building TinyASR shared library (needs Rust + C++ build tools)..."
  if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) {
    throw "cargo not found. Install Rust from https://rustup.rs and reopen the terminal."
  }
  if (-not (Test-Path $src)) {
    git clone --depth 1 https://github.com/dkaraush/tinyasr.git $src
  } else {
    git -C $src pull --ff-only
  }
  $toml = Join-Path $src "Cargo.toml"
  $raw = Get-Content $toml -Raw
  if ($raw -notmatch 'crate-type = \["cdylib"') {
    $raw = $raw -replace 'crate-type = \["rlib", "staticlib"\]', 'crate-type = ["cdylib", "rlib", "staticlib"]'
    Set-Content -Path $toml -Value $raw -NoNewline
  }
  Push-Location $src
  try {
    cargo build --release --features c-api
  } finally {
    Pop-Location
  }
  $built = Join-Path $src "target\release\tinyasr.dll"
  if (-not (Test-Path $built)) { $built = Join-Path $src "target\release\libtinyasr.so" }
  if (-not (Test-Path $built)) { $built = Join-Path $src "target\release\libtinyasr.dylib" }
  if (-not (Test-Path $built)) { throw "TinyASR library was not built." }
  Copy-Item $built $tiny -Force
  Copy-Item (Join-Path $src "include\tinyasr.h") $tiny -Force
  Copy-Item (Join-Path $src "include\tinylid.h") $tiny -Force
}
Write-Host "TinyASR library ready in $tiny"

Write-Host "Downloading Mithi v1 Edge..."
& $python -c "from huggingface_hub import snapshot_download; snapshot_download('Oomni/mithi-v1-edge', local_dir=r'$mithi')"
Write-Host "Installing Mithi Python packages into VOICE_DIR\env (Python 3.12)..."
& $python -m pip install "torch==2.6.0" "transformers>=5.0" "safetensors>=0.4" "sentencepiece>=0.2" "numpy>=1.26" "soundfile>=0.12" "misaki[en]>=0.9.4" "espeakng-loader>=0.2.4" "phonemizer-fork>=3.3.2" "spacy>=3.8" "num2words>=0.5" "av>=19" | Out-Null
& $python -m spacy download en_core_web_sm | Out-Null

Write-Host "Picking the clearest woman and man voices..."
$env:VOICE_DIR = $VoiceDir
& $python (Join-Path $PSScriptRoot "pick_voices.py")

Write-Host @"

Done. Models for recording prayers are in VOICE_DIR.
The web app uses on-device TinyASR + Mithi in the browser; these files are for make-voice.mjs only.

To re-record Navkar / verse clips:
  `$env:VOICE_DIR = '$VoiceDir'
  `$env:VOICE_PYTHON = '$python'
  cd frontend; node scripts/make-voice.mjs
"@
