// The direction-board heading at the top of each screen.
export default function PageHeader({ title, subtitle, children }) {
  return (
    <header className="p-2 pb-0">
      <div className="board px-5 py-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold leading-none">{title}</h1>
          {subtitle && <p className="text-sm text-white/85 mt-1">{subtitle}</p>}
        </div>
        {children && <div className="relative z-10 shrink-0">{children}</div>}
      </div>
    </header>
  );
}
