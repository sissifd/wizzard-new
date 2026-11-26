@requires: 'authenticated-user'
service ApproveService @(path: '/approve') {

  function listPendingSessions() returns String;

  function pruefeVollstaendigkeit(sessionId : String) returns {
    vollstaendig    : Boolean;
    fehlendePflicht : String; // JSON: array of {id, frage, bereich}
  };

  action approve(sessionId : String) returns {
    sessionId : String;
    created   : String; // JSON array
    failed    : String; // JSON array
    openFields: String; // JSON array
  };

  action reject(sessionId : String, reviewComment : String) returns {
    sessionId     : String;
    status        : String;
    reviewComment : String;
  };

  action updateAnswer(
    sessionId  : String,
    questionId : String,
    answer     : String,
    source     : String
  ) returns {
    sessionId  : String;
    questionId : String;
    tpPreview  : String; // JSON array of DerivedTP
  };

  action askAssistant(sessionId : String, question : String) returns {
    answer : String;
    source : String;
  };
}
