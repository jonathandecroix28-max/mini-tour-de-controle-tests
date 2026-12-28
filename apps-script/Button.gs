const IDX_STATUT = 7; 
const IDX_CRITICITE = 3;
const NB_COLONNES_CAMPAGNE = 8;

function neutraliser(valeur) {
  return typeof valeur === "string" && /^[=+\-@\t\r\n]/.test(valeur) ? "'" + valeur : valeur;
}

function genererResumeEchecs() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const feuilleSource = ss.getSheetByName("Campagne_Tests");

  if (!feuilleSource) {
    SpreadsheetApp.getUi().alert("L'onglet 'Campagne_Tests' est introuvable. Vérifie son nom en bas !");
    return;
  }

  const donnees = feuilleSource.getDataRange().getValues();
  if (donnees.length <= 1) {
    SpreadsheetApp.getUi().alert("Aucune donnée de test à analyser.");
    return;
  }

  const entetes = donnees[0].slice(0, NB_COLONNES_CAMPAGNE);
  const lignesEchecs = [entetes];
  let nbCritiques = 0;
  let nbBlocked = 0;

  for (let i = 1; i < donnees.length; i++) {
    const ligne = donnees[i];
    const statut = String(ligne[IDX_STATUT] || "").trim().toUpperCase();
    const criticite = String(ligne[IDX_CRITICITE] || "").trim().toUpperCase();

    if (statut === "FAIL") {
      lignesEchecs.push(ligne.slice(0, NB_COLONNES_CAMPAGNE));
      if (criticite === "CRITIQUE") {
        nbCritiques++;
      }
    } else if (statut === "BLOCKED") {
      nbBlocked++;
    }
  }

  let feuilleResume = ss.getSheetByName("Resume_Echecs");
  if (!feuilleResume) {
    feuilleResume = ss.insertSheet("Resume_Echecs");
  } else {
    feuilleResume.clear();
  }

  feuilleResume.getRange(1, 1, lignesEchecs.length, entetes.length).setValues(lignesEchecs.map((l) => l.map(neutraliser)));
  feuilleResume.getRange(1, 1, 1, entetes.length).setFontWeight("bold");
  feuilleResume.autoResizeColumns(1, entetes.length);

  const nbFails = lignesEchecs.length - 1;
  const message =
    `Résumé mis à jour !\n` +
    `• Total FAIL extraits : ${nbFails}\n` +
    `• Dont CRITIQUE : ${nbCritiques}\n` +
    `• Tests BLOCKED (hors FAIL) : ${nbBlocked}`;

  SpreadsheetApp.getUi().alert(message);

  if (nbCritiques > 0) {
    const destinataire = Session.getActiveUser().getEmail();
    if (destinataire) {
      MailApp.sendEmail({
        to: destinataire,
        subject: `[QA ALERTE] ${nbCritiques} test(s) FAIL Critique(s)`,
        body: `${message}\n\nVoir l'onglet Resume_Echecs : ${ss.getUrl()}`
      });
    }
  }
}

function ouvrirImportFichierJSON() {
  const html = HtmlService.createHtmlOutput(`
    <div style="font-family: Arial, sans-serif; padding: 12px;">
      <p style="margin-top: 0;">Sélectionne un fichier <b>.json</b> généré par l'IA :</p>
      <input type="file" id="jsonFile" accept=".json,application/json" style="margin-bottom: 12px;" /><br>
      <button id="btnImport" onclick="importer()" style="padding: 8px 14px; cursor: pointer;">Importer dans Campagne_Tests</button>
      <p id="status" style="margin-top: 12px; font-size: 13px;"></p>
    </div>
    <script>
      function importer() {
        const input = document.getElementById('jsonFile');
        const btn = document.getElementById('btnImport');
        const status = document.getElementById('status');
        if (!input.files.length) {
          status.style.color = "#b45309";
          status.textContent = "Choisis d'abord un fichier .json.";
          return;
        }
        const reader = new FileReader();
        reader.onload = function(e) {
          btn.disabled = true;
          status.style.color = "#374151";
          status.textContent = "Import en cours...";
          google.script.run
            .withSuccessHandler(function(msg) {
              btn.disabled = false;
              status.style.color = "green";
              status.textContent = msg;
            })
            .withFailureHandler(function(err) {
              btn.disabled = false;
              status.style.color = "red";
              status.textContent = "Erreur : " + (err && err.message ? err.message : err);
            })
            .traiterContenuJSON(e.target.result);
        };
        reader.readAsText(input.files[0]);
      }
    </script>
  `)
    .setWidth(380)
    .setHeight(210);

  SpreadsheetApp.getUi().showModalDialog(html, "Importer un fichier JSON (IA)");
}

