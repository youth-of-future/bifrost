import { Link } from "react-router-dom";
import { useExplorerData } from "../hooks/useExplorerData";
import { catalogueStats } from "../data/catalogue";
import { formatIsoDate } from "../data/dates";
import { BifrostMark } from "../components/brand/BifrostMark";

/** About Bifrost (AP-09.1): what the product is, what it does not do, the research scope, keyboard shortcuts and
 * credits. Every figure comes from the loaded catalogue; nothing here is hard-coded research. */
export function AboutBifrost() {
  const state = useExplorerData();
  const stats = state.status === "ready" ? catalogueStats(state.data) : null;
  const rc = state.status === "ready" ? state.data.researchCoverage : undefined;
  return (
    <div className="ap-page ap-about">
      <div className="ap-page__header ap-about__header">
        <BifrostMark size={56} className="ap-about__mark" />
        <div>
          <h1 className="ap-page__title">About Bifrost</h1>
          <p className="ap-page__lede">Bridge to your future. A private planner for researched postgraduate programmes, scholarship schemes and deadlines.</p>
        </div>
      </div>

      <section className="ap-panel" aria-labelledby="about-what">
        <h2 id="about-what" className="ap-panel__title">
          What Bifrost is
        </h2>
        <div className="ap-prose">
          <p>
            Bifrost brings a researched catalogue of postgraduate programmes and the scholarship schemes linked to them together with your own
            planning: a shortlist, applications, documents, referees, tasks and finances. Each catalogue fact keeps a link to the official source it came
            from, and gaps are shown as gaps.
          </p>
          <p>
            The name comes from the bridge in Norse myth that joins two worlds. Here it stands for the way from where you are now to where you want to
            study. Bifrost is an independent project with no connection to any company, university or product that uses the same or a similar name.
          </p>
        </div>
      </section>

      <section className="ap-panel" aria-labelledby="about-not">
        <h2 id="about-not" className="ap-panel__title">
          What it does not do
        </h2>
        <ul className="ap-prose ap-about__list">
          <li>It does not decide whether you are eligible, admitted or funded. Research depth is not an eligibility assessment.</li>
          <li>It has no accounts, no server, no analytics and no tracking. Your planner is saved only in this browser, and nothing is sent anywhere.</li>
          <li>It does not submit applications, contact universities or make payments.</li>
          <li>It does not convert credits or grades between systems, and it never turns an unknown value into zero.</li>
        </ul>
      </section>

      <section className="ap-panel" aria-labelledby="about-scope">
        <h2 id="about-scope" className="ap-panel__title">
          Research scope
        </h2>
        {stats ? (
          <dl className="ap-kv">
            <div className="ap-kv__row">
              <dt>Bifrost version</dt>
              <dd className="num">{__APP_VERSION__}</dd>
            </div>
            <div className="ap-kv__row">
              <dt>Catalogue snapshot</dt>
              <dd>{state.status === "ready" ? formatIsoDate(state.data.snapshotDate) : ""}</dd>
            </div>
            <div className="ap-kv__row">
              <dt>Programmes catalogued</dt>
              <dd className="num">{stats.programmes}</dd>
            </div>
            <div className="ap-kv__row">
              <dt>Programmes researched in depth</dt>
              <dd className="num">
                {stats.researchedInDepth} of {stats.programmes}
              </dd>
            </div>
            <div className="ap-kv__row">
              <dt>Scholarship schemes</dt>
              <dd className="num">{stats.scholarships ?? "Not in this snapshot"}</dd>
            </div>
            <div className="ap-kv__row">
              <dt>Study destinations</dt>
              <dd className="num">{stats.countries}</dd>
            </div>
            {rc && (
              <div className="ap-kv__row">
                <dt>Programmes with research detail</dt>
                <dd className="num">
                  {rc.programmesWithResearch} of {stats.programmes}
                </dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="ap-muted-line">The catalogue is loading.</p>
        )}
        <p className="ap-panel__note">
          The catalogue is a snapshot, not a live feed: check the official page before acting on any date, fee or requirement. A programme without research
          detail is a research gap, not a negative finding. See <Link to="/research">Research and sports evidence</Link> and{" "}
          <Link to="/settings/data">Data &amp; privacy</Link>.
        </p>
      </section>

      <section className="ap-panel" aria-labelledby="about-keys">
        <h2 id="about-keys" className="ap-panel__title">
          Keyboard shortcuts
        </h2>
        <dl className="ap-kv">
          <div className="ap-kv__row">
            <dt>Search everything</dt>
            <dd>
              <kbd className="ap-kbd">Ctrl</kbd> <kbd className="ap-kbd">K</kbd> (<kbd className="ap-kbd">⌘</kbd> <kbd className="ap-kbd">K</kbd> on a Mac), or{" "}
              <kbd className="ap-kbd">/</kbd>
            </dd>
          </div>
          <div className="ap-kv__row">
            <dt>Move through results</dt>
            <dd>
              <kbd className="ap-kbd">↑</kbd> <kbd className="ap-kbd">↓</kbd>, then <kbd className="ap-kbd">Enter</kbd>
            </dd>
          </div>
          <div className="ap-kv__row">
            <dt>Skip to the page content</dt>
            <dd>
              <kbd className="ap-kbd">Tab</kbd> once after the page loads
            </dd>
          </div>
        </dl>
      </section>

      <section className="ap-panel" aria-labelledby="about-credits">
        <h2 id="about-credits" className="ap-panel__title">
          Credits
        </h2>
        <ul className="ap-prose ap-about__list">
          <li>Logo, symbol and illustrations: original artwork made for Bifrost.</li>
          <li>Type: Hanken Grotesk and Cormorant Garamond, both under the SIL Open Font Licence 1.1, served from this site.</li>
          <li>Icons: Lucide (ISC licence). Flags: country-flag-icons (MIT licence).</li>
          <li>
            Full licence texts for every bundled package are in <a href="./third-party-licenses.txt">third-party-licenses.txt</a>.
          </li>
        </ul>
      </section>
    </div>
  );
}
