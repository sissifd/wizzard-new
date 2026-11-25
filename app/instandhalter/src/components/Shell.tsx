import { Avatar, ShellBar } from '@ui5/webcomponents-react';
import { t } from '@tpw/shared/src/i18n/index';

export default function Shell() {
  return (
    <ShellBar
      primaryTitle={t('instandhalter.appTitle')}
      secondaryTitle={t('instandhalter.appSubtitle')}
      showNotifications
    >
      <Avatar slot="profile" initials="IH" colorScheme="Accent6" />
    </ShellBar>
  );
}
