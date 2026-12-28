# Mini Tour de Contrôle de Campagne de Tests (PoC)

Prototype de suivi de campagnes de tests (inspiré du contexte Supply Chain / SAP) combinant :
- **Google Sheets + Apps Script + Importation JSON** (`apps-script/Button.gs`) : extraction automatique des tests en `FAIL` vers l'onglet `Resume_Echecs` et tableau de bord KPI.
- **Instructions / Skill IA** (`.github/skills/generation-cas-de-test/SKILL.md`) : cadrage de sortie JSON, sobriété en tokens et règles de sécurité (données fictives / anti-injection).

## Lien de démo
- Google Sheet : https://docs.google.com/spreadsheets/d/1kaDtV0fDovHQbBAPO43iMKbd1dLX295BxKnZK6ExZPE/edit?usp=sharing