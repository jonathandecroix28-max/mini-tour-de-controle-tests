const IDX_STATUT = 7;
const IDX_CRITICITE = 3;
const NB_COLONNES_CAMPAGNE = 8;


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

  feuilleResume.getRange(1, 1, lignesEchecs.length, entetes.length).setValues(lignesEchecs);
  feuilleResume.getRange(1, 1, 1, entetes.length).setFontWeight("bold");
  feuilleResume.autoResizeColumns(1, entetes.length);

  const nbFails = lignesEchecs.length - 1;
  const message =
    `Résumé mis à jour !\n` +
    `• Total FAIL extraits : ${nbFails}\n` +
    `• Dont CRITIQUE : ${nbCritiques}\n` +
    `• Tests BLOCKED (hors FAIL) : ${nbBlocked}`;

  SpreadsheetApp.getUi().alert(message);

  // Optionnel : alerte email automatique s'il y a au moins 1 FAIL Critique
  // if (nbCritiques > 0) {
  //   const destinataire = Session.getActiveUser().getEmail();
  //   MailApp.sendEmail({
  //     to: destinataire,
  //     subject: `[QA ALERTE] ${nbCritiques} test(s) FAIL Critique(s)`,
  //     body: `${message}\n\nVoir l'onglet Resume_Echecs : ${ss.getUrl()}`
  //   });
  // }
}


function ouvrirImportFichierJSON() {
  const html = HtmlService.createHtmlOutput(`
    <div style="font-family: Arial, sans-serif; padding: 12px;">
      <p style="margin-top: 0;">Sélectionne un fichier <b>.json</b> généré par l'IA :</p>
      <input type="file" id="jsonFile" accept=".json,application/json" style="margin-bottom: 12px;" /><br>
      <button onclick="importer()" style="padding: 8px 14px; cursor: pointer;">Importer dans Campagne_Tests</button>
      <p id="status" style="margin-top: 12px; font-size: 13px;"></p>
    </div>
    <script>
      function importer() {
        const input = document.getElementById('jsonFile');
        const status = document.getElementById('status');
        if (!input.files.length) {
          status.textContent = "Choisis d'abord un fichier .json.";
          return;
        }
        const reader = new FileReader();
        reader.onload = function(e) {
          status.textContent = "Import en cours...";
          google.script.run
            .withSuccessHandler(function(msg) {
              status.style.color = "green";
              status.textContent = msg;
            })
            .withFailureHandler(function(err) {
              status.style.color = "red";
              status.textContent = "Erreur : " + err.message;
            })
            .traiterContenuJSON(e.target.result);
        };
        reader.readAsText(input.files[0]);
      }
    </script>
  `)
    .setWidth(360)
    .setHeight(190);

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
    "Type",
    "Criticite",
    "Description_Scenario",
    "Donnee_Entree_Mock",
    "Date",
    "Statut"
  ];

  const h1 = String(feuilleSource.getRange("H1").getValue() || "").trim();
  if (feuilleSource.getLastRow() === 0) {
    feuilleSource.getRange(1, 1, 1, NB_COLONNES_CAMPAGNE).setValues([entetesAttendues]);
    feuilleSource.getRange(1, 1, 1, NB_COLONNES_CAMPAGNE).setFontWeight("bold");
  } else if (h1 !== "Statut") {
    feuilleSource.getRange("H1").setValue("Statut").setFontWeight("bold");
  }

  const nouvellesLignes = casDeTests.map((t) => [
    t.ID_Test || "",
    t.Module_SAP || "",
    t.Type || "",
    t.Criticite || "Moyenne",
    t.Description_Scenario || "",
    t.Donnee_Entree_Mock || "",
    t.Date || new Date().toISOString().slice(0, 10),
    "A_TESTER"
  ]);

  const premiereLigneVide = feuilleSource.getLastRow() + 1;
  feuilleSource
    .getRange(premiereLigneVide, 1, nouvellesLignes.length, NB_COLONNES_CAMPAGNE)
    .setValues(nouvellesLignes);

  return `${nouvellesLignes.length} cas de test(s) importé(s) avec statut A_TESTER !`;
}