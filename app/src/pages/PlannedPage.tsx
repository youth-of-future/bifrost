import { Link } from "react-router-dom";
import { Hammer } from "lucide-react";
import type { NavItem } from "../layouts/navigation";

/** A clearly-labelled placeholder for a page scoped to a later phase - never presented as working
 * functionality. */
export function PlannedPage({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <div className="ap-page">
      <div className="ap-page__header">
        <h1 className="ap-page__title">{item.title}</h1>
        <p className="ap-page__lede">{item.planned?.description}</p>
      </div>
      <div className="ap-panel ap-planned">
        <span className="ap-planned__icon" aria-hidden="true">
          <Icon size={24} />
        </span>
        <div className="ap-planned__body">
          <p className="ap-planned__tag">
            <Hammer size={14} aria-hidden="true" /> Planned for {item.planned?.phase ?? "a later phase"}
          </p>
          <p className="ap-planned__title">This section has not been built yet</p>
          <p className="ap-planned__text">
            It appears in the navigation so the planned structure is visible. Nothing on this page works yet, and no data is
            collected here. Each phase starts only once it is authorised.
          </p>
          <Link to="/programmes" className="ap-panel__cta">
            Explore programmes instead
          </Link>
        </div>
      </div>
    </div>
  );
}
