// Pages that need room (the draft board) mark an element with data-wide.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return <div className="mx-auto w-full max-w-3xl px-4 py-8 has-data-wide:max-w-6xl">{children}</div>;
}
