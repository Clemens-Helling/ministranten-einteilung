/* React-managed application chrome and data tables. The existing Supabase
   workflows remain in the classic app script and are called from this UI. */
(function () {
  const h = React.createElement;
  const navItems = [
    ["dashboard", "Übersicht", "Start", "home"],
    ["messdiener", "Messdiener", "Minis", "users"],
    ["gottesdienste", "Gottesdienste", "Messen", "calendar"],
    ["einteilung", "Einteilung", "Planen", "checklist"],
    ["anwesenheit", "Anwesenheit", "Dabei", "check"],
    ["vorlagen", "Vorlagen", "Vorlagen", "layout"],
    ["export", "Export", "Export", "export"],
  ];
  const paths = {
    home: '<rect x="3.5" y="3.5" width="7" height="8" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="5" rx="1.5"/><rect x="13.5" y="11.5" width="7" height="9" rx="1.5"/><rect x="3.5" y="14.5" width="7" height="6" rx="1.5"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16.5 5.2a3.1 3.1 0 0 1 0 5.6M18 14c2 .6 3.5 2.3 3.5 5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    checklist: '<path d="M10 6.5h10M10 12h10M10 17.5h10"/><path d="m3.5 6.5 1.3 1.3 2.4-2.6M3.5 12l1.3 1.3 2.4-2.6M3.5 17.5l1.3 1.3 2.4-2.6"/>',
    layout: '<rect x="3.5" y="4" width="17" height="6" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="6.5" rx="1.5"/>',
    export: '<path d="M12 15V4m0 0L8 8m4-4 4 4"/><path d="M5 13.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5.5"/>',
    logout: '<path d="M9.5 4.5H6a1.5 1.5 0 0 0-1.5 1.5v12A1.5 1.5 0 0 0 6 19.5h3.5"/><path d="M15.5 8 19.5 12l-4 4M19.5 12h-10"/>',
    contrast: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>',
    key: '<circle cx="8" cy="15.5" r="3.5"/><path d="m10.5 13 8-8M16 7.5l2.5 2.5M14 9.5l2 2"/>',
  };
  const labels = { auto: "Automatisch", light: "Hell", dark: "Dunkel" };
  const Icon = ({ name }) => h("svg", {
    viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7,
    strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
    dangerouslySetInnerHTML: { __html: paths[name] || "" },
  });
  let setChromeState = () => {};
  let setLoginState = () => {};
  let setPeopleRows = () => {};
  let setServiceRows = () => {};

  function navigate(tab) {
    if (window.switchTab) window.switchTab(tab);
  }
  function NavButtons({ mobile, tab }) {
    return navItems.map(([id, full, short, icon]) => h("button", {
      key: id, type: "button", className: mobile ? "" : "nav-item",
      "data-tab": id, "aria-current": tab === id ? "page" : "false",
      onClick: () => navigate(id),
    }, h(Icon, { name: icon }), mobile ? short : full));
  }
  function Sidebar({ tab, session, role }) {
    return h("aside", { className: "sidebar" },
      h("div", { className: "flex items-center gap-3 px-2 pb-8" },
        h("img", { src: "icons/logo-192.png", alt: "", width: 44, height: 44, className: "rounded-xl shrink-0" }),
        h("div", { className: "min-w-0" },
          h("p", { className: "serif text-[1.1rem] font-semibold text-white leading-tight whitespace-nowrap" }, "Messdiener-Manager"),
          h("p", { className: "flex items-center gap-2 text-xs text-slate-400 mt-1" },
            h("span", { className: "season-dot" }),
            h("span", { id: "season-label" }, window.LITURGY ? window.LITURGY.label : "")))),
      h("nav", { className: "flex flex-col gap-1", "aria-label": "Hauptnavigation" }, h(NavButtons, { tab })),
      h("div", { className: "mt-auto pt-6 border-t border-white/10" },
        h("p", { className: "px-2 text-xs text-slate-400 truncate" }, session && session.user ? session.user.email : ""),
        h("p", { className: "px-2 text-xs text-slate-500 mb-2" }, role === "admin" ? "Admin" : "Leiter"),
        h("button", { className: "nav-item", onClick: () => window.changeOwnPassword && window.changeOwnPassword() }, h(Icon, { name: "key" }), "Passwort ändern"),
        h("button", { className: "nav-item", onClick: () => { window.cycleTheme(); window.reactShell.refreshTheme(); } },
          h(Icon, { name: "contrast" }), "Darstellung: ", labels[window.getThemeMode ? window.getThemeMode() : "auto"]),
        h("button", { className: "nav-item", onClick: () => window.signOut && window.signOut() }, h(Icon, { name: "logout" }), "Abmelden")));
  }
  function Chrome() {
    const [state, update] = React.useState({ tab: "dashboard", session: null, role: "leiter", themeTick: 0 });
    setChromeState = update;
    return h(React.Fragment, null,
      h(Sidebar, { tab: state.tab, session: state.session, role: state.role }),
      h("header", { className: "mobile-top" },
        h("div", { className: "flex items-center gap-2.5" },
          h("img", { src: "icons/logo-192.png", alt: "", width: 32, height: 32, className: "rounded-lg shrink-0" }),
          h("span", { className: "serif text-lg font-semibold" }, "Messdiener-Manager")),
        h("div", { className: "flex items-center" },
          h("button", { onClick: () => { window.cycleTheme(); window.reactShell.refreshTheme(); if (window.toast) window.toast("Darstellung: " + labels[window.getThemeMode()]); }, className: "p-2 text-slate-300 hover:text-white", "aria-label": "Darstellung wechseln" }, h(Icon, { name: "contrast" })),
          h("button", { onClick: () => window.signOut && window.signOut(), className: "p-2 -mr-2 text-slate-300 hover:text-white", "aria-label": "Abmelden" }, h(Icon, { name: "logout" })))),
      h("nav", { className: "mobile-nav", "aria-label": "Hauptnavigation" }, h(NavButtons, { tab: state.tab, mobile: true })));
  }
  function Login() {
    const [pending, setPending] = React.useState(false);
    const [error, setError] = React.useState("");
    setLoginState = { setPending, setError };
    async function submit(event) {
      event.preventDefault();
      setPending(true);
      setError("");
      try {
        if (typeof window.signIn !== "function") throw new Error("Die Anmeldefunktion ist nicht verfügbar.");
        await window.signIn(event);
      } catch (error) {
        setError("Anmeldung fehlgeschlagen: " + (error && error.message ? error.message : String(error)));
      } finally {
        setPending(false);
      }
    }
    return h(React.Fragment, null,
      h("div", { className: "login-art md:w-[44%] px-6 py-6 md:p-14 flex flex-col justify-between md:min-h-screen" },
        h("div", { className: "relative z-10 flex items-center gap-3" },
          h("img", { src: "icons/logo-192.png", alt: "", width: 52, height: 52, className: "rounded-xl shrink-0" }),
          h("span", { className: "serif text-xl font-semibold" }, "Ministranten Gurtweil")),
        h("svg", { className: "absolute right-[-5rem] top-28 w-[22rem] max-w-none opacity-40 hidden md:block", viewBox: "0 0 200 240", fill: "none", stroke: "rgb(181 138 42)", strokeWidth: 1.2, "aria-hidden": true },
          h("path", { d: "M20 236V100a80 80 0 0 1 160 0v136zM42 236V102a58 58 0 0 1 116 0v134zM64 236V104a36 36 0 0 1 72 0v132z" }),
          h("path", { d: "M100 140v70M80 168h40", strokeWidth: 2, strokeLinecap: "round" })),
        h("div", { className: "relative z-10 hidden md:block" },
          h("h2", { className: "serif text-4xl font-semibold leading-tight max-w-sm" }, "Dienstpläne für eure Minis"),
          h("p", { className: "mt-4 text-slate-300 max-w-sm leading-relaxed" }, "Gottesdienste planen, fair einteilen und Abwesenheiten im Blick behalten."))),
      h("div", { className: "flex-1 flex items-center justify-center px-5 py-10" },
        h("form", { id: "login-form", className: "w-full max-w-sm space-y-5", onSubmit: submit },
          h("div", null, h("h1", { className: "text-3xl font-semibold text-slate-900" }, "Anmelden"), h("p", { className: "text-sm text-slate-500 mt-1" }, "Mit deinem Leiter-Konto.")),
          error ? h("div", { id: "login-error", role: "alert", className: "text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3" }, error) : null,
          h("div", null, h("label", { htmlFor: "login-email", className: "label" }, "E-Mail-Adresse"), h("input", { type: "email", id: "login-email", autoComplete: "username", required: true, className: "field" })),
          h("div", null, h("label", { htmlFor: "login-password", className: "label" }, "Passwort"), h("input", { type: "password", id: "login-password", autoComplete: "current-password", required: true, className: "field" })),
          h("button", { id: "login-submit", type: "submit", disabled: pending, className: "btn btn-primary btn-block py-2.5" }, pending ? "Anmeldung läuft…" : "Anmelden"))));
  }

  function PeopleRows({ people, admin, pins, pinChanged }) {
    const weekdays = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
    if (!people.length) return h("tr", null, h("td", { colSpan: 6, className: "text-slate-500", style: { padding: "1.5rem 1rem" } }, "Noch keine Messdiener angelegt.", admin ? " Lege den ersten mit „Messdiener hinzufügen“ an." : ""));
    return people.map((person) => {
      const id = String(person.id);
      const partners = (Array.isArray(person.partners) ? person.partners : [])
        .map((partnerId) => people.find((other) => String(other.id) === String(partnerId)))
        .filter(Boolean).map((other) => other.name).join(", ");
      const days = [1, 2, 3, 4, 5, 6, 0].filter((day) => (person.days || []).includes(day));
      return h("tr", { key: id, onClick: admin ? () => window.openMessdienerModal(id) : undefined, title: admin ? "Zum Bearbeiten klicken" : undefined, style: admin ? undefined : { cursor: "default" } },
        h("td", { "data-label": "Name", className: "font-semibold text-slate-900" }, person.name),
        h("td", { "data-label": "Rolle" }, h("span", { className: "inline-flex items-center gap-2" }, h("span", { className: "dot " + (person.type === "Senior" ? "dot-senior" : "dot-junior") }), person.type === "Senior" ? "Leiter" : "Kind")),
        h("td", { "data-label": "Verfügbar" }, h("span", { className: "inline-flex flex-wrap gap-1" }, days.length ? days.map((day) => h("span", { key: day, className: "daychip", title: ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"][day] }, weekdays[day])) : h("span", { className: "text-slate-400" }, "–"))),
        h("td", { "data-label": "Zusammen mit" }, partners || h("span", { className: "text-slate-400" }, "–")),
        admin ? h("td", { "data-label": "PIN", className: "admin-only", onClick: (event) => event.stopPropagation(), dangerouslySetInnerHTML: { __html: window.pinCellHtml(id) } }) : null,
        admin ? h("td", { className: "text-right cell-actions admin-only" }, h("button", { onClick: (event) => { event.stopPropagation(); window.deleteMessdiener(id); }, className: "btn btn-danger btn-sm" }, "Löschen")) : null);
    });
  }

  function ServiceRows({ services, today, signups }) {
    if (!services.length) return h("tr", null, h("td", { colSpan: 5, className: "text-slate-500", style: { padding: "1.5rem 1rem" } }, "Noch keine Gottesdienste geplant. Lege den ersten mit „Gottesdienst hinzufügen“ an."));
    return services.map((service) => {
      const past = service.date < today;
      return h("tr", { key: String(service.id), onClick: () => window.openGottesdienstEdit(service.id), title: "Zum Bearbeiten klicken", className: past ? "text-slate-500" : "" },
        h("td", { "data-label": "Datum" }, h("span", { className: "inline-flex items-center gap-3" },
          h("span", { dangerouslySetInnerHTML: { __html: window.leafHtml(service.date, { special: window.isSpecialService(service) }) } }),
          h("span", { className: "whitespace-nowrap" }, window.formatTimeShort(service.time)))),
        h("td", { "data-label": "Anlass", className: "font-semibold " + (past ? "" : "text-slate-900") },
          service.title,
          service.anmeldung_token && !past ? h("span", { className: "block text-xs font-normal text-slate-500" }, (signups[String(service.id)] || []).length + " per Link angemeldet") : null),
        h("td", { "data-label": "Benötigt" }, "mind. " + service.seniors + " Leiter, " + service.juniors + " weitere Minis"),
        h("td", { "data-label": "Status", dangerouslySetInnerHTML: { __html: past ? '<span class="text-sm text-slate-400">Vergangen</span>' : window.statusBadge(window.serviceStatus(service)) } }),
        h("td", { className: "text-right cell-actions" }, h("button", { onClick: (event) => { event.stopPropagation(); window.deleteGottesdienst(service.id); }, className: "btn btn-danger btn-sm" }, "Löschen")));
    });
  }

  ReactDOM.createRoot(document.getElementById("login-react-root")).render(h(Login));
  ReactDOM.createRoot(document.getElementById("react-shell-root")).render(h(Chrome));
  const peopleRoot = ReactDOM.createRoot(document.getElementById("messdiener-table-body"));
  const servicesRoot = ReactDOM.createRoot(document.getElementById("gottesdienst-table-body"));
  setPeopleRows = (people, admin, pins, changed) => peopleRoot.render(h(PeopleRows, { people, admin, pins, pinChanged: changed }));
  setServiceRows = (services, today, signups) => servicesRoot.render(h(ServiceRows, { services, today, signups }));

  window.reactShell = {
    setSession(session) { setChromeState((s) => ({ ...s, session })); },
    setTab(tab) { setChromeState((s) => ({ ...s, tab })); },
    setRole(role) { setChromeState((s) => ({ ...s, role })); },
    setLoginError(message) { if (setLoginState.setError) setLoginState.setError(message); },
    setLoginPending(pending) { if (setLoginState.setPending) setLoginState.setPending(pending); },
    renderPeople: setPeopleRows,
    renderServices: setServiceRows,
    refreshTheme() { setChromeState((s) => ({ ...s, themeTick: s.themeTick + 1 })); },
  };
})();
