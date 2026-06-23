import Link from "next/link";
import Image from "next/image";

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-surface/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="group shrink-0">
          <Image
            src="/branding/dataobserve-logo.svg"
            alt="DataObserve"
            width={1647}
            height={243}
            priority
            className="h-8 w-auto transition-opacity group-hover:opacity-90"
          />
        </Link>

        <nav className="hidden items-center gap-1 sm:flex">
          <Link
            href="/explorer"
            className="rounded-md px-3 py-1.5 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
          >
            Explorer
          </Link>
          <Link
            href="/#tools"
            className="rounded-md px-3 py-1.5 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
          >
            Tools
          </Link>
        </nav>

        <Link
          href="/explorer"
          className="btn-hover-border btn-hover-border-filled rounded-full bg-button px-4 py-1.5 text-sm font-medium text-button-text hover:bg-button-hover"
        >
          Open Explorer
        </Link>
      </div>
    </header>
  );
}
