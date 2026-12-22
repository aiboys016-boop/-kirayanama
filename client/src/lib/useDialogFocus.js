import { useEffect, useRef } from 'react';

/** Contain keyboard focus in a portal dialog, including its portaled selects. */
export function useDialogFocus(open, onClose) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const root = document.getElementById('root');
    const wasInert = root?.hasAttribute('inert');
    if (root && !root.contains(ref.current)) root.setAttribute('inert', '');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const selector = 'button:not(:disabled), input:not(:disabled):not([type="hidden"]), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]';
    const controls = () => [...(ref.current?.querySelectorAll(selector) || []), ...document.querySelectorAll('[role="listbox"] button:not(:disabled)')]
      .filter((node) => node.tabIndex >= 0 && !node.closest('[hidden]') && getComputedStyle(node).display !== 'none')
      .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    if (!ref.current?.contains(document.activeElement)) (controls()[0] || ref.current)?.focus();
    const keydown = (event) => {
      if (event.key === 'Escape') {
        // Escape first closes the select; a second Escape can close the dialog.
        if (!document.querySelector('[role="listbox"]')) { event.preventDefault(); closeRef.current?.(); }
      }
      if (event.key !== 'Tab') return;
      const nodes = controls();
      if (!nodes.length) { event.preventDefault(); ref.current?.focus(); return; }
      const index = nodes.indexOf(document.activeElement);
      if (event.shiftKey && index <= 0) { event.preventDefault(); nodes.at(-1).focus(); }
      else if (!event.shiftKey && (index === nodes.length - 1 || index < 0)) { event.preventDefault(); nodes[0].focus(); }
    };
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('keydown', keydown);
      document.body.style.overflow = prevOverflow;
      if (root && !wasInert) root.removeAttribute('inert');
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);
  return ref;
}
