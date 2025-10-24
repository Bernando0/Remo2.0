// src/app/(dashboard)/layout.tsx  ← или твой путь
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // НИКАКИХ Sidebar/ClientShell здесь!
  return <>{children}</>;
}
