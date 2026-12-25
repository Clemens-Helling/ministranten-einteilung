import { OPEN_LABEL, type OpenKind } from '../logic/service';

/** Umschalter "Freiwillige vor" / "Alle"; erneutes Antippen hebt die Auswahl auf. */
export function OpenButtons({ active, onToggle }: { active: OpenKind | null; onToggle: (kind: OpenKind) => void }) {
  return (
    <>
      {(['freiwillige', 'alle'] as const).map((kind) => (
        <button key={kind} type="button" aria-pressed={active === kind}
          className={`btn btn-sm ${active === kind ? 'btn-primary' : 'btn-secondary'}`}
          onClick={(e) => { e.stopPropagation(); onToggle(kind); }}>{OPEN_LABEL[kind]}</button>
      ))}
    </>
  );
}
