import { Mark } from './Logo';
import { fmtScore } from '../lib/format';

/** The Verified On-Goal badge as it will embed. In preview mode it is visibly a preview. */
export function Badge({ name, score, preview }: { name: string; score: number | null; preview?: boolean }) {
  return (
    <div className={`gbadge ${preview ? 'preview' : ''}`}>
      <Mark size={22} angle={Math.max(4, Math.min(80, (score ?? 0) * 0.9))} />
      <div className="gbadge-t">
        <span className="gbadge-k">Verified On-Goal</span>
        <span className="gbadge-n">
          {name} · drift {fmtScore(score)}
        </span>
      </div>
      <span className="gbadge-g">GOALDRIFT</span>
      {preview && <span className="gbadge-p">Preview</span>}
    </div>
  );
}
