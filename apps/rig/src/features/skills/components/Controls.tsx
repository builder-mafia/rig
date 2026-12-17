import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { toast } from 'sonner';
import { api } from '../api';
import { useText } from '@/lib/translations';

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden='true'
      className={'icon icon-' + name}
      style={{
        width: size,
        height: size,
        backgroundImage: 'url(/rig/' + name + '.svg)',
      }}
    />
  );
}
export function KeyButton({
  icon,
  label,
  ...props
}: { icon: string; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className='key'
      type='button'
      title={label}
      aria-label={label}
      {...props}
    >
      <Icon name={icon} />
    </button>
  );
}
export function Notice({
  children,
  success = true,
}: {
  children: ReactNode;
  success?: boolean;
}) {
  return (
    <div className='notice' role='status'>
      {success && (
        <span className='success'>
          <Icon name='success-check' size={16} />
        </span>
      )}
      {children}
    </div>
  );
}
export function notify(message: string, success = true) {
  toast.custom(() => <Notice success={success}>{message}</Notice>, {
    duration: success ? 2400 : 4400,
    dismissible: false,
  });
}
export function External({
  url,
  children,
}: {
  url: string;
  children: ReactNode;
}) {
  const t = useText();
  return (
    <button
      className='external'
      onClick={() =>
        void api
          .link(url)
          .catch(() =>
            notify(t('링크를 열지 못했어요.', 'Could not open link.'), false),
          )
      }
    >
      {children}
      <Icon name='external' size={14} />
    </button>
  );
}
export function Message({
  children,
  retry,
}: {
  children: ReactNode;
  retry?: () => void;
}) {
  const t = useText();
  return (
    <div className='message' role='status'>
      {children}
      {retry && <button onClick={retry}>{t('다시 시도', 'Try again')}</button>}
    </div>
  );
}
