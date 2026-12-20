import type { ReactNode } from 'react';

interface ModalShellProps {
  title: string;
  titleId: string;
  onClose: () => void;
  children: ReactNode;
  /** Tailwind max-width class, e.g. "max-w-md". */
  widthClass?: string;
}

/** Same overlay + dialog look as the expense form dialog. */
export default function ModalShell({ title, titleId, onClose, children, widthClass = 'max-w-md' }: ModalShellProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby={titleId} className={`my-8 w-full ${widthClass} rounded-xl bg-white p-5 shadow-xl sm:p-7`}>
        <div className="mb-5 flex items-center justify-between">
          <h2 id={titleId} className="text-lg font-semibold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} className="text-sm text-slate-500 hover:text-slate-800">Close</button>
        </div>
        {children}
      </section>
    </div>
  );
}