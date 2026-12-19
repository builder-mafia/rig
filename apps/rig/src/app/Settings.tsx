import * as Dialog from '@radix-ui/react-dialog';
import { useContext, useState } from 'react';
import { Language, type Locale, setLocale, useText } from '@/lib/translations';

export function Settings() {
  const t = useText();
  const language = useContext(Language);
  const [failed, setFailed] = useState(false);
  function choose(locale: Locale) {
    try {
      setLocale(locale);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  const label = t('설정', 'Settings');
  return (
    <Dialog.Root onOpenChange={() => setFailed(false)}>
      <Dialog.Trigger className='settings-trigger'>{label}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className='veil' />
        <Dialog.Content
          className='dialog settings'
          aria-describedby={undefined}
        >
          <Dialog.Title>{label}</Dialog.Title>
          <div className='settings-row'>
            <span id='language-label'>{t('언어', 'Language')}</span>
            <fieldset
              className='language-choice'
              aria-labelledby='language-label'
            >
              {(['ko', 'en'] as const).map(locale => (
                <button
                  key={locale}
                  lang={locale}
                  type='button'
                  aria-pressed={language === locale}
                  onClick={() => choose(locale)}
                >
                  {locale === 'ko' ? '한국어' : 'English'}
                </button>
              ))}
            </fieldset>
          </div>
          {failed && (
            <p role='alert'>
              {t(
                '언어 설정을 저장하지 못했어요.',
                'Couldn’t save the language preference.',
              )}
            </p>
          )}
          <div className='buttons'>
            <Dialog.Close>{t('닫기', 'Close')}</Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
