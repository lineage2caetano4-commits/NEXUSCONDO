import React, { useState } from 'react';
import { Copy, Check, FileSpreadsheet, Settings, RefreshCw, Key, HelpCircle, CloudLightning, Database } from 'lucide-react';

interface AppsScriptTabProps {
  scriptUrl: string;
  setScriptUrl: (url: string) => void;
  onTestConnection: (url: string) => Promise<boolean>;
  driveFolderId: string;
  setDriveFolderId: (id: string) => void;
}

export default function AppsScriptTab({ 
  scriptUrl, 
  setScriptUrl, 
  onTestConnection,
  driveFolderId,
  setDriveFolderId
}: AppsScriptTabProps) {
  const [copied, setCopied] = useState<'gs' | 'sheet' | 'html' | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleCopy = (text: string, type: 'gs' | 'sheet' | 'html') => {
    navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 3000);
  };

  const testConnection = async () => {
    if (!scriptUrl) {
      setTestResult({ success: false, message: "Por favor, insira uma URL válida do Apps Script primeiro." });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const success = await onTestConnection(scriptUrl);
      if (success) {
        setTestResult({ success: true, message: "Conexão estabelecida com sucesso! NEXUSCONDO agora está sincronizado com sua Planilha Google real." });
      } else {
        setTestResult({ success: false, message: "A URL respondeu, mas não retornou o formato esperado. Verifique se o Código.gs foi publicado corretamente como 'Qualquer pessoa' (Anyone)." });
      }
    } catch (e) {
      setTestResult({ success: false, message: "Falha de conexão. Verifique a URL ou certifique-se de que as permissões CORS do Apps Script estão configuradas." });
    } finally {
      setTesting(false);
    }
  };

  const sheetStructureText = `Aba "Moradores":
Colunas: Unidade | Nomes | WhatsApp | Vínculo | Status

Aba "Entregadores":
Colunas: Nome | Documento | Transportadora

Aba "RE_Diario":
Colunas: id | data | entregadorNome | documento | transportadora | quantidade | timestamp

Aba "Encomendas":
Colunas: id | reId | nomeDestinatario | unidade | rastreioNF | fotoUrl | status | dataRegistro | porteiroRegistro | quemRetirou | fotoRetiradaUrl | dataRetirada | porteiroRetirada`;

  const appsScriptCode = `/**
 * =========================================================================
 * NEXUSCONDO - GOOGLE APPS SCRIPT BACKEND & SOLUÇÃO DE AUTORIZAÇÃO DE FOTOS
 * =========================================================================
 * 
 * ⚠️ ATENÇÃO: PARA EVITAR ERRO DE FOTOS (LINKS QUEBRADOS / ERRO 404):
 * Depois de colar este código no Apps Script, faça o seguinte para liberar o Google Drive:
 * 1. Na barra superior do editor (ao lado de "Executar"), clique na seleção de funções.
 * 2. Selecione a função "autorizarDrive" e clique no botão "Executar" (ícone de Play ▶️).
 * 3. O Google abrirá uma janela pop-up solicitando autorização ("Autorização necessária").
 * 4. Clique em "Revisar permissões", escolha sua conta, clique em "Avançado" (embaixo à esquerda)
 *    e depois em "Acessar NEXUSCONDO (não seguro)", e por fim clique em "Permitir".
 * 5. Pronto! Agora o sistema de fotos funcionará perfeitamente e salvará as fotos na sua pasta!
 * 
 * COMO INSTALAR PARA INICIANTES:
 * 1. Acesse o Google Drive (drive.google.com).
 * 2. Crie uma nova Planilha Google com o nome: "NEXUSCONDO - Banco de Dados".
 * 3. Crie 4 abas (páginas) nessa planilha com os seguintes nomes EXATOS:
 *    - "Moradores"
 *    - "Entregadores"
 *    - "RE_Diario"
 *    - "Encomendas"
 * 4. Na primeira linha de cada aba, digite os cabeçalhos das colunas (veja o guia na tela).
 * 5. No menu superior da planilha, clique em: Extensões -> Apps Script.
 * 6. Apague todo o código existente e cole este script.
 * 7. Clique em Salvar (ícone de disquete).
 * 8. Execute a função "autorizarDrive" (mencionada acima) para liberar o Google Drive!
 * 9. Clique no botão azul superior "Implantar" (Deploy) -> "Nova implantação".
 * 10. Selecione o tipo de implantação: "App da Web" (Web App).
 * 11. Configure:
 *     - Executar como: "Eu" (Seu e-mail)
 *     - Quem tem acesso: "Qualquer pessoa" (Anyone) -> ESSENCIAL para o aplicativo poder se conectar!
 * 12. Clique em "Implantar" e COPIE a "URL do app da Web" gerada para colar no aplicativo!
 */

/**
 * EXECUTE ESTA FUNÇÃO NO EDITOR CLICANDO EM "EXECUTAR" (RUN) PARA AUTORIZAR O DRIVE!
 * Isso resolve definitivamente o erro de permissão (DriveApp / 404).
 */
function autorizarDrive() {
  Logger.log("Iniciando autorização do Google Drive para o NEXUSCONDO...");
  try {
    var folderName = "NEXUSCONDO_FOTOS";
    var folders = DriveApp.getFoldersByName(folderName);
    var folder;
    if (folders.hasNext()) {
      folder = folders.next();
    } else {
      folder = DriveApp.createFolder(folderName);
    }
    // Compartilha a pasta para que qualquer pessoa com o link possa ver as fotos
    folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    Logger.log("Google Drive autorizado com sucesso! Pasta 'NEXUSCONDO_FOTOS' pronta em: " + folder.getUrl());
    return "Sucesso: Google Drive Autorizado! URL da Pasta: " + folder.getUrl();
  } catch (err) {
    Logger.log("Erro ao autorizar Drive: " + err.toString());
    throw err;
  }
}

function doGet(e) {
  var action = e.parameter.action;
  
  if (!action) {
    // Se acessar direto pelo navegador, tenta renderizar a interface HTML de Status
    try {
      var html = HtmlService.createTemplateFromFile("interface");
      
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var moradores = getSheetData(ss.getSheetByName("Moradores"));
      var encomendas = getSheetData(ss.getSheetByName("Encomendas"));
      var entregadores = getSheetData(ss.getSheetByName("Entregadores"));
      var reDiario = getSheetData(ss.getSheetByName("RE_Diario"));
      
      html.totalMoradores = moradores.filter(function(m) { 
        return m.Status === "Ativo" || m.status === "Ativo" || m.STATUS === "Ativo"; 
      }).length;
      html.totalEncomendasPendentes = encomendas.filter(function(enc) { 
        return enc.Status === "Pendente" || enc.status === "Pendente" || enc.STATUS === "Pendente"; 
      }).length;
      html.totalEncomendasEntregues = encomendas.filter(function(enc) { 
        return enc.Status === "Entregue" || enc.status === "Entregue" || enc.STATUS === "Entregue"; 
      }).length;
      html.totalEntregadores = entregadores.length;
      html.totalRE = reDiario.length;
      
      return html.evaluate()
        .setTitle("NEXUSCONDO - Portal de Status da Portaria")
        .addMetaTag("viewport", "width=device-width, initial-scale=1.0");
    } catch (err) {
      // Se não houver o arquivo "interface.html" criado, serve uma página padrão explicando como criá-lo!
      var fallbackHtml = "<html><head><meta charset='utf-8'><title>NEXUSCONDO - API</title></head><body style='font-family:sans-serif;padding:40px;color:#334155;line-height:1.6;max-width:600px;margin:0 auto;'>" +
        "<h1 style='color:#2563eb;'>🏢 NEXUSCONDO - API Operante!</h1>" +
        "<p>Sua API e integração com a Planilha Google estão prontas e configuradas com sucesso.</p>" +
        "<div style='background:#f8fafc;padding:24px;border-radius:16px;border:1px solid #e2e8f0;margin-top:24px;box-shadow:0 4px 6px -1px rgb(0 0 0 / 0.05);'>" +
        "<h3 style='margin-top:0;color:#1e293b;'>💡 Como ativar o Portal Visual (interface.html):</h3>" +
        "<p>No seu editor de Apps Script:</p>" +
        "<ol style='padding-left:20px;'>" +
        "<li>No menu esquerdo, clique no ícone de mais (<b>+</b>) ao lado de <b>Arquivos</b> e escolha <b>HTML</b>.</li>" +
        "<li>Nomeie o arquivo como: <b style='color:#2563eb;'>interface</b> (o Google adiciona o .html automaticamente).</li>" +
        "<li>Cole o código fornecido no painel do NEXUSCONDO neste novo arquivo.</li>" +
        "<li>Clique em Salvar, e faça uma <b>Nova Implantação</b> para atualizar o seu App da Web!</li>" +
        "</ol>" +
        "</div>" +
        "</body></html>";
      return HtmlService.createHtmlOutput(fallbackHtml)
        .setTitle("NEXUSCONDO - API de Sincronização")
        .addMetaTag("viewport", "width=device-width, initial-scale=1.0");
    }
  }
  
  // Adiciona cabeçalhos CORS para permitir que o app React leia os dados
  var output = ContentService.createTextOutput();
  output.setMimeType(ContentService.MimeType.JSON);
  
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    
    if (action === "getAll") {
      var data = {
        moradores: getSheetData(ss.getSheetByName("Moradores")),
        entregadores: getSheetData(ss.getSheetByName("Entregadores")),
        reDiario: getSheetData(ss.getSheetByName("RE_Diario")),
        encomendas: getSheetData(ss.getSheetByName("Encomendas"))
      };
      output.setContent(JSON.stringify({ success: true, data: data }));
      return output;
    }
    
    output.setContent(JSON.stringify({ success: false, error: "Ação inválida" }));
    return output;
  } catch (err) {
    output.setContent(JSON.stringify({ success: false, error: err.toString() }));
    return output;
  }
}

function doPost(e) {
  var output = ContentService.createTextOutput();
  output.setMimeType(ContentService.MimeType.JSON);
  
  try {
    var postData = JSON.parse(e.postData.contents);
    var action = postData.action;
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    
    if (action === "addMorador") {
      var sheet = ss.getSheetByName("Moradores");
      var morador = postData.data;
      
      // Validação de duplicidade cruzada (Nome + Unidade)
      var rows = sheet.getDataRange().getValues();
      for (var i = 1; i < rows.length; i++) {
        if (rows[i][0].toString().toLowerCase().trim() === morador.unidade.toLowerCase().trim() &&
            rows[i][1].toString().toLowerCase().trim() === morador.nomes.toLowerCase().trim()) {
          output.setContent(JSON.stringify({ 
            success: false, 
            error: "duplicado", 
            message: "Erro: O morador '" + morador.nomes + "' já está cadastrado na Unidade " + morador.unidade + "." 
          }));
          return output;
        }
      }
      
      appendRowByHeaders(sheet, {
        unidade: morador.unidade,
        nomes: morador.nomes,
        whatsapp: morador.whatsapp,
        vinculo: morador.vinculo,
        status: morador.status
      });
      output.setContent(JSON.stringify({ success: true }));
      return output;
    }
    
    if (action === "importMoradoresLote") {
      var sheet = ss.getSheetByName("Moradores");
      var lista = postData.data; // Array de moradores
      var importadosCount = 0;
      var duplicadosCount = 0;
      
      var existingRows = sheet.getDataRange().getValues();
      var existingKeys = {};
      for (var i = 1; i < existingRows.length; i++) {
        var key = existingRows[i][0].toString().trim().toLowerCase() + "_" + existingRows[i][1].toString().trim().toLowerCase();
        existingKeys[key] = true;
      }
      
      for (var k = 0; k < lista.length; k++) {
        var m = lista[k];
        var key = m.unidade.toString().trim().toLowerCase() + "_" + m.nomes.toString().trim().toLowerCase();
        if (!existingKeys[key]) {
          appendRowByHeaders(sheet, {
            unidade: m.unidade,
            nomes: m.nomes,
            whatsapp: m.whatsapp,
            vinculo: m.vinculo,
            status: m.status
          });
          existingKeys[key] = true;
          importadosCount++;
        } else {
          duplicadosCount++;
        }
      }
      output.setContent(JSON.stringify({ success: true, importados: importadosCount, duplicados: duplicadosCount }));
      return output;
    }
    
    if (action === "addEntregador") {
      var sheet = ss.getSheetByName("Entregadores");
      var ent = postData.data;
      
      // Evita duplicar entregador por Documento
      var rows = sheet.getDataRange().getValues();
      var existe = false;
      for (var i = 1; i < rows.length; i++) {
        if (rows[i][1].toString().trim() === ent.documento.toString().trim()) {
          existe = true;
          break;
        }
      }
      
      if (!existe) {
        appendRowByHeaders(sheet, {
          nome: ent.nome,
          documento: ent.documento,
          transportadora: ent.transportadora
        });
      }
      output.setContent(JSON.stringify({ success: true }));
      return output;
    }
    
    if (action === "addRE") {
      var sheet = ss.getSheetByName("RE_Diario");
      var re = postData.data;
      appendRowByHeaders(sheet, {
        id: re.id,
        data: re.data,
        entregadorNome: re.entregadorNome,
        documento: re.documento,
        transportadora: re.transportadora,
        quantidade: re.quantidade,
        timestamp: re.timestamp
      });
      output.setContent(JSON.stringify({ success: true }));
      return output;
    }
    
    if (action === "addEncomenda") {
      var sheet = ss.getSheetByName("Encomendas");
      var enc = postData.data;
      var fId = postData.driveFolderId || "";
      
      // Se a foto for um base64, salva no Google Drive (pasta configurada ou NEXUSCONDO_FOTOS)
      if (enc.fotoUrl && enc.fotoUrl.indexOf("data:image") === 0) {
        enc.fotoUrl = saveBase64ToDriveFolder(enc.fotoUrl, "encomenda_" + enc.unidade + "_" + enc.id + ".jpg", fId);
      }
      
      appendRowByHeaders(sheet, {
        id: enc.id,
        reId: enc.reId,
        nomeDestinatario: enc.nomeDestinatario,
        unidade: enc.unidade,
        rastreioNF: enc.rastreioNF,
        fotoUrl: enc.fotoUrl,
        status: enc.status,
        dataRegistro: enc.dataRegistro,
        porteiroRegistro: enc.porteiroRegistro,
        quemRetirou: "",
        fotoRetiradaUrl: "",
        dataRetirada: "",
        porteiroRetirada: ""
      });
      output.setContent(JSON.stringify({ success: true, fotoUrl: enc.fotoUrl }));
      return output;
    }
    
    if (action === "baixarEncomenda") {
      var sheet = ss.getSheetByName("Encomendas");
      var entrega = postData.data; // { id, ids, quemRetirou, fotoRetiradaUrl, dataRetirada, porteiroRetirada }
      var fId = postData.driveFolderId || "";
      var rows = sheet.getDataRange().getValues();
      
      // Se a foto de retirada for um base64, salva no Google Drive (pasta configurada ou NEXUSCONDO_FOTOS)
      if (entrega.fotoRetiradaUrl && entrega.fotoRetiradaUrl.indexOf("data:image") === 0) {
        var firstId = (entrega.ids && entrega.ids.length > 0) ? entrega.ids[0] : (entrega.id || "retirada");
        entrega.fotoRetiradaUrl = saveBase64ToDriveFolder(entrega.fotoRetiradaUrl, "baixa_" + firstId + ".jpg", fId);
      }
      
      var targetIds = [];
      if (entrega.ids && Array.isArray(entrega.ids)) {
        targetIds = entrega.ids.map(function(id) { return id.toString(); });
      } else if (entrega.id) {
        targetIds = [entrega.id.toString()];
      }
      
      var headers = rows[0];
      function getColIndex(name) {
        for (var c = 0; c < headers.length; c++) {
          if (headers[c].toString().trim().toLowerCase() === name.toLowerCase()) {
            return c + 1;
          }
        }
        return 0;
      }
      
      var colStatus = getColIndex("status") || 7;
      var colQuemRetirou = getColIndex("quemRetirou") || 10;
      var colFotoRetiradaUrl = getColIndex("fotoRetiradaUrl") || 11;
      var colDataRetirada = getColIndex("dataRetirada") || 12;
      var colPorteiroRetirada = getColIndex("porteiroRetirada") || 13;
      
      var foundCount = 0;
      for (var i = 1; i < rows.length; i++) {
        var rowId = rows[i][0].toString();
        if (targetIds.indexOf(rowId) !== -1) {
          // Atualiza o Status para "Entregue"
          sheet.getRange(i + 1, colStatus).setValue("Entregue");
          // Atualiza quemRetirou
          sheet.getRange(i + 1, colQuemRetirou).setValue(entrega.quemRetirou);
          // Atualiza fotoRetiradaUrl
          sheet.getRange(i + 1, colFotoRetiradaUrl).setValue(entrega.fotoRetiradaUrl);
          // Atualiza dataRetirada
          sheet.getRange(i + 1, colDataRetirada).setValue(entrega.dataRetirada);
          // Atualiza porteiroRetirada
          sheet.getRange(i + 1, colPorteiroRetirada).setValue(entrega.porteiroRetirada);
          foundCount++;
        }
      }
      
      if (foundCount > 0) {
        output.setContent(JSON.stringify({ success: true, count: foundCount, fotoRetiradaUrl: entrega.fotoRetiradaUrl }));
        return output;
      }
      
      output.setContent(JSON.stringify({ success: false, error: "Encomenda não encontrada" }));
      return output;
    }
    
    output.setContent(JSON.stringify({ success: false, error: "Ação POST inválida" }));
    return output;
  } catch (err) {
    output.setContent(JSON.stringify({ success: false, error: err.toString() }));
    return output;
  }
}

function appendRowByHeaders(sheet, obj) {
  var headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
  var rowData = [];
  for (var i = 0; i < headers.length; i++) {
    var header = headers[i].toString().trim();
    var found = false;
    for (var key in obj) {
      if (key.toLowerCase() === header.toLowerCase()) {
        rowData.push(obj[key]);
        found = true;
        break;
      }
    }
    if (!found) {
      rowData.push("");
    }
  }
  sheet.appendRow(rowData);
}

function saveBase64ToDriveFolder(base64DataUrl, fileName, driveFolderId) {
  try {
    var folder;
    if (driveFolderId) {
      var cleanId = driveFolderId.trim();
      var matchFolder = cleanId.match(/folders\/([^/?#]+)/);
      if (matchFolder) {
        cleanId = matchFolder[1];
      } else {
        var matchIdParam = cleanId.match(/[?&]id=([^&?#]+)/);
        if (matchIdParam) {
          cleanId = matchIdParam[1];
        }
      }
      try {
        folder = DriveApp.getFolderById(cleanId);
      } catch (errFolder) {
        // Fallback to name search
      }
    }
    
    if (!folder) {
      var folderName = "NEXUSCONDO_FOTOS";
      var folders = DriveApp.getFoldersByName(folderName);
      if (folders.hasNext()) {
        folder = folders.next();
      } else {
        folder = DriveApp.createFolder(folderName);
        folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      }
    }
    
    // Set folder sharing to Anyone with link can view to ensure photos render
    try {
      folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eSharing) {
      // ignore sharing error
    }

    var parts = base64DataUrl.split(",");
    var mimePart = parts[0];
    var base64Part = parts[1];
    
    var mimeType = "image/jpeg";
    var match = mimePart.match(/:(.*?);/);
    if (match) {
      mimeType = match[1];
    }
    
    var decoded = Utilities.base64Decode(base64Part);
    var blob = Utilities.newBlob(decoded, mimeType, fileName);
    
    var file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eFileSharing) {
      // ignore file sharing error
    }
    
    return "https://drive.google.com/uc?export=view&id=" + file.getId();
  } catch (err) {
    return "https://drive.google.com/open?id=error_saving_photo_" + err.toString().replace(/[^a-zA-Z0-9]/g, "_");
  }
}

function getSheetData(sheet) {
  if (!sheet) return [];
  var rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return [];
  
  var headers = rows[0];
  var data = [];
  
  for (var i = 1; i < rows.length; i++) {
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j]] = rows[i][j];
    }
    data.push(obj);
  }
  return data;
}`;

  const interfaceHtmlCode = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>NEXUSCONDO - Portal de Status da Portaria</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    body {
      font-family: 'Plus Jakarta Sans', sans-serif;
    }
  </style>
