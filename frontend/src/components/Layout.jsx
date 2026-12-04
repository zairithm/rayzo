import Navbar from './Navbar'
import Sidebar from './Sidebar'

export default function Layout({ children, user, onLogout, sidebarCollapsed, onSidebarToggle }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} onLogout={onLogout} />
      <div className="flex flex-1 pt-16">
        <Sidebar role={user?.role} collapsed={sidebarCollapsed} onToggle={onSidebarToggle} />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  )
}
