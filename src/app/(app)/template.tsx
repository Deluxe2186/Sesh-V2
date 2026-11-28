// A template re-mounts on every navigation, so the page eases in each time.
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
