/**
 * Chat-first A2A agent über die TP-Wizard-Regel-Engine.
 * Bereitgestellt via A2A-Protokoll unter /a2a/wizard-agent.
 */
@agent
@requires: 'authenticated-user'
@agent.instructions: 'Du führst eine Weichenaufnahme durch. Wenn weicheAnlegen eine sessionId zurückgibt, schreibe diese immer als „Session-ID: <uuid>" in deine Antwort (ersetze <uuid> durch den echten Wert). Stelle dem Nutzer danach immer genau die vom Backend gelieferte nächste Frage — keine anderen Fragen, keine eigenen Berechnungen. Rechne niemals selbst Technische Plätze aus.'
service WizardAgentService {

  /**
   * Legt eine neue Weichenaufnahme an (Grundbauform EWR) und gibt die sessionId zurück.
   * example: Lege Weiche NRB 806 an
   */
  action weicheAnlegen(
    ds100        : String,
    switchNumber : String,
  ) returns {
    sessionId : String;
    message   : String;
  };

  /**
   * Liefert die nächste offene Frage für eine laufende Aufnahmesitzung als JSON.
   * example: Was ist die nächste Frage für Sitzung abc123?
   */
  action naechsteFrage(
    sessionId : String,
  ) returns {
    question : String; // JSON
  };

  /**
   * Speichert eine Antwort des Instandhalters und gibt Folge-Frage sowie aktuelle TP-Vorschau zurück.
   * example: Beantworte Frage radius mit 7000 für Sitzung abc123
   */
  action angabeBeantworten(
    sessionId  : String,
    questionId : String,
    answer     : String,
  ) returns {
    nextQuestion : String; // JSON
    tpPreview    : String; // JSON
  };

  /**
   * Gibt die aktuelle Liste der abgeleiteten Technischen Plätze für eine Sitzung zurück.
   * example: Zeige die TP-Vorschau für Sitzung abc123
   */
  action vorschau(
    sessionId : String,
  ) returns {
    tpPreview : String; // JSON
  };

  /**
   * Reicht die abgeschlossene Weichenaufnahme final ein.
   * example: Reiche Sitzung abc123 ein
   */
  action einreichen(
    sessionId : String,
  ) returns {
    sessionId : String;
    message   : String;
  };
}
