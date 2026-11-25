import { Avatar, ShellBar } from '@ui5/webcomponents-react';
import de from '@tpw/shared/src/i18n/de.json';

function t(key: string): string {
  const parts = key.split('.');
  let obj: unknown = de;
  for (const part of parts) {
    if (typeof obj !== 'object' || obj === null) return key;
    obj = (obj as Record<string, unknown>)[part];
  }
  return typeof obj === 'string' ? obj : key;
}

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
