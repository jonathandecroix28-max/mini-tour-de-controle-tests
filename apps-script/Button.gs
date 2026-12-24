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

  const entetes = donnees[0];
  const lignesEchecs = [entetes];

  for (let i = 1; i < donnees.length; i++) {
    const statut = String(donnees[i][2]).trim().toUpperCase();
    if (statut === "FAIL") {
      lignesEchecs.push(donnees[i]);
    }
  }

  let feuilleResume = ss.getSheetByName("Resume_Echecs");
  if (!feuilleResume) {
    feuilleResume = ss.insertSheet("Resume_Echecs");
  } else {
    feuilleResume.clear();
  }

  feuilleResume
    .getRange(1, 1, lignesEchecs.length, entetes.length)
    .setValues(lignesEchecs);

  feuilleResume.getRange(1, 1, 1, entetes.length).setFontWeight("bold");
  feuilleResume.autoResizeColumns(1, entetes.length);

  const nbEchecs = lignesEchecs.length - 1;
  SpreadsheetApp.getUi().alert(
    "Résumé généré !\n" + nbEchecs + " test(s) en FAIL extrait(s) dans l'onglet 'Resume_Echecs'."
  );
}