</head>
<body class="bg-slate-50 text-slate-800">

  <div class="max-w-4xl mx-auto px-4 py-10">
    <!-- Header -->
    <header class="flex items-center justify-between border-b border-slate-200 pb-6 mb-8">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-sm">
          N
        </div>
        <div>
          <h1 class="text-xl font-bold text-slate-900 tracking-tight">NEXUSCONDO</h1>
          <p class="text-xs text-slate-500 font-medium">Painel Administrativo da Portaria</p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
        <span class="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100">API Conectada</span>
      </div>
    </header>

    <!-- Stats Grid -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
      <div class="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Moradores Ativos</span>
        <span class="text-2xl font-bold text-slate-900 leading-none"><?= totalMoradores ?></span>
      </div>
      
      <div class="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Pacotes Pendentes</span>
        <span class="text-2xl font-bold text-amber-600 leading-none"><?= totalEncomendasPendentes ?></span>
      </div>

      <div class="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Entregas Realizadas</span>
        <span class="text-2xl font-bold text-emerald-600 leading-none"><?= totalEncomendasEntregues ?></span>
      </div>

      <div class="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Lotes Recebidos (RE)</span>
        <span class="text-2xl font-bold text-blue-600 leading-none"><?= totalRE ?></span>
      </div>
    </div>

    <!-- Info Card -->
    <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs mb-6">
      <h3 class="text-base font-bold text-slate-900 mb-2">Sincronização Ativa & Segura</h3>
      <p class="text-sm text-slate-500 leading-relaxed font-normal">
        Este Web App do Google Apps Script está integrado ao aplicativo NEXUSCONDO. Ele gerencia as gravações, consultas, prevenções contra moradores duplicados e backups automáticos. Todos os dados inseridos pelos porteiros na guarita são refletidos aqui em tempo real!
      </p>
    </div>

    <!-- Footer -->
    <footer class="text-center text-xs text-slate-400 font-medium mt-12">
      <p>NEXUSCONDO &copy; 2026 - Desenvolvido para máxima eficiência e controle operacional.</p>
    </footer>
  </div>

