import {
  DynamicPage,
  DynamicPageTitle,
  DynamicPageHeader,
  Label,
  MessageStrip,
  Tag,
  Tab,
  TabContainer,
  Text,
  Title,
} from '@ui5/webcomponents-react';
import TitleLevel from '@ui5/webcomponents/dist/types/TitleLevel.js';
import TagDesign from '@ui5/webcomponents/dist/types/TagDesign.js';
import MessageStripDesign from '@ui5/webcomponents/dist/types/MessageStripDesign.js';
import { t } from '@tpw/shared/src/i18n/index';
import { StatusTag } from '@tpw/shared/src/ui/StatusTag';
import type { UIStatus } from '@tpw/shared/src/ui/StatusTag';
import { rootKey } from '@tpw/shared/src/domain/tp';
import type { SessionRow, TP, SessionAnswer, Vollstaendigkeit } from '@tpw/shared/src/api/types';
import { formatDate, type Action } from '../state';
import SubheaderActions from './SubheaderActions';
import TpTab from './tabs/TpTab';
import AnswersTab from './tabs/AnswersTab';
import FertigmeldungTab from './tabs/FertigmeldungTab';
import HinweiseTab from './tabs/HinweiseTab';
import VerlaufTab from './tabs/VerlaufTab';

interface DetailHeaderProps {
  session: SessionRow;
  tps: TP[];
  prevTpKeys: Set<string>;
  answers: SessionAnswer[];
  vollstaendigkeit: Vollstaendigkeit | null;
  dispatch: React.Dispatch<Action>;
  onApprove: () => void;
  onAddTp: () => void;
  onReject: () => void;
  onToggleAssistant: () => void;
  /** Forwarded from FlexibleColumnLayout slot prop */
  slot?: string;
}

const kpiGrid: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
  gap: '16px 24px',
  alignItems: 'start',
};

const kpiItem: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
};

const tpCountStyle: React.CSSProperties = {
  fontSize: '20px',
  fontFamily: 'var(--sapFontBoldFamily)',
  color: 'var(--sapTextColor)',
  lineHeight: 1.2,
};

const tpSplitStyle: React.CSSProperties = {
  fontSize: '12px',
  color: 'var(--sapContent_LabelColor)',
};

