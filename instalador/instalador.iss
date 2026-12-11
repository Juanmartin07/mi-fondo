; Instalador de "Mi fondo". Se compila con Inno Setup 7 (lo hace publicar.ps1).
; Los programas van en %LOCALAPPDATA%\Programs\Mi fondo y se reemplazan al actualizar.
; Lo de cada persona (fotos, fondos, posiciones, ajustes) va en su carpeta "datos", que nunca se toca.
#define Origen "..\mi-fondo"
#define Version Trim(FileRead(FileOpen(AddBackslash(SourcePath) + "..\mi-fondo\version.txt")))
#define LivelyUrl "https://github.com/rocksdanister/lively/releases/download/v2.2.1.0/lively_setup_x86_full_v2210.exe"
#define LivelySha "98f4e96bb8e2c416384eeaf48016eadaea9dce8263b8d212052775ebcf2d7e34"
#define MuelleUrl "https://github.com/crafter-station/Muelle/releases/download/v0.1.32/Muelle-Setup.exe"
#define MuelleSha "37ab719afe7fba1231a2fd9ced3f58fbb5e5dca230b020b9c523dde7e871afea"

[Setup]
AppId={{6D0B3C52-7C0E-4B0B-9E55-2F1E7A4C9A31}
AppName=Mi fondo
AppVersion={#Version}
AppVerName=Mi fondo {#Version}
AppPublisher=Mi fondo
UninstallDisplayName=Mi fondo
DefaultDirName={localappdata}\Programs\Mi fondo
UsePreviousAppDir=no
DisableDirPage=yes
SetupLogging=yes
DisableProgramGroupPage=yes
DisableWelcomePage=no
DefaultGroupName=Mi fondo
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.19041
OutputDir=..
OutputBaseFilename=Instalar-Mi-fondo
SetupIconFile=icono.ico
UninstallDisplayIcon={app}\sistema\icono.ico
WizardStyle=modern
Compression=lzma2/max
SolidCompression=yes
; Las fechas de las fotos no pueden cambiar con la zona horaria: dicen si el recorte esta al dia.
TimeStampsInUTC=yes
CloseApplications=no

[Languages]
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"

[Messages]
WizardSelectTasks=Opciones
SelectTasksDesc=¿Qué quieres que haga?
SelectTasksLabel2=Marca lo que quieras y pulsa Siguiente.
WelcomeLabel2=Este asistente instala un fondo de pantalla interactivo: reloj con profundidad, clima, música, calendario, fotos, tus apps y un centro de control.%n%nUsa el programa gratuito Lively Wallpaper. Si no lo tienes, se descarga solo de su página oficial (208 MB), así que necesitas internet.%n%nSi ya tenías Mi fondo, se conservan tus fotos, fondos, posiciones, ajustes y ciudad. Si era la versión 1 (la de la carpeta mi-fondo), se pasa todo solo y al final la carpeta vieja se manda a la Papelera de reciclaje.%n%nDurante la instalación el fondo de tu escritorio va a parpadear: es normal.

[Tasks]
Name: "ocultariconos"; Description: "Ocultar los íconos del escritorio (no se borra nada; vuelven al desinstalar)"; GroupDescription: "Escritorio:"
Name: "muelle"; Description: "Instalar Muelle, una barra de apps estilo Mac (gratis, 6 MB). Cambia la barra de tareas y consulta internet para el clima y sus actualizaciones; se ajusta en su configuración"; GroupDescription: "Extras opcionales:"; Flags: unchecked; Check: FaltaMuelle
Name: "recortador"; Description: "Preparar el recortador, para que los fondos que añadas también tengan efecto de profundidad (descarga unos 500 MB sin abrir ventanas; se ve en Ajustes > Profundidad)"; GroupDescription: "Extras opcionales:"; Flags: unchecked; Check: HayPython

[Files]
Source: "{#Origen}\*"; DestDir: "{app}"; Excludes: "datos,*.onnx,entorno,listo.txt,__pycache__,instalacion.json,recortador-estado.json"; Flags: ignoreversion recursesubdirs
Source: "icono.ico"; DestDir: "{app}\sistema"; Flags: ignoreversion
Source: "..\LEEME.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Origen}\sistema\configurar.ps1"; Flags: dontcopy

[InstallDelete]
; Lo de la version 1.x: accesos que abrian el ayudante viejo y la carpeta del menu Inicio
Type: files; Name: "{userstartup}\Mi fondo - ayudante.lnk"
Type: filesandordirs; Name: "{group}"
Type: files; Name: "{app}\ayudante-musica.ps1"
Type: files; Name: "{app}\*.cmd"

[Icons]
Name: "{autoprograms}\Mi fondo"; Filename: "{app}\sistema\Mi fondo.exe"; Comment: "Abre los ajustes de Mi fondo"
Name: "{userstartup}\Mi fondo"; Filename: "{app}\sistema\Mi fondo.exe"

[Run]
Filename: "{app}\LEEME.txt"; Description: "Abrir la guía (LEEME.txt)"; Flags: postinstall shellexec skipifsilent unchecked

[Code]
var
  PaginaCiudad: TWizardPage;
  CampoCiudad: TNewEdit;
  ListaCiudades: TNewListBox;
  AvisoCiudad: TNewStaticText;
  Ciudades: TArrayOfString;
  Buscado, CiudadElegida: String;
  PaginaDescarga: TDownloadWizardPage;
  Fallos: Integer;
  MuelleFallo, Actualizando: Boolean;

function PowerShell: String;
begin
  Result := ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe');
end;

function TieneLively(Raiz: Integer): Boolean;
var Ruta: String;
begin
  Result := RegQueryStringValue(Raiz, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{E3E43E1B-DEC8-44BF-84A6-243DBA3F2CB1}}_is1', 'InstallLocation', Ruta)
    and FileExists(AddBackslash(Ruta) + 'Lively.exe');
end;

function FaltaLively: Boolean;
begin
  Result := not (TieneLively(HKCU) or TieneLively(HKLM32) or TieneLively(HKLM64)
    or FileExists(ExpandConstant('{localappdata}\Programs\Lively Wallpaper\Lively.exe')));
end;

function FaltaMuelle: Boolean;
begin
  Result := not RegKeyExists(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\Muelle')
    and not FileExists(ExpandConstant('{localappdata}\Programs\Muelle\muelle.exe'));
end;

function HayPython: Boolean;
var V: Integer; R: String;
begin
  Result := False;
  for V := 10 to 14 do
  begin
    R := 'Software\Python\PythonCore\3.' + IntToStr(V) + '\InstallPath';
    if RegKeyExists(HKCU, R) or RegKeyExists(HKLM64, R) then Result := True;
  end;
end;

{ Si ya hay una ciudad guardada (de esta version o de la anterior), no se vuelve a preguntar }
function TieneCiudad(Archivo, Nula, Hay: String): Boolean;
var T: AnsiString; S: String;
begin
  Result := False;
  if not LoadStringFromFile(Archivo, T) then Exit;
  S := String(T);
  Result := (Pos(Hay, S) > 0) and (Pos(Nula, S) = 0);
end;

function CiudadYaGuardada: Boolean;
begin
  Result := TieneCiudad(ExpandConstant('{localappdata}\Programs\Mi fondo\datos\guardado.json'), '"latitud":  null', '"latitud":')
    or TieneCiudad(ExpandConstant('{userdocs}\mi-fondo\config.js'), 'latitud: null', 'latitud:')
    or TieneCiudad(ExpandConstant('{%USERPROFILE}\Mi fondo\config.js'), 'latitud: null', 'latitud:');
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  Result := (PageID = PaginaCiudad.ID) and CiudadYaGuardada;
end;

{ Antes de copiar: se cierra Mi fondo (el icono tiene abierto Mi fondo.exe) }
function PrepareToInstall(var NeedsRestart: Boolean): String;
var Codigo: Integer;
begin
  Result := '';
  ExtractTemporaryFile('configurar.ps1');
  Exec(PowerShell, '-NoProfile -ExecutionPolicy Bypass -File "' + ExpandConstant('{tmp}\configurar.ps1') + '" -Accion parar', '', SW_HIDE, ewWaitUntilTerminated, Codigo);
end;

function Parte(S: String; N: Integer): String;
var I, P: Integer;
begin
  for I := 1 to N do begin P := Pos('|', S); if P = 0 then S := '' else Delete(S, 1, P); end;
  P := Pos('|', S);
  if P > 0 then S := Copy(S, 1, P - 1);
  Result := S;
end;

procedure BuscarCiudad(Sender: TObject);
var Codigo, I: Integer; Pregunta, Respuesta: String;
begin
  Buscado := Trim(CampoCiudad.Text);
  ListaCiudades.Items.Clear;
  SetArrayLength(Ciudades, 0);
  if Buscado = '' then Exit;
  AvisoCiudad.Caption := 'Buscando...';
  AvisoCiudad.Update;
  ExtractTemporaryFile('configurar.ps1');
  Pregunta := ExpandConstant('{tmp}\ciudad.txt');
  Respuesta := ExpandConstant('{tmp}\ciudades.txt');
  SaveStringsToUTF8File(Pregunta, [Buscado], False);
  if not Exec(PowerShell, '-NoProfile -ExecutionPolicy Bypass -File "' + ExpandConstant('{tmp}\configurar.ps1') + '" -Accion ciudad -Entrada "' + Pregunta + '" -Salida "' + Respuesta + '"', '', SW_HIDE, ewWaitUntilTerminated, Codigo) then Codigo := 2;
  if Codigo <> 0 then
    AvisoCiudad.Caption := 'No pude buscar: revisa tu conexión a internet y pulsa Buscar otra vez.'
  else begin
    LoadStringsFromFile(Respuesta, Ciudades);
    for I := 0 to GetArrayLength(Ciudades) - 1 do ListaCiudades.Items.Add(Parte(Ciudades[I], 3));
    if ListaCiudades.Items.Count = 0 then AvisoCiudad.Caption := 'No encontré esa ciudad. Revisa cómo está escrita o prueba con una más grande.'
    else begin ListaCiudades.ItemIndex := 0; AvisoCiudad.Caption := 'Elige la tuya en la lista y pulsa Siguiente.'; end;
  end;
end;

procedure InitializeWizard;
var Boton: TNewButton; Texto: TNewStaticText;
begin
  PaginaCiudad := CreateCustomPage(wpWelcome, 'Tu ciudad', '¿De qué ciudad quieres ver el clima?');
  Texto := TNewStaticText.Create(PaginaCiudad);
  Texto.Parent := PaginaCiudad.Surface;
  Texto.Caption := 'Escribe tu ciudad y pulsa Buscar:';
  CampoCiudad := TNewEdit.Create(PaginaCiudad);
  CampoCiudad.Parent := PaginaCiudad.Surface;
  CampoCiudad.Top := ScaleY(22);
  CampoCiudad.Width := PaginaCiudad.SurfaceWidth - ScaleX(100);
  Boton := TNewButton.Create(PaginaCiudad);
  Boton.Parent := PaginaCiudad.Surface;
  Boton.Caption := 'Buscar';
  Boton.SetBounds(PaginaCiudad.SurfaceWidth - ScaleX(90), ScaleY(21), ScaleX(90), CampoCiudad.Height + ScaleY(2));
  Boton.OnClick := @BuscarCiudad;
  ListaCiudades := TNewListBox.Create(PaginaCiudad);
  ListaCiudades.Parent := PaginaCiudad.Surface;
  ListaCiudades.SetBounds(0, ScaleY(56), PaginaCiudad.SurfaceWidth, ScaleY(120));
  AvisoCiudad := TNewStaticText.Create(PaginaCiudad);
  AvisoCiudad.Parent := PaginaCiudad.Surface;
  AvisoCiudad.Top := ScaleY(184);
  AvisoCiudad.Width := PaginaCiudad.SurfaceWidth;
  AvisoCiudad.WordWrap := True;
  PaginaDescarga := CreateDownloadPage('Descargando', 'Se descarga de las páginas oficiales. Puede tardar unos minutos.', nil);
  CiudadElegida := ExpandConstant('{param:CIUDAD|}');   { para instalar sin ventanas }
  Actualizando := ExpandConstant('{param:ACTUALIZAR|0}') = '1';   { lo pide la actualizacion automatica }
end;

function Descargar(Url, Archivo, Sha: String): Boolean;
begin
  Result := False;
  PaginaDescarga.Clear;
  PaginaDescarga.Add(Url, Archivo, Sha);
  PaginaDescarga.Show;
  try
    repeat
      try
        PaginaDescarga.Download;
        Result := True;
      except
        if PaginaDescarga.AbortedByUser then Break;
        Log('Descarga: ' + GetExceptionMessage);
        if SuppressibleMsgBox('No se pudo descargar ' + Archivo + '. Revisa tu conexión a internet.' + #13#10#13#10 + '¿Lo intento otra vez?', mbError, MB_YESNO, IDNO) <> IDYES then Break;
      end;
    until Result;
  finally
    PaginaDescarga.Hide;
  end;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if (CurPageID = PaginaCiudad.ID) and not WizardSilent then
  begin
    { si escribio algo y no lo busco, se busca y se queda en la pagina }
    if (Trim(CampoCiudad.Text) <> '') and (Trim(CampoCiudad.Text) <> Buscado) then begin BuscarCiudad(nil); Result := False; Exit; end;
    CiudadElegida := '';
    if ListaCiudades.ItemIndex >= 0 then CiudadElegida := Ciudades[ListaCiudades.ItemIndex]
    else Result := MsgBox('Sin ciudad, el clima no va a funcionar (el resto sí). Podrás elegirla después en Ajustes.' + #13#10#13#10 + '¿Seguir sin ciudad?', mbConfirmation, MB_YESNO) = IDYES;
  end
  else if CurPageID = wpReady then
  begin
    if FaltaLively and not Descargar('{#LivelyUrl}', 'Lively-Setup.exe', '{#LivelySha}') then
    begin
      SuppressibleMsgBox('Sin Lively Wallpaper el fondo no puede funcionar. No se ha instalado nada; vuelve a intentarlo cuando tengas internet.', mbError, MB_OK, IDOK);
      Result := False;
      Exit;
    end;
    if WizardIsTaskSelected('muelle') then MuelleFallo := not Descargar('{#MuelleUrl}', 'Muelle-Setup.exe', '{#MuelleSha}');
  end;
end;

function UpdateReadyMemo(Space, NewLine, MemoUserInfoInfo, MemoDirInfo, MemoTypeInfo, MemoComponentsInfo, MemoGroupInfo, MemoTasksInfo: String): String;
begin
  Result := 'Se instalará en:' + NewLine + Space + ExpandConstant('{app}') + NewLine + NewLine + 'Ciudad del clima:' + NewLine + Space;
  if CiudadElegida = '' then Result := Result + '(ninguna)' else Result := Result + Parte(CiudadElegida, 3);
  Result := Result + NewLine + NewLine + 'Lively Wallpaper:' + NewLine + Space;
  if FaltaLively then Result := Result + 'se descargará e instalará. Si Windows pide permiso, pulsa Sí.' else Result := Result + 'ya está instalado, no se descarga.';
  if MemoTasksInfo <> '' then Result := Result + NewLine + NewLine + MemoTasksInfo;
  if not HayPython then Result := Result + NewLine + NewLine + 'Aviso: no tienes Python.' + NewLine + Space + 'Todo funciona igual. Solo hace falta para recortar los fondos nuevos' + NewLine + Space + 'que añadas tú; los incluidos ya vienen recortados (mira LEEME.txt).';
end;

procedure Estado(S: String);
begin
  WizardForm.StatusLabel.Caption := S;
  WizardForm.FilenameLabel.Caption := '';
  WizardForm.Refresh;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var Codigo: Integer; Opciones, Ciudad: String;
begin
  if CurStep <> ssPostInstall then Exit;
  WizardForm.ProgressGauge.Style := npbstMarquee;
  Opciones := '';

  if FaltaLively then
  begin
    Estado('Instalando Lively Wallpaper (1 a 3 minutos). Si Windows pide permiso, pulsa Sí...');
    if Exec(ExpandConstant('{tmp}\Lively-Setup.exe'), '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /CURRENTUSER /LANG=spanish /TASKS="windowsstartup" /NOAUTOLAUNCH', '', SW_SHOW, ewWaitUntilTerminated, Codigo) then Log('Lively: ' + IntToStr(Codigo));
    if not FaltaLively then Opciones := Opciones + ' -LivelyNuevo';
  end;
  if WizardIsTaskSelected('muelle') and not MuelleFallo and not Actualizando then
  begin
    Estado('Instalando Muelle...');
    if Exec(ExpandConstant('{tmp}\Muelle-Setup.exe'), '/S', '', SW_SHOW, ewWaitUntilTerminated, Codigo) then Log('Muelle: ' + IntToStr(Codigo));
    MuelleFallo := FaltaMuelle;
    if not MuelleFallo then Opciones := Opciones + ' -MuelleNuevo';
  end;

  Estado('Poniendo el fondo. Puede tardar un minuto...');
  if CiudadElegida <> '' then
  begin
    Ciudad := ExpandConstant('{tmp}\elegida.txt');
    SaveStringsToUTF8File(Ciudad, [CiudadElegida], False);
    Opciones := Opciones + ' -Entrada "' + Ciudad + '"';
  end;
  if WizardIsTaskSelected('ocultariconos') then Opciones := Opciones + ' -OcultarIconos';
  if WizardIsTaskSelected('recortador') then Opciones := Opciones + ' -Recortador';
  if Actualizando then Opciones := Opciones + ' -Actualizando';
  if not Exec(PowerShell, '-NoProfile -ExecutionPolicy Bypass -File "' + ExpandConstant('{app}\sistema\configurar.ps1') + '" -Accion instalar' + Opciones, '', SW_HIDE, ewWaitUntilTerminated, Fallos) then Fallos := 16;
  Log('configurar: ' + IntToStr(Fallos));
  WizardForm.ProgressGauge.Style := npbstNormal;
end;

procedure CurPageChanged(CurPageID: Integer);
var T: String;
begin
  if CurPageID <> wpFinished then Exit;
  if (Fallos = 0) and not MuelleFallo then
    T := 'Listo: el fondo ya está en tu escritorio y se abrirá solo con Windows.' + #13#10#13#10 + 'Para moverlo o cambiar el fondo, pulsa el lápiz de la esquina. Para todo lo demás (ajustes, fotos, actualizaciones), usa el icono de Mi fondo junto al reloj de Windows.'
  else
  begin
    T := 'El fondo se instaló, pero algo no salió solo:' + #13#10;
    if (Fallos and 6) <> 0 then T := T + #13#10 + '- Lively no puso el fondo.';
    if (Fallos and 1) <> 0 then T := T + #13#10 + '- El ayudante (música, apps y fotos) no respondió.';
    if (Fallos and 8) <> 0 then T := T + #13#10 + '- No se ocultaron los íconos del escritorio.';
    if (Fallos and 32) <> 0 then T := T + #13#10 + '- No se pudieron pasar todos los datos de la versión anterior (la carpeta anterior sigue intacta).';
    if (Fallos and not 47) <> 0 then T := T + #13#10 + '- No se pudo terminar la configuración.';
    if MuelleFallo then T := T + #13#10 + '- Muelle no se instaló.';
    T := T + #13#10#13#10 + 'Reinicia la laptop. Si sigue igual, mira "Si algo falla" en LEEME.txt (menú Inicio > Mi fondo > Ayuda).';
  end;
  WizardForm.FinishedLabel.Caption := T;
end;

{ ==================== DESINSTALAR ==================== }
function Apuntado(Nombre: String): Boolean;
var T: AnsiString; S: String;
begin
  Result := False;
  if not LoadStringFromFile(ExpandConstant('{app}\sistema\instalacion.json'), T) then Exit;
  S := String(T);
  StringChangeEx(S, ' ', '', True);
  Result := Pos('"' + Nombre + '":true', S) > 0;
end;

function QuedanArchivos(Carpeta: String): Boolean;
var B: TFindRec;
begin
  Result := False;
  if FindFirst(Carpeta + '\*', B) then
  try
    repeat if (B.Attributes and FILE_ATTRIBUTE_DIRECTORY) = 0 then Result := True; until not FindNext(B);
  finally FindClose(B); end;
end;

procedure CurUninstallStepChanged(Paso: TUninstallStep);
var Codigo: Integer; Opciones, A: String;
begin
  A := ExpandConstant('{app}');
  if Paso = usUninstall then
  begin
    Opciones := '';
    if Apuntado('livelyNuevo') and (SuppressibleMsgBox('Lively Wallpaper se instaló junto con este fondo. ¿Quitarlo también?' + #13#10#13#10 + 'Pulsa No si lo usas con otros fondos: se borrarían de Lively.', mbConfirmation, MB_YESNO, IDYES) = IDYES) then Opciones := Opciones + ' -QuitarLively';
    if Apuntado('muelleNuevo') and (SuppressibleMsgBox('Muelle (la barra de apps) se instaló junto con este fondo. ¿Quitarlo también?', mbConfirmation, MB_YESNO, IDYES) = IDYES) then Opciones := Opciones + ' -QuitarMuelle';
    Exec(PowerShell, '-NoProfile -ExecutionPolicy Bypass -File "' + A + '\sistema\configurar.ps1" -Accion desinstalar' + Opciones, '', SW_HIDE, ewWaitUntilTerminated, Codigo);
  end
  else if Paso = usPostUninstall then
  begin
    { solo lo que crea el fondo; nunca la carpeta entera a ciegas }
    DelTree(A + '\recortador', True, True, True);
    DelTree(A + '\sistema', True, True, True);
    if DirExists(A + '\datos') then
      if SuppressibleMsgBox('¿Borrar también tus fotos, fondos y ajustes de Mi fondo?' + #13#10#13#10 + 'Pulsa No para guardarlos por si lo vuelves a instalar (quedan en ' + A + '\datos).', mbConfirmation, MB_YESNO or MB_DEFBUTTON2, IDNO) = IDYES then
        DelTree(A + '\datos', True, True, True);
    RemoveDir(A);
  end;
end;
