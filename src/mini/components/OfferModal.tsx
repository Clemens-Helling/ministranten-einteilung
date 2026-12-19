import { Modal } from './Modal';
import { slotText } from '../lib/format';
import { useMini } from '../context';
import type { Dienst } from '../types';

/** "In die Tauschbörse": Dienst abgeben oder tauschen. */
export function OfferModal({ target, onClose, onDone }: { target: Dienst; onClose: () => void; onDone: () => void }) {
  const { swapCall } = useMini();

  async function choose(modus: 'abgeben' | 'tausch', text: string) {
    onClose();
    if (await swapCall('tb_offer', { p_gid: target.id, p_modus: modus }, text)) onDone();
  }

  return (
    <Modal title="In die Tauschbörse" subtitle={slotText(target)} onClose={onClose}>
      <div className="space-y-1">
        <button type="button" className="btn btn-primary btn-block"
          onClick={() => void choose('abgeben', 'Dein Dienst steht in der Tauschbörse. Wer kann, übernimmt ihn.')}>Dienst abgeben</button>
        <p className="hint">Wer kann, übernimmt deinen Dienst direkt.</p>
      </div>
      <div className="space-y-1">
        <button type="button" className="btn btn-secondary btn-block"
          onClick={() => void choose('tausch', 'Dein Dienst steht in der Tauschbörse. Du bekommst die Vorschläge unter „Tauschbörse“.')}>Gegen einen anderen Dienst tauschen</button>
        <p className="hint">Andere schlagen dir einen ihrer Dienste vor. Du entscheidest, ob du tauschst.</p>
      </div>
      <div className="flex justify-end">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Abbrechen</button>
      </div>
    </Modal>
  );
}