export default function DetailHeader({
  session,
  tps,
  prevTpKeys,
  answers,
  vollstaendigkeit,
  dispatch,
  onApprove,
  onAddTp,
  onReject,
  onToggleAssistant,
  slot,
}: DetailHeaderProps) {
  const rk = rootKey(session.ds100, session.switchNumber);
  const title = t('instandhalter.switchTitle', {
    switchNumber: session.switchNumber,
    ds100: session.ds100,
  });
  const subheading = t('approver.subheading', {
    rootKey: rk,
    basicForm: session.basicForm,
    date: formatDate(session.submittedAt),
  });

  const aCount = tps.filter((tp) => tp.isAutomatic).length;
  const oCount = tps.length - aCount;

  const fehlende = vollstaendigkeit?.fehlendePflicht.length ?? 0;
  const pflichtangabenTag =
    fehlende === 0 ? (
      <Tag design={TagDesign.Positive}>{t('approver.mandatoryOk')}</Tag>
    ) : (
      <Tag design={TagDesign.Negative}>{t('approver.mandatoryMissing', { count: fehlende })}</Tag>
    );

  const unbestaetigte = answers.filter((a) => a.source === 'agent-default').length;
  const vorgabenTag =
    unbestaetigte === 0 ? (
      <Tag design={TagDesign.Positive}>{t('approver.defaultsOk')}</Tag>
    ) : (
      <Tag design={TagDesign.Critical}>{t('approver.defaultsOpen', { count: unbestaetigte })}</Tag>
    );

  // Increment 1: Fertigmeldung always not checked
  const fertigmeldungTag = (
    <Tag design={TagDesign.Critical}>{t('approver.docNotChecked')}</Tag>
  );

  // klaerung not stored in DerivedTP entity — count 0 for Increment 1
  const klaerungsTag = (
    <Tag design={TagDesign.Positive}>{t('approver.clarificationsNone')}</Tag>
  );

  return (
    <DynamicPage
      hidePinButton
      slot={slot}
      style={{ height: '100%' }}
      titleArea={
        <DynamicPageTitle
          heading={<Title level={TitleLevel.H3}>{title}</Title>}
          snappedHeading={<Title level={TitleLevel.H4}>{title}</Title>}
          actionsBar={
            <SubheaderActions
              status={session.status}
              onApprove={onApprove}
              onAddTp={onAddTp}
              onReject={onReject}
              onToggleAssistant={onToggleAssistant}
            />
          }
        />
      }
      headerArea={
        <DynamicPageHeader>
          <Text style={{ display: 'block', marginBottom: '16px', color: 'var(--sapContent_LabelColor)' }}>
            {subheading}
          </Text>
          <div style={kpiGrid}>
            <div style={kpiItem}>
              <Label>{t('approver.kpiStatus')}</Label>
              <StatusTag status={session.status as UIStatus} />
            </div>
            <div style={kpiItem}>
              <Label>{t('approver.kpiTps')}</Label>
              <span style={tpCountStyle}>{tps.length}</span>
              <span style={tpSplitStyle}>{t('approver.kpiTpsSplit', { a: aCount, o: oCount })}</span>
            </div>
            <div style={kpiItem}>
              <Label>{t('approver.kpiMandatory')}</Label>
              {pflichtangabenTag}
            </div>
            <div style={kpiItem}>
              <Label>{t('approver.kpiDefaults')}</Label>
              {vorgabenTag}
            </div>
            <div style={kpiItem}>
              <Label>{t('approver.kpiDocument')}</Label>
              {fertigmeldungTag}
            </div>
            <div style={kpiItem}>
              <Label>{t('approver.kpiClarifications')}</Label>
              {klaerungsTag}
            </div>
          </div>
        </DynamicPageHeader>
      }
    >
      {session.status === 'created' && (
        <MessageStrip
          design={MessageStripDesign.Positive}
          hideCloseButton
          style={{ margin: '0 16px 8px' }}
        >
          {t('approver.stripCreatedMock', {
            count: session.derivedTPCount,
            failed: 0,
          })}
        </MessageStrip>
      )}
      {/* spec §3.3 uses "open nach Reject" but the data model sets status to 'editing'
          when the session is returned for correction — same state, different terminology */}
      {session.status === 'editing' && session.reviewComment && (
        <MessageStrip
          design={MessageStripDesign.Negative}
          hideCloseButton
          style={{ margin: '0 16px 8px' }}
        >
          {t('approver.stripRejected', { comment: session.reviewComment })}
        </MessageStrip>
      )}
      <TabContainer>
        <Tab text={t('approver.tabTps', { count: tps.length })}>
          <TpTab
            tps={tps}
            ds100={session.ds100}
            switchNumber={session.switchNumber}
            prevTpKeys={prevTpKeys}
            sessionId={session.sessionId}
            dispatch={dispatch}
          />
        </Tab>
        <Tab
          text={
            (vollstaendigkeit?.fehlendePflicht.length ?? 0) > 0
              ? t('approver.tabAnswersOpen', {
                  count: answers.length,
                  open: vollstaendigkeit?.fehlendePflicht.length ?? 0,
                })
              : t('approver.tabAnswers', { count: answers.length })
          }
        >
          <AnswersTab
            answers={answers}
            vollstaendigkeit={vollstaendigkeit}
            sessionId={session.sessionId}
            sessionStatus={session.status}
            dispatch={dispatch}
          />
        </Tab>
        <Tab text={t('approver.tabDocument')}>
          <FertigmeldungTab />
        </Tab>
        <Tab text={t('approver.tabHints')}>
          <HinweiseTab
            answers={answers}
            sessionId={session.sessionId}
            dispatch={dispatch}
          />
        </Tab>
        <Tab text={t('approver.tabLog')}>
          <VerlaufTab session={session} />
        </Tab>
      </TabContainer>
    </DynamicPage>
  );
}
