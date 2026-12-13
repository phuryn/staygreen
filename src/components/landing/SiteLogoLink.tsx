"use client";

import Link from "next/link";
import { ChevronRight, Copy, Download } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { brandArchive, brandLogos, copySvg } from "@/lib/brand-files";
import { destinations } from "@/lib/site-navigation";

export function SiteLogoLink({ path }: { path: string }) {
  const id = useId();
  const link = useRef<HTMLAnchorElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const menu = panel.current;
    const close = () => menu?.hidePopover?.();
    close();
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, [path]);

  function open() {
    if (!link.current || !panel.current) return;
    setMessage("");
    link.current.focus({ preventScroll: true });
    const { left, bottom } = link.current.getBoundingClientRect();
    panel.current.style.setProperty("--logo-popover-top", `${bottom}px`);
    panel.current.style.setProperty("--logo-popover-left", `${left}px`);
    panel.current.showPopover();
    copy.current?.focus({ preventScroll: true });
  }

  async function copyWordmark() {
    try {
      // Start the clipboard write in the gesture, including in browsers that lose activation
      // while waiting for the SVG request. The downloaded and copied SVG use the same URL.
      if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") throw new Error("Clipboard unavailable");
      const svg = fetch(copySvg.href).then(async (response) => {
        if (!response.ok) throw new Error("SVG unavailable");
        return new Blob([await response.text()], { type: "text/plain" });
      });
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": svg })]);
      setMessage("SVG copied to clipboard.");
    } catch {
      setMessage("Couldn’t copy the SVG. Use the download link below.");
    }
  }

  return (
    <>
      <Link ref={link} href={destinations.home.href} className="site-brand" aria-label={destinations.home.label}
        aria-controls={id} aria-expanded={expanded} aria-keyshortcuts="ContextMenu Shift+F10"
        onContextMenu={(event) => { if (panel.current?.showPopover) { event.preventDefault(); open(); } }}
        onKeyDown={(event) => {
          if (!panel.current?.showPopover || (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10"))) return;
          event.preventDefault();
          open();
        }}
        onClick={() => panel.current?.hidePopover?.()}
      ><Logo /></Link>
      <div ref={panel} id={id} popover="auto" role="group" aria-label="Logo downloads" className="pop more-menu site-logo-pop"
        onToggle={(event) => setExpanded(event.newState === "open")}>
        <button ref={copy} type="button" className="menu-item" onClick={copyWordmark}><Copy aria-hidden="true" />Copy SVG</button>
        <p role="status" className="t-meta site-logo-copy-status">{message}</p>
        {brandLogos.map(({ svg }) => (
          <a key={svg.href} className="menu-item" href={svg.href} download><Download aria-hidden="true" />{svg.label}</a>
        ))}
        <a className="menu-item" href={brandArchive.href} download><Download aria-hidden="true" />{brandArchive.label}</a>
        <details>
          <summary className="menu-item"><ChevronRight aria-hidden="true" />PNG downloads</summary>
          {brandLogos.flatMap(({ pngs }) => pngs.map(({ href, label }) => (
            <a key={href} className="menu-item" href={href} download>{label}</a>
          )))}
        </details>
      </div>
    </>
  );
}
