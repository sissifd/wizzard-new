export type AnswerType = 'Menge' | 'Zahl' | 'Text' | 'JaNein' | 'Auswahl' | 'Einbauorte';

export interface Question {
  id: string;
  area: string;
  areaName: string;
  text: string;
  answerType: AnswerType;
  options: string[];
  required: boolean;
  isAutomatic: boolean;
  erlaeuterung: string | null;
}

export interface TP {
  tpKey: string;
  posNr: string;
  tpLabel: string;
  area: string;
  level: number;
  parentTpKey: string | null;
  isAutomatic: boolean;
  planergruppe: string;
  klassen: string;
  regel: number | null;
  muster: string;
}

export interface SessionRow {
  sessionId: string;
  ds100: string;
  switchNumber: string;
  basicForm: string;
  status: string;
  derivedTPCount: number;
  createdAt: string;
  submittedAt: string | null;
  approvedAt: string | null;
  reviewComment: string | null;
  createdBy: string;
}

export type Phase = 'new' | 'interview' | 'ready' | 'submitted';

export interface TreeNode {
  tp: TP;
  children: TreeNode[];
}

export interface SessionAnswer {
  questionId: string;
  questionText: string;
  area: string;
  answer: string;
  source: string;
  herkunft: string;
  beleg: string | null;
  agentProposal: string | null;
}

export interface Vollstaendigkeit {
  vollstaendig: boolean;
  fehlendePflicht: { id: string; frage: string; bereich: string }[];
}

export interface ApproveResult {
  sessionId: string;
  created: string[];
  failed: { tpKey: string; error: string }[];
}

export interface ExplainResult {
  tpKey: string;
  regel: string;
  bedingungen: string;
  ergebnis: string;
  klaerung: string | null;
}
