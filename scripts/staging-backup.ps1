#requires -Version 7.4
# Invoke from the protected staging tools directory. Never place keys in source control.
param(
 [Parameter(Mandatory)][ValidateSet('Backup','Verify')][string]$Mode,
 [ValidatePattern('^staging-\d{8}-\d{6}$')][string]$Snapshot
)
$ErrorActionPreference='Stop'
Get-ChildItem Env: | Where-Object Name -Match '^(PG|NODE_|DATABASE_URL|DIRECT_URL|DEBUG|SSLKEYLOGFILE)' | ForEach-Object {Remove-Item -LiteralPath ('Env:'+ $_.Name)}
if($Mode -eq 'Verify'){
 if(!$Snapshot){throw 'Supply a snapshot identifier'}
$name=$Snapshot
$backup=Join-Path $env:LOCALAPPDATA "RoutineOS\Recovery\$name.dump.aes"
$keyfile=Join-Path $env:APPDATA "RoutineOS\RecoveryKeys\$name.dpapi"
if((Get-FileHash $backup).Hash -ne [IO.File]::ReadAllText("$backup.sha256")){throw 'checksum mismatch'}
$key=[Convert]::FromBase64String([Net.NetworkCredential]::new('local',(ConvertTo-SecureString ([IO.File]::ReadAllText($keyfile)))).Password)
$blob=[IO.File]::ReadAllBytes($backup)
$plain=[byte[]]::new($blob.Length-28)
$aes=[Security.Cryptography.AesGcm]::new($key,16)
$aes.Decrypt([byte[]]$blob[0..11],[byte[]]$blob[28..($blob.Length-1)],[byte[]]$blob[12..27],$plain)
$aes.Dispose()
[Array]::Clear($key,0,$key.Length)
$info=[Diagnostics.ProcessStartInfo]::new(((Get-Command node.exe).Source))
$info.WorkingDirectory=$PWD.Path
$info.UseShellExecute=$false
$info.RedirectStandardInput=$true
$info.CreateNoWindow=$true
foreach($arg in @((Join-Path $PSScriptRoot '../tests/restore-application.mjs'),'pg17client/pg_restore.exe')){$info.ArgumentList.Add($arg)}
$p=[Diagnostics.Process]::Start($info)
$p.StandardInput.BaseStream.Write($plain,0,$plain.Length)
$p.StandardInput.Close()
$p.WaitForExit()
[Array]::Clear($plain,0,$plain.Length)
exit $p.ExitCode
}
$ErrorActionPreference='Stop'
$ref='fdqazjrwknzwpfjhffwm'
$root=Join-Path $env:LOCALAPPDATA 'RoutineOS\Recovery'
$keydir=Join-Path $env:APPDATA 'RoutineOS\RecoveryKeys'
foreach($dir in $root,$keydir){[void][IO.Directory]::CreateDirectory($dir);if((Get-Item $dir).LinkType){throw 'Unexpected storage link'}}
$stamp=[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss')
$name="staging-$stamp"
$keyfile=Join-Path $keydir "$name.dpapi"
$backup=Join-Path $root "$name.dump.aes"
$ca=(Resolve-Path "../$ref-ca.crt").Path
$tool=(Resolve-Path 'pg17client/pg_dump.exe').Path
$info=[Diagnostics.ProcessStartInfo]::new($tool)
$info.UseShellExecute=$false
$info.CreateNoWindow=$true
$info.RedirectStandardOutput=$true
$info.RedirectStandardError=$true
foreach($n in @($info.Environment.Keys)){if($n -match '^PG|DATABASE_URL|DIRECT_URL|API_KEY|JWT_SECRET'){$null=$info.Environment.Remove($n)}}
$info.Environment['PGSSLMODE']='verify-full'
$info.Environment['PGSSLROOTCERT']=$ca
$info.Environment['PGCONNECT_TIMEOUT']='15'
$info.Environment['PGOPTIONS']='-c default_transaction_read_only=on'
$secret=ConvertTo-SecureString ([IO.File]::ReadAllText((Resolve-Path "$ref.retry.dpapi")))
$info.Environment['PGPASSWORD']=[Net.NetworkCredential]::new('local',$secret).Password
foreach($arg in @('-w','-h',"db.$ref.supabase.co",'-p','5432','-U','postgres','-d','postgres','--role=routineos_owner','-Fc','-n','public','-n','routineos_private','--no-publications','--no-subscriptions','--no-security-labels','--lock-wait-timeout=5s')){$info.ArgumentList.Add($arg)}
$proc=[Diagnostics.Process]::Start($info)
$null=$info.Environment.Remove('PGPASSWORD')
$err=$proc.StandardError.ReadToEndAsync()
$mem=[IO.MemoryStream]::new()
$proc.StandardOutput.BaseStream.CopyTo($mem)
$proc.WaitForExit()
if($proc.ExitCode -or $mem.Length -lt 1000){$m=$err.Result;throw ('pg_dump failed: '+[regex]::Match($m,'(?i)permission denied for [a-z]+|SSL error|certificate verify failed|could not translate|connection refused|timeout|password authentication failed|server version mismatch').Value)}
$plain=$mem.ToArray()
$mem.Dispose()
if([Text.Encoding]::ASCII.GetString($plain,0,5) -ne 'PGDMP'){throw 'bad archive'}
$key=[Security.Cryptography.RandomNumberGenerator]::GetBytes(32)
$nonce=[Security.Cryptography.RandomNumberGenerator]::GetBytes(12)
$tag=[byte[]]::new(16)
$cipher=[byte[]]::new($plain.Length)
$aes=[Security.Cryptography.AesGcm]::new($key,16)
$aes.Encrypt($nonce,$plain,$cipher,$tag)
$aes.Dispose()
$protected=ConvertFrom-SecureString (ConvertTo-SecureString ([Convert]::ToBase64String($key)) -AsPlainText -Force)
function Write-NewBytes($path,[byte[]]$buf){$f=[IO.File]::Open($path,[IO.FileMode]::CreateNew);try{$f.Write($buf,0,$buf.Length)}finally{$f.Dispose()}}
Write-NewBytes $keyfile ([Text.Encoding]::ASCII.GetBytes($protected))
Write-NewBytes $backup ([byte[]]($nonce+$tag+$cipher))
$sum=(Get-FileHash $backup -Algorithm SHA256).Hash
Write-NewBytes "$backup.sha256" ([Text.Encoding]::ASCII.GetBytes($sum))
if((Get-FileHash $backup).Hash -ne [IO.File]::ReadAllText("$backup.sha256")){throw 'checksum failed'}
"$name bytes=$($plain.Length) sha256=$sum"
[Array]::Clear($plain,0,$plain.Length)
[Array]::Clear($key,0,$key.Length)
