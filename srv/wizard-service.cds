using { tp.wizard as wizard } from '../db/schema';

@(requires: 'authenticated-user')
service WizardService @(path: '/wizard') {

  // Read-only reference data (Regelwerk-Katalog)
  @readonly entity Eingaben     as projection on wizard.Eingaben;
  @readonly entity Regeln       as projection on wizard.Regeln;
  @readonly entity ForlaPlaetze as projection on wizard.ForlaPlaetze;

  // Sessions — scoped to the requesting user's own sessions (createdBy = JWT subject)
  @readonly
  @(restrict: [{ grant: 'READ', to: 'authenticated-user', where: 'createdBy = $user' }])
  entity Sessions as projection on wizard.WizardSession;

  // SessionAnswers and DerivedTPs — readable by all authenticated users (no role filter)
  @readonly entity SessionAnswers as projection on wizard.SessionAnswer;

  // DerivedTPs — read-only snapshot of the TP structure
  @readonly entity DerivedTPs as projection on wizard.DerivedTP;

  // ── Anlage-Flow: create, answer, preview, submit ───────────────────────────

  action createSession(
    ds100         : String,
    switchNumber  : String,
    basicForm     : String,
    fertigmeldung : String
  ) returns {
    sessionId    : String;
    message      : String;
  };

  @requires: 'authenticated-user'
  action submitAnswer(
    sessionId    : String,
    questionId   : String,
    answer       : String,
    source       : String   // auto|agent-default|human-confirmed|human-corrected
  ) returns {
    sessionId    : String;
    nextQuestion : String; // JSON
    tpPreview    : String; // JSON
  };

  @requires: 'authenticated-user'
  action submitSession(
    sessionId    : String
  ) returns {
    sessionId    : String;
    message      : String;
  };

  @requires: 'authenticated-user'
  action bulkSubmitWithDefaults(
    sessionId    : String
  ) returns {
    sessionId      : String;
    defaultedCount : Integer;
    status         : String;
    message        : String;
  };

  function getSmartDefaults(basicForm : String) returns String; // JSON array
  function getNextQuestion(sessionId : String)  returns String; // JSON
  function getTPPreview(sessionId    : String)  returns String; // JSON
  function getOpenFields(sessionId   : String)  returns String; // JSON
  function optionaleTPs(sessionId    : String)  returns String; // JSON: DerivedTP[] where isAutomatic=false
  function erklaereTP(sessionId : String, tpKey : String) returns {
    tpKey        : String;
    regel        : String; // rule number or label
    bedingungen  : String; // JSON: array of condition descriptions
    ergebnis     : String; // 'abgeleitet'
    klaerung     : String; // fachliche Klärung aus Regeln.klaerung (null wenn keine)
  };
}
