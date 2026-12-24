import { useCallback, useRef, useState } from 'react';

type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
};

export function useConfirmDialog() {
  const [request, setRequest] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((accepted: boolean) => void) | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => {
    resolver.current = resolve;
    setRequest(options);
  }), []);

  const settle = (accepted: boolean) => {
    resolver.current?.(accepted);
    resolver.current = null;
    setRequest(null);
  };

  const dialog = request ? (
    <div className="fapreski-confirm-backdrop" role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget) settle(false);
    }}>
      <section className="fapreski-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="fapreski-confirm-title" aria-describedby="fapreski-confirm-message">
        <h2 id="fapreski-confirm-title">{request.title}</h2>
        <p id="fapreski-confirm-message">{request.message}</p>
        <div className="fapreski-confirm-actions">
          <button type="button" className="fapreski-confirm-cancel" onClick={() => settle(false)}>Cancel</button>
          <button type="button" className={request.destructive === false ? 'fapreski-confirm-primary' : 'fapreski-confirm-delete'} onClick={() => settle(true)}>{request.confirmLabel || 'Delete'}</button>
        </div>
      </section>
    </div>
  ) : null;

  return { confirm, dialog };
}
