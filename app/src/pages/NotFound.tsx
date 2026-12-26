import { Link, useLocation } from "react-router-dom";
import { Compass } from "lucide-react";

/** Catch-all route: unknown hash paths used to render a blank page. */
export function NotFound() {
  const location = useLocation();
  return (
    <div className="ap-page">
      <div className="ap-panel ap-notfound">
        <span className="ap-notfound__icon" aria-hidden="true">
          <Compass size={28} />
        </span>
        <h1 className="ap-page__title">Page not found</h1>
        <p className="ap-page__lede">
          There is no page at <code className="ap-code">{location.pathname}</code>. It may have moved, or the link may be
          mistyped.
        </p>
        <div className="ap-notfound__actions">
          <Link to="/" className="ap-btn ap-btn--primary ap-btn--md">
            Go to Overview
          </Link>
          <Link to="/programmes" className="ap-btn ap-btn--secondary ap-btn--md">
            Explore programmes
          </Link>
        </div>
      </div>
    </div>
  );
}
