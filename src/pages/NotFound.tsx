import { Link } from 'react-router-dom';
import { Dial } from '../components/ui';

export default function NotFound() {
  return (
    <section className="nf">
      <div className="wrap nf-in">
        <Dial score={100} band={{ id: 'off', label: 'Off course', color: 'var(--red)' }} size={120} />
        <div>
          <div className="label red">90° · Off course</div>
          <h1 className="display nf-h">This page isn’t on the route.</h1>
          <p className="lede">The address you followed doesn’t lead anywhere on GOALDRIFT. If it was an agent, it may not be in the registry.</p>
          <div className="nf-cta">
            <Link to="/" className="btn btn-solid">
              Back to the start
            </Link>
            <Link to="/registry" className="btn">
              Registry
            </Link>
            <Link to="/investigate" className="btn">
              Investigate a CA
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