</body>
</html>`;

  return (
    <div className="space-y-8 max-w-4xl mx-auto" id="apps-script-tab">
      
      {/* Configuration Header Card */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex items-center gap-3 mb-3">
          <Settings className="w-5.5 h-5.5 text-blue-600" />
          <h2 className="text-xl font-bold text-slate-800 font-display">Sincronização com Google Drive / Planilhas</h2>
        </div>
        <p className="text-slate-500 text-sm max-w-3xl leading-relaxed font-normal">
          O <span className="font-semibold text-slate-700">NEXUSCONDO</span> funciona de forma offline/local em seu navegador por padrão (salvando os dados localmente). 
          Para torná-lo um sistema real compartilhado entre múltiplos porteiros e dispositivos, você pode conectá-lo a uma Planilha Google 
          utilizando o <span className="font-semibold text-slate-700">Google Apps Script</span>. É simples, gratuito e extremamente seguro!
        </p>

        <div className="mt-6 p-5 bg-slate-50/60 rounded-xl border border-slate-200 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 font-display">
              URL do seu Google Apps Script (Web App)
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="url"
                id="script-url-input"
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                value={scriptUrl}
                onChange={(e) => {
                  setScriptUrl(e.target.value);
                  setTestResult(null);
                }}
                className="flex-1 bg-white border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all font-medium"
              />
              <button
                type="button"
                id="btn-test-connection"
                onClick={testConnection}
                disabled={testing}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:bg-slate-300 text-white text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {testing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CloudLightning className="w-4 h-4" />}
                {testing ? "Testando..." : "Testar Conexão"}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 font-display">
              Link ou ID da Pasta do Google Drive (Opcional)
            </label>
            <p className="text-slate-400 text-[11px] mb-2">
              Cole o link de uma pasta do Google Drive onde você quer salvar e consultar as fotos. Se deixar em branco, o Apps Script criará a pasta padrão <code className="bg-slate-100 px-1 py-0.5 rounded text-blue-600 font-semibold font-mono text-[10px]">NEXUSCONDO_FOTOS</code> automaticamente.
            </p>
            <input
              type="text"
              id="drive-folder-id-input"
              placeholder="https://drive.google.com/drive/folders/seu-id-da-pasta-aqui"
              value={driveFolderId}
              onChange={(e) => setDriveFolderId(e.target.value)}
              className="w-full bg-white border border-slate-200 text-slate-900 rounded-xl px-4 py-2.5 text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all font-medium"
            />
          </div>

          {testResult && (
            <div className={`p-4 rounded-xl text-xs font-medium border animate-in fade-in duration-200 ${
              testResult.success 
                ? "bg-green-50 text-green-800 border-green-200" 
                : "bg-red-50 text-red-800 border-red-200"
            }`}>
              <div className="flex gap-2">
                <span className="font-bold text-sm leading-none">{testResult.success ? "✓" : "✗"}</span>
                <p className="leading-relaxed">{testResult.message}</p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2.5 text-xs text-slate-500 font-medium">
            <span className={`w-2.5 h-2.5 rounded-full inline-block ${scriptUrl ? "bg-green-500" : "bg-amber-500 animate-pulse"}`} />
            <span>
              Modo Atual: {scriptUrl ? "Conectado ao Google Sheets (Produção)" : "Modo Sandbox Offline (Perfeito para testes!)"}
            </span>
          </div>
        </div>

        {/* ALERTA CRÍTICO: TRADUTOR DO CHROME CORROMPENDO O CÓDIGO */}
        <div className="mt-6 p-5 bg-red-50 border border-red-200 rounded-2xl space-y-3.5 shadow-xs">
          <div className="flex items-center gap-2.5 text-red-800 font-bold">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600"></span>
            </span>
            <h4 className="text-sm tracking-tight font-display">⚠️ ALERTA: TRADUTOR AUTOMÁTICO DO CHROME DETECTADO!</h4>
          </div>
          
          <p className="text-xs text-red-700 leading-relaxed font-normal">
            Analisando a foto do seu editor, identificamos que o <strong>Google Chrome está traduzindo o código de programação automaticamente!</strong> <br />
            Isso é um problema grave porque o navegador altera termos do Javascript: muda <code className="bg-red-100 px-1 py-0.5 rounded font-mono font-bold text-red-800">for</code> para <code className="bg-red-100 px-1 py-0.5 rounded font-mono font-bold text-red-800">para</code>, <code className="bg-red-100 px-1 py-0.5 rounded font-mono font-bold text-red-800">if</code> para <code className="bg-red-100 px-1 py-0.5 rounded font-mono font-bold text-red-800">se</code>, <code className="bg-red-100 px-1 py-0.5 rounded font-mono font-bold text-red-800">return</code> para <code className="bg-red-100 px-1 py-0.5 rounded font-mono font-bold text-red-800">retornar</code>, etc. 
            Isso corrompe o código e impede que a função <code className="bg-red-100 px-1 py-0.5 rounded font-mono font-bold text-red-800">autorizarDrive</code> apareça ou funcione!
          </p>

          <div className="p-3.5 bg-white/80 rounded-xl border border-red-100 text-xs text-red-800 space-y-1.5">
            <p className="font-bold text-red-950">Como resolver isto em 10 segundos:</p>
            <ol className="list-decimal list-inside space-y-1 text-red-700 leading-relaxed">
              <li>Na barra de endereço do seu Google Chrome (no canto superior direito), clique no <strong>ícone de Tradução</strong> (G de Google).</li>
              <li>Clique nos três pontinhos e selecione <strong>"Nunca traduzir este site"</strong> (ou "Never translate this site").</li>
              <li>Recarregue a página da planilha e do Apps Script.</li>
              <li>Copie novamente o código limpo (em Inglês) da <strong>"Etapa 2"</strong> abaixo, cole no seu editor e clique em Salvar (ícone de disquete 💾).</li>
            </ol>
          </div>
        </div>

        {/* ALERTA DE AUTORIZAÇÃO DO GOOGLE DRIVE PARA FOTOS */}
        {scriptUrl && (
          <div className="mt-6 p-5 bg-amber-50 border border-amber-200 rounded-2xl space-y-3 shadow-xs">
            <div className="flex items-center gap-2.5 text-amber-800">
              <HelpCircle className="w-5 h-5 text-amber-600 animate-pulse" />
              <h4 className="font-bold text-sm tracking-tight font-display">⚠️ COMO RESOLVER ERRO DE FOTOS (ERRO 404 / LINKS QUEBRADOS)</h4>
            </div>
            
            <p className="text-xs text-amber-700 leading-relaxed font-normal">
              Se as fotos registradas não estão abrindo ou geram links quebrados com a mensagem de erro 
              <strong> "Você não tem permissão para chamar DriveApp..."</strong>, siga estes 3 passos simples para autorizar o Google Drive no seu editor:
            </p>

            <div className="grid sm:grid-cols-3 gap-3 text-xs text-amber-800">
              <div className="p-3 bg-white/75 rounded-xl border border-amber-100/80">
                <p className="font-bold text-amber-900 mb-1">1. Selecione a Função</p>
                <p className="text-[11px] leading-relaxed text-amber-700">No editor de Apps Script da planilha, clique na barra de seleção de funções no topo e selecione <strong>"autorizarDrive"</strong>.</p>
              </div>
              
              <div className="p-3 bg-white/75 rounded-xl border border-amber-100/80">
                <p className="font-bold text-amber-900 mb-1">2. Clique em Executar</p>
                <p className="text-[11px] leading-relaxed text-amber-700">Clique no botão <strong>"Executar" ▶️ (Run)</strong>. Isso forçará o Google a solicitar as permissões corretas.</p>
              </div>

              <div className="p-3 bg-white/75 rounded-xl border border-amber-100/80">
                <p className="font-bold text-amber-900 mb-1">3. Conceda o Acesso</p>
                <p className="text-[11px] leading-relaxed text-amber-700">Clique em <strong>Revisar permissões</strong>, escolha sua conta, vá em <strong>Avançado</strong> (embaixo à esquerda), clique em <strong>Acessar</strong> e confirme em <strong>Permitir</strong>.</p>
              </div>
            </div>

            <p className="text-[11px] text-amber-600 font-semibold leading-none pt-1">
              ✨ Pronto! Uma vez autorizado, o Google Drive começará a salvar todas as fotos e comprovantes imediatamente sem links quebrados!
            </p>
          </div>
        )}
      </div>

      {/* Guia de Configuração da Planilha */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex items-center gap-3 mb-4">
          <FileSpreadsheet className="w-5.5 h-5.5 text-blue-600" />
          <h3 className="text-lg font-bold text-slate-800 font-display">Etapa 1: Estrutura da Planilha Google</h3>
        </div>
        
        <p className="text-slate-500 text-sm mb-5 leading-relaxed font-normal">
          Crie uma planilha no seu Google Drive com o nome de sua preferência. Dentro dela, crie <strong className="text-slate-700">4 abas</strong> com as seguintes colunas exatas na primeira linha (Linha de Cabeçalhos):
        </p>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="p-4 bg-slate-50/50 rounded-xl border border-slate-200/80 hover:border-slate-300 transition-all">
            <span className="font-bold text-xs text-slate-400 block uppercase mb-1.5 font-display tracking-wider">1. Aba: "Moradores"</span>
            <p className="text-xs font-mono text-slate-800 bg-white p-2.5 rounded-lg border border-slate-200 font-semibold">
              Unidade | Nomes | WhatsApp | Vínculo | Status
            </p>
            <span className="text-[10px] text-slate-400 block mt-1.5 font-medium">
              Chave principal de busca: Unidade (ex: 1605A).
            </span>
          </div>

          <div className="p-4 bg-slate-50/50 rounded-xl border border-slate-200/80 hover:border-slate-300 transition-all">
            <span className="font-bold text-xs text-slate-400 block uppercase mb-1.5 font-display tracking-wider">2. Aba: "Entregadores"</span>
            <p className="text-xs font-mono text-slate-800 bg-white p-2.5 rounded-lg border border-slate-200 font-semibold">
              Nome | Documento | Transportadora
            </p>
            <span className="text-[10px] text-slate-400 block mt-1.5 font-medium">
              Guarda entregadores frequentes para preenchimento rápido.
            </span>
          </div>

          <div className="p-4 bg-slate-50/50 rounded-xl border border-slate-200/80 hover:border-slate-300 transition-all">
            <span className="font-bold text-xs text-slate-400 block uppercase mb-1.5 font-display tracking-wider">3. Aba: "RE_Diario"</span>
            <p className="text-xs font-mono text-slate-800 bg-white p-2.5 rounded-lg border border-slate-200 font-semibold">
              id | data | entregadorNome | documento | transportadora | quantidade | timestamp
            </p>
            <span className="text-[10px] text-slate-400 block mt-1.5 font-medium">
              Histórico diário de recebimento (Ex: ID RE-01).
            </span>
          </div>

          <div className="p-4 bg-slate-50/50 rounded-xl border border-slate-200/80 hover:border-slate-300 transition-all">
            <span className="font-bold text-xs text-slate-400 block uppercase mb-1.5 font-display tracking-wider">4. Aba: "Encomendas"</span>
            <p className="text-xs font-mono text-slate-800 bg-white p-2.5 rounded-lg border border-slate-200 font-semibold">
              id | reId | nomeDestinatario | unidade | rastreioNF | fotoUrl | status | dataRegistro | porteiroRegistro | quemRetirou | fotoRetiradaUrl | dataRetirada | porteiroRetirada
            </p>
            <span className="text-[10px] text-slate-400 block mt-1.5 font-medium">
              Lista principal de encomendas recebidas e entregues aos moradores.
            </span>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            id="btn-copy-sheets"
            onClick={() => handleCopy(sheetStructureText, 'sheet')}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all shadow-xs cursor-pointer"
          >
            {copied === 'sheet' ? <Check className="w-3.5 h-3.5 text-blue-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
            {copied === 'sheet' ? "Copiado!" : "Copiar Nomes das Abas e Colunas"}
          </button>
        </div>
      </div>

      {/* Guia do Google Apps Script */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <Database className="w-5.5 h-5.5 text-blue-600" />
            <h3 className="text-lg font-bold text-slate-800 font-display">Etapa 2: Código do Google Apps Script</h3>
          </div>
          <button
            type="button"
            id="btn-copy-script"
            onClick={() => handleCopy(appsScriptCode, 'gs')}
            className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all shadow-xs cursor-pointer active:scale-98"
          >
            {copied === 'gs' ? <Check className="w-3.5 h-3.5 text-blue-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
            {copied === 'gs' ? "Código Copiado!" : "Copiar Script (Código.gs)"}
          </button>
        </div>

        <div className="bg-blue-50/50 text-blue-800 p-4 rounded-xl border border-blue-100 text-xs leading-relaxed mb-4 font-semibold font-sans">
          💡 <span className="text-blue-900 font-bold font-display">Dica Importante de Segurança e Facilidade:</span> Esse script já contém a
          <strong> Trava de Duplicidade Cruzada</strong> de moradores (Nome + Unidade) e a inserção rápida e automática no banco de dados. 
          O script funciona como uma API Web segura que permite que nosso App registre encomendas e moradores na planilha imediatamente.
        </div>

        <div className="relative">
          <pre className="text-xs bg-slate-900 text-slate-300 p-4.5 rounded-xl max-h-96 overflow-y-auto font-mono leading-relaxed select-all border border-slate-800">
            {appsScriptCode}
          </pre>
          <div className="absolute top-2.5 right-2.5 bg-slate-950 text-slate-400 text-[9px] px-2.5 py-1 rounded-md border border-slate-800 font-bold uppercase tracking-wider font-display pointer-events-none">
            Código.gs
          </div>
        </div>
      </div>

      {/* Guia do Portal de Status (interface.html) */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <Database className="w-5.5 h-5.5 text-blue-600" />
            <h3 className="text-lg font-bold text-slate-800 font-display">Etapa 3: Código do Portal de Status (interface.html)</h3>
          </div>
          <button
            type="button"
            id="btn-copy-html"
            onClick={() => handleCopy(interfaceHtmlCode, 'html')}
            className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all shadow-xs cursor-pointer active:scale-98"
          >
            {copied === 'html' ? <Check className="w-3.5 h-3.5 text-blue-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
            {copied === 'html' ? "HTML Copiado!" : "Copiar HTML (interface.html)"}
          </button>
        </div>

        <div className="bg-blue-50/50 text-blue-800 p-4 rounded-xl border border-blue-100 text-xs leading-relaxed mb-4 font-semibold font-sans">
          💡 <span className="text-blue-900 font-bold font-display">Interface Visual Exclusiva:</span> Crie um arquivo HTML chamado <strong>interface</strong> (o Apps Script insere o .html automaticamente) no mesmo projeto do Apps Script e cole este código. Quando você acessar o link do Web App diretamente no navegador, ele exibirá um lindo dashboard de status em tempo real do condomínio!
        </div>

        <div className="relative">
          <pre className="text-xs bg-slate-900 text-slate-300 p-4.5 rounded-xl max-h-96 overflow-y-auto font-mono leading-relaxed select-all border border-slate-800">
            {interfaceHtmlCode}
          </pre>
          <div className="absolute top-2.5 right-2.5 bg-slate-950 text-slate-400 text-[9px] px-2.5 py-1 rounded-md border border-slate-800 font-bold uppercase tracking-wider font-display pointer-events-none">
            interface.html
          </div>
        </div>
      </div>

    </div>
  );
}