function traiterContenuJSON(texteBrut) {
  let casDeTests;
  try {
    casDeTests = JSON.parse(texteBrut);
  } catch (e) {
    throw new Error("JSON invalide : " + e.message);
  }

  if (!Array.isArray(casDeTests) || casDeTests.length === 0) {
    throw new Error("Le fichier doit contenir une liste non vide de cas de tests.");
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const feuilleSource = ss.getSheetByName("Campagne_Tests");
  if (!feuilleSource) {
    throw new Error("L'onglet 'Campagne_Tests' est introuvable.");
  }

  const entetesAttendues = [
    "ID_Test",
    "Module_SAP",
    "Resultat_Attendu",
    "Criticite",
    "Description_Scenario",
    "Donnee_Entree_Mock",
    "Date",
    "Statut"
  ];

  const lastRowInitial = feuilleSource.getLastRow();
  if (lastRowInitial === 0) {
    feuilleSource.getRange(1, 1, 1, NB_COLONNES_CAMPAGNE).setValues([entetesAttendues]);
    feuilleSource.getRange(1, 1, 1, NB_COLONNES_CAMPAGNE).setFontWeight("bold");
  } else {
    const c1 = String(feuilleSource.getRange("C1").getValue() || "").trim();
    if (c1 !== "Resultat_Attendu") {
      feuilleSource.getRange("C1").setValue("Resultat_Attendu").setFontWeight("bold");
    }
    const h1 = String(feuilleSource.getRange("H1").getValue() || "").trim();
    if (h1 !== "Statut") {
      feuilleSource.getRange("H1").setValue("Statut").setFontWeight("bold");
    }
  }

  const idsExistants = new Set();
  if (lastRowInitial > 1) {
    const idsCol = feuilleSource.getRange(2, 1, lastRowInitial - 1, 1).getValues();
    idsCol.forEach((r) => {
      const val = String(r[0] || "").trim();
      if (val) idsExistants.add(val);
    });
  }

  const dateDuJour = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), "yyyy-MM-dd");
  const nouvellesLignes = [];
  let ignoresDoublons = 0;

  for (const t of casDeTests) {
    if (!t || typeof t !== "object") continue;
    const idTest = String(t.ID_Test || "").trim();
    const description = String(t.Description_Scenario || "").trim();
    const resultatAttendu = String(t.Resultat_Attendu || "").trim();
    if (!idTest || !description || !resultatAttendu) continue;

    if (idsExistants.has(idTest)) {
      ignoresDoublons++;
      continue;
    }
    idsExistants.add(idTest);

    nouvellesLignes.push([
      idTest,
      String(t.Module_SAP || "").trim(),
      resultatAttendu,
      String(t.Criticite || "Moyenne").trim(),
      description,
      String(t.Donnee_Entree_Mock || "").trim(),
      String(t.Date || dateDuJour).trim(),
      "A_TESTER"
    ]);
  }

  if (nouvellesLignes.length === 0) {
    return `Aucun nouveau cas importé (${ignoresDoublons} doublon(s) ignoré(s) ou entrées incomplètes).`;
  }

  const premiereLigneVide = feuilleSource.getLastRow() + 1;
  feuilleSource
    .getRange(premiereLigneVide, 1, nouvellesLignes.length, NB_COLONNES_CAMPAGNE)
    .setValues(nouvellesLignes.map((l) => l.map(neutraliser)));

  const suffixeDoublons = ignoresDoublons > 0 ? ` (${ignoresDoublons} doublon(s) ignoré(s))` : "";
  return `${nouvellesLignes.length} cas de test(s) importé(s) avec statut A_TESTER${suffixeDoublons} !`;
}