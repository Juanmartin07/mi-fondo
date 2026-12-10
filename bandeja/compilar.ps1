# Compila "Mi fondo.exe" con el compilador de C# que trae Windows (no hace falta instalar nada).
# Uso: powershell -ExecutionPolicy Bypass -File compilar.ps1
$ErrorActionPreference = 'Stop'
$aqui = $PSScriptRoot
$net = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$salida = Join-Path (Split-Path $aqui) 'mi-fondo\sistema\Mi fondo.exe'
$refs = 'System.dll', 'System.Drawing.dll', 'System.Windows.Forms.dll', 'System.Management.dll', 'WPF\PresentationCore.dll', 'WPF\WindowsBase.dll', 'System.Xaml.dll' |
    ForEach-Object { '/r:' + (Join-Path $net $_) }
& (Join-Path $net 'csc.exe') /nologo /target:winexe /optimize+ /codepage:65001 "/out:$salida" "/win32icon:$(Join-Path (Split-Path $aqui) 'instalador\icono.ico')" "/win32manifest:$(Join-Path $aqui 'app.manifest')" @refs (Join-Path $aqui 'MiFondo.cs')
if ($LASTEXITCODE) { throw 'No compilo' }
Get-Item $salida | Select-Object Name, Length
