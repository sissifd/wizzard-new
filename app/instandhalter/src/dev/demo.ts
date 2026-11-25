import type { Dispatch } from 'react';
import { WizardApi } from '@tpw/shared/src/api/client';
import { newSuffixes } from '@tpw/shared/src/domain/tp';
import { t } from '@tpw/shared/src/i18n/index';
import type { AppState, AppAction } from '../state';

/**
 * Golden answers for NI/2006/EWR → 25 TPs.
 * Derived from Regelwerk/csv/GoldenEingaben.csv (NI_W2006 entries) plus
 * the Einbauorte questions that the backend asks but are always empty for this case.
 *
 * Note: conditional questions not reached with hz_bauart=0 (no moving Herzstück)
 * and zgv_zp=0 are intentionally omitted; the while-loop breaks when backend
 * returns nextQuestion=null, so unused answers are never submitted.
 */
const GOLDEN_ANSWER_MAP: Map<string, string> = new Map([
  // Grunddaten
  ['radius', '190'],
  ['rueckbaustatus', '0'],
  ['stw_bauform', 'SETEDBRU'],
  // Zungenvorrichtung
  ['zgv_ve', '1'],
  ['zgv_vsfa', 'Nein'],
  ['zgv_fwip', 'Nein'],
  ['zgv_rhs', 'Nein'],
  ['zgv_ri', 'Nein'],
  ['zgv_zp', '0'],
  ['zgv_zp_vsfa', 'Nein'],
  ['zgv_zpr', '0'],
  ['zgv_zr', '3'],
  ['zgv_hv', '0'],
  ['zgv_dv', '0'],
  // Herzstück
  ['hz_bauart', '0'],
  ['hz_nh', '0'],
  ['hz_ve', '0'],
  ['hz_vsfa', 'Nein'],
  ['hz_zr', '0'],
  ['hz_hv', '0'],
  ['hz_beweglich', 'Nein'],
  // Radlenker / RSA
  ['rsa', '0'],
  // Antrieb
  ['antrieb_art', 'elektromechanisch'],
  ['zgv_wa', '1'],
  ['zgv_ueg', 'Nein'],
  ['zgv_prss', 'Nein'],
  ['hz_wa', '0'],
  ['hz_ueg', 'Nein'],
  // Weichensignal
  ['wsig', '1'],
  ['wsig_lp', '0'],
  // Weichensteuerung/-überwachung
  ['siwes', 'Nein'],
  ['wue', 'Nein'],
  // Einbauorte (alle leer = keine)
  ['gleis_orte', ''],
  ['pr_orte', ''],
  ['pr_sh0', ''],
  ['pr_sh2', ''],
  ['hav_orte', ''],
  ['iso_orte', ''],
  // Weichenheizung
  ['heizung', 'EEH'],
]);

export async function playGoldenDemo(
  sessionId: string,
  dispatch: Dispatch<AppAction>,
  state: AppState,
): Promise<void> {
  let currentTps = state.tps;

  // Use the question already in state (from createSession) as the starting point.
  let currentQuestion = state.question;

  // If state has no current question, fetch from backend.
  if (currentQuestion === null) {
    currentQuestion = await WizardApi.getNextQuestion(sessionId);
  }

  while (currentQuestion !== null) {
    const answer = GOLDEN_ANSWER_MAP.get(currentQuestion.id);
    if (answer === undefined) {
      throw new Error(`No golden answer for question: ${currentQuestion.id}`);
    }

    const { nextQuestion, tpPreview } = await WizardApi.submitAnswer(
      sessionId,
      currentQuestion.id,
      answer,
      'agent-default',
    );

    const openFields = await WizardApi.getOpenFields(sessionId);

    const newSuffs = newSuffixes(currentTps, tpPreview);
    let ackText: string;
    if (newSuffs.length === 0) {
      ackText = t('instandhalter.ackNone');
    } else if (newSuffs.length === 1) {
      ackText = t('instandhalter.ackNewOne', { list: newSuffs[0] });
    } else {
      const displayList =
        newSuffs.slice(0, 4).join(', ') + (newSuffs.length > 4 ? '…' : '');
      ackText = t('instandhalter.ackNew', { count: newSuffs.length, list: displayList });
    }

    const userText =
      currentQuestion.answerType === 'Einbauorte'
        ? answer === ''
          ? t('common.none')
          : answer.split(';').join(', ')
        : answer;

    dispatch({
      type: 'ANSWERED',
      payload: {
        tps: tpPreview,
        question: nextQuestion,
        openFields,
        userText,
        ackText,
        isDefault: true,
      },
    });

    if (nextQuestion === null) {
      dispatch({
        type: 'ADD_MSG',
        payload: {
          kind: 'done',
          text: t('instandhalter.done', { count: tpPreview.length }),
        },
      });
      break;
    }

    currentTps = tpPreview;
    currentQuestion = nextQuestion;
  }
}
