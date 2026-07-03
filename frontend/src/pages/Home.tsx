import { Link } from "react-router-dom";

export default function Home() {
  return (
    <div className="hero">
      <h1>Public Procurement Risk Monitor</h1>
      <p className="lead">
        Browse public contracts and see <em>why</em> each one was flagged. Every score the
        system produces explains itself — no black box.
      </p>
      <Link to="/contracts" className="btn">
        View contracts →
      </Link>
    </div>
  );
}
