import { Avatar, ShellBar } from '@ui5/webcomponents-react';
import { t } from '@tpw/shared/src/i18n/index';

export default function App() {
  return (
    <ShellBar
      primaryTitle={t('approver.appTitle')}
      secondaryTitle={t('approver.appSubtitle')}
      showNotifications
    >
      <Avatar slot="profile" initials="TH" colorScheme="Accent3" />
    </ShellBar>
  );
}
