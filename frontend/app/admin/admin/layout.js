import AdminNav from './nav';

export default function AdminLayout({ children }) {
  return <div className="admin"><AdminNav /><section>{children}</section></div>;
}
