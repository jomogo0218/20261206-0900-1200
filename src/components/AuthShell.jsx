export default function AuthShell({ children }) {
  return (
    <div className="mesh-bg relative min-h-screen overflow-hidden">
      <div className="mesh-grid absolute inset-0 opacity-70" />
      <div className="relative z-10 flex min-h-screen items-center justify-center p-4 sm:p-6">
        {children}
      </div>
    </div>
  )
}
