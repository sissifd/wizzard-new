import { useState } from 'react';
import { Button, Input } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import { t } from '@tpw/shared/src/i18n/index';
import '@ui5/webcomponents-icons/dist/microphone.js';
import '@ui5/webcomponents-icons/dist/paper-plane.js';

interface ChatInputProps {
  placeholder: string;
  onSend: (value: string) => void;
  disabled?: boolean;
}

export default function ChatInput({ placeholder, onSend, disabled = false }: ChatInputProps) {
  const [value, setValue] = useState('');

  const handleSend = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setValue('');
  };

  return (
    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
      <Button
        icon="microphone"
        design={ButtonDesign.Transparent}
        disabled
        accessibleName={t('common.speech')}
        tooltip={t('common.speech')}
      />
      <Input
        style={{ flex: 1 }}
        placeholder={placeholder}
        value={value}
        onInput={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if ((e as unknown as KeyboardEvent).key === 'Enter') handleSend();
        }}
        disabled={disabled}
      />
      <Button
        icon="paper-plane"
        design={ButtonDesign.Emphasized}
        accessibleName={t('common.send')}
        tooltip={t('common.send')}
        onClick={handleSend}
        disabled={disabled}
      />
    </div>
  );
}
