"use client";

import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import { Logo } from "@/components/Logo";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { destinations, hasMemberCookie, headerGroups, headerPages } from "@/lib/site-navigation";
import { SiteLink } from "./SiteLink";
import { SiteLogoLink } from "./SiteLogoLink";

// The cookie is read as an external store: the server and hydration say signed out, the browser
// then says what its cookie holds. A cookie change fires no event, so the read is repeated when
// the page comes back from the back-forward cache or the tab is shown again, which is where a
// visitor who signed in or out elsewhere returns to a page that was already drawn.
function subscribeToMemberCookie(notify: () => void) {
  window.addEventListener("pageshow", notify);
  document.addEventListener("visibilitychange", notify);
  return () => {
    window.removeEventListener("pageshow", notify);
    document.removeEventListener("visibilitychange", notify);
  };
}

function AccountLinks({ primaryOnly = false }: { primaryOnly?: boolean }) {
  const signedIn = useSyncExternalStore(subscribeToMemberCookie, () => hasMemberCookie(document.cookie), () => false);

  const { dashboard, signIn, start } = destinations;
  // Full document navigation keeps the member home in charge of sign-in and lets Clarity
  // start its dashboard view on a page load. The server always sends the signed-out links.
  return signedIn ? <a className="site-nav-link" href={dashboard.href}>{dashboard.label}</a> : (
    <>
      {!primaryOnly && <a className="site-nav-link" href={signIn.href}>{signIn.label}</a>}
      <a className="btn btn-primary" href={start.href}>{start.label}</a>
    </>
  );
}

function Disclosure({ group, path }: { group: (typeof headerGroups)[number]; path: string }) {
  const id = `site-nav-${group.id}`;
  const [expanded, setExpanded] = useState(false);
  return (
    <div>
      <button type="button" className="site-nav-link" popoverTarget={id} aria-controls={id} aria-expanded={expanded}>
        {group.label}<ChevronDown aria-hidden="true" />
      </button>
      <div id={id} popover="auto" className="pop site-nav-pop" onToggle={(event) => setExpanded(event.currentTarget.matches(":popover-open"))}>
        <ul role="list">
          {group.links.map((link, index) => (
            <li key={link.href} className={link.separated && index > 0 ? "site-nav-separated" : undefined}>
              <SiteLink destination={link} className="site-nav-item" current={link.href === path} describedBy={`${id}-description-${index}`}>
                <span>{link.label}</span>
                <span className="t-meta" id={`${id}-description-${index}`}>{link.description}</span>
              </SiteLink>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function closePopovers(nav: HTMLElement | null) {
  nav?.querySelectorAll<HTMLDivElement>(":popover-open").forEach((panel) => {
    const restore = panel.contains(document.activeElement);
    panel.hidePopover();
    if (restore) nav.querySelector<HTMLButtonElement>(`[aria-controls="${panel.id}"]`)?.focus({ preventScroll: true });
  });
}

export function SiteHeader() {
  const path = usePathname();
  const previousPath = useRef(path);
  const desktop = useRef<HTMLElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const id = "site-menu";

  useEffect(() => {
    if (path === previousPath.current) return;
    previousPath.current = path;
    closePopovers(desktop.current);
    dialog.current?.close();
  }, [path]);

  useEffect(() => {
    const nav = desktop.current!;
    const phoneActions = phone.current!;
    const trigger = menu.current!;
    const sheet = dialog.current!;
    let mobile = trigger.getClientRects().length > 0;
    let lastFocused = document.activeElement;
    const recordFocus = (event: FocusEvent) => { if (event.target instanceof Element) lastFocused = event.target; };
    const recordPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !nav.contains(event.target) && !sheet.contains(event.target) && !phoneActions.contains(event.target)) {
        lastFocused = null;
      }
    };
    // The CSS owns the cutoff. Observe the trigger appearing or disappearing so focus follows
    // that same cutoff, even when the browser blurred the hidden element before this callback.
    const observer = new ResizeObserver(() => {
      const nowMobile = trigger.getClientRects().length > 0;
      if (mobile === nowMobile) return;
      mobile = nowMobile;
      const active = document.activeElement === document.body ? lastFocused : document.activeElement;
      const moveFocus = mobile ? nav.contains(active) : sheet.open || phoneActions.contains(active);
      closePopovers(nav);
      sheet.close();
      const next = mobile ? trigger : nav.querySelector<HTMLElement>("button, a");
      if (moveFocus) next?.focus({ preventScroll: true });
    });
    observer.observe(trigger);
    document.addEventListener("focusin", recordFocus);
    document.addEventListener("pointerdown", recordPointer);
    return () => {
      observer.disconnect();
      document.removeEventListener("focusin", recordFocus);
      document.removeEventListener("pointerdown", recordPointer);
    };
  }, []);

  function closeOnLink(event: MouseEvent) {
    if (!(event.target instanceof Element) || !event.target.closest("a[href]")) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    closePopovers(desktop.current);
    dialog.current?.close();
  }

  return (
    <header className="site-head">
      <div className="wrap site-head-row">
        <SiteLogoLink path={path} />
        <nav ref={desktop} aria-label="Site" className="site-nav" onClick={closeOnLink}>
          <div className="site-nav-pages">
            {headerGroups.map((group) => <Disclosure key={group.id} group={group} path={path} />)}
            {headerPages.map((link) => <SiteLink key={link.href} destination={link} className="site-nav-link" current={link.href === path} />)}
          </div>
          <div className="site-nav-account">
            <ThemeSwitch />
            <AccountLinks />
          </div>
        </nav>
        <div ref={phone} className="site-phone-actions">
          <AccountLinks primaryOnly />
          {/* The native invoker opens the dialog before hydration where supported. The handler
              supplies the same showModal() behavior in browsers without the invoker command. */}
          <button ref={menu} type="button" className="site-nav-link" aria-haspopup="dialog" aria-controls={id}
            {...{ commandfor: id, command: "show-modal" }}
            onClick={(event) => { event.preventDefault(); dialog.current?.showModal(); }}>
            <Menu aria-hidden="true" /> Menu
          </button>
        </div>
      </div>
      <dialog ref={dialog} id={id} className="dialog site-menu" aria-label="Site menu">
        <div className="site-menu-head">
          <Logo />
          <button type="button" className="btn btn-quiet btn-icon" aria-label="Close menu"
            {...{ commandfor: id, command: "close" }}
            onClick={(event) => { event.preventDefault(); dialog.current?.close(); }}>
            <X aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Site" className="site-menu-nav" onClick={closeOnLink}>
          {/* Every destination in the desktop order, nothing collapsed. The groups show in the layout,
              not only in the type: each group's links sit one spacing step in from its heading, and the
              standalone pages sit at the headings' inset (`site.css`). A test measures both edges. */}
          <ul role="list" className="site-menu-list">
            {headerGroups.map((group) => (
              <li key={group.id} className="site-menu-group">
                <h2 className="site-menu-heading" id={`${id}-${group.id}`}>{group.label}</h2>
                <ul role="list" aria-labelledby={`${id}-${group.id}`}>
                  {group.links.map((link) => (
                    <li key={link.href}><SiteLink destination={link} className="site-nav-link" current={link.href === path} /></li>
                  ))}
                </ul>
              </li>
            ))}
            {headerPages.map((link) => (
              <li key={link.href}><SiteLink destination={link} className="site-nav-link" current={link.href === path} /></li>
            ))}
          </ul>
          <ThemeSwitch labelled />
          <div className="site-menu-account"><AccountLinks /></div>
        </nav>
      </dialog>
    </header>
  );
}